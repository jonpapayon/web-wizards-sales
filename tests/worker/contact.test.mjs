import { test } from "node:test";
import assert from "node:assert/strict";
import { setup, loginAs, bearer } from "./helpers.mjs";

const SRC = "https://negocio-prueba.example/contacto";
async function ctx() {
  const { env, call } = await setup({ extraVars: { AGENT_TOKEN: "tok-agente-0123456789abcdef" } });
  const s = await loginAs(call);
  const leads = env.DB.db.prepare("SELECT * FROM leads WHERE opt_out='false' AND estado_pipeline NOT IN ('no_contactar') ORDER BY lead_id").all();
  const row = (id) => env.DB.db.prepare("SELECT * FROM leads WHERE lead_id=?").get(id);
  return { env, call, s, leads, row };
}

test("contacto: una persona captura correo y WhatsApp con fuente, normalizados y auditados", async () => {
  const { env, s, leads, row } = await ctx(); const id = leads[0].lead_id;
  const r = await s.post(`/api/leads/${id}/contact`, { email_publico: "Nuevo@Negocio-Prueba.example", whatsapp_publico: "442 999 0001", fuente_url: SRC });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(row(id).email_publico, "nuevo@negocio-prueba.example");
  assert.equal(row(id).whatsapp_publico, "+524429990001");
  assert.ok(row(id).otras_fuentes.split(";").includes(SRC));
  const a = env.DB.db.prepare("SELECT actor, detalle FROM audit_log WHERE entidad=? AND evento='lead.actualizado' ORDER BY id DESC").get(id);
  assert.match(a.actor, /Ana Revisora/); assert.match(a.detalle, /negocio-prueba/);
});

test("contacto: rechaza sin fuente, datos inválidos, vacío y no toca el estado", async () => {
  const { s, leads, row } = await ctx(); const id = leads[0].lead_id, before = JSON.stringify(row(id));
  for (const b of [{ email_publico: "x@y.mx" }, { email_publico: "x@y.mx", fuente_url: "javascript:1" }, { email_publico: "malo", fuente_url: SRC },
    { whatsapp_publico: "12345", fuente_url: SRC }, { fuente_url: SRC }, { estado_pipeline: "aprobado", opt_out: "true", fuente_url: SRC }])
    assert.ok((await s.post(`/api/leads/${id}/contact`, b)).status >= 400, JSON.stringify(b));
  assert.equal(JSON.stringify(row(id)), before);
});

test("contacto: rechaza dato de otro prospecto y dato en la lista de exclusión", async () => {
  const { env, s, leads } = await ctx();
  const id = leads[0].lead_id, other = leads.find((l) => l.lead_id !== id && l.telefono_e164 && l.telefono_e164 !== leads[0].telefono_e164);
  assert.ok((await s.post(`/api/leads/${id}/contact`, { whatsapp_publico: other.telefono_e164, fuente_url: SRC })).status >= 400);
  env.DB.db.prepare("INSERT INTO suppression (valor,tipo,lead_id,motivo,fecha,fuente,notas) VALUES ('baja@x.example','email','','opt_out','2026-11-11T10:00:00-06:00','prueba','')").run();
  assert.ok((await s.post(`/api/leads/${id}/contact`, { email_publico: "BAJA@x.example", fuente_url: SRC })).status >= 400);
});

test("contacto: lead dado de baja, sin sesión y agente no pueden", async () => {
  const { call, s, leads } = await ctx(); const id = leads[0].lead_id, b = { email_publico: "n@y.mx", fuente_url: SRC };
  assert.ok((await call(`/api/leads/${id}/contact`, { method: "POST", body: JSON.stringify(b) })).status >= 400);
  const ag = bearer(call, "tok-agente-0123456789abcdef");
  assert.ok((await ag.post(`/api/leads/${id}/contact`, b)).status >= 400);
  assert.ok((await ag.post(`/api/agent/leads/${id}/update`, { set: { email_publico: "n@y.mx" } })).status >= 400);
  assert.equal((await s.post(`/api/leads/${id}/optout`, { fuente: "prueba" })).status, 200);
  assert.ok((await s.post(`/api/leads/${id}/contact`, b)).status >= 400);
});

test("contacto (agente): solo llena vacíos, con fuente, antes de aprobar y fuera de exclusión", async () => {
  const { env, call, leads, row } = await ctx(); const ag = bearer(call, "tok-agente-0123456789abcdef");
  const id = leads.find((l) => ["calificado", "mensaje_borrador", "pendiente_aprobacion"].includes(l.estado_pipeline) && !l.fecha_primer_contacto).lead_id, db = env.DB.db, url = `/api/agent/leads/${id}/contact`;
  const set = (c) => db.prepare(`UPDATE leads SET ${c} WHERE lead_id=?`).run(id);
  set("email_publico='', whatsapp_publico=''");
  const b = { email_publico: "n@negocio-prueba.example", fuente_url: SRC };
  assert.ok((await ag.post(url, { email_publico: b.email_publico })).status >= 400, "sin fuente");
  db.prepare("INSERT INTO suppression (valor,tipo,lead_id,motivo,fecha,fuente,notas) VALUES ('baja@x.example','email','','opt_out','2026-11-11T10:00:00-06:00','prueba','')").run();
  assert.ok((await ag.post(url, { email_publico: "baja@x.example", fuente_url: SRC })).status >= 400, "exclusión");
  const st = row(id).estado_pipeline, ok = await ag.post(url, { ...b, estado_pipeline: "aprobado", telefono_publico: "1" });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(row(id).email_publico, b.email_publico); assert.equal(row(id).estado_pipeline, st);
  const a = db.prepare("SELECT actor FROM audit_log WHERE entidad=? AND evento='lead.actualizado' ORDER BY id DESC").get(id);
  assert.match(a.actor, /agente/i);
  assert.ok((await ag.post(url, { email_publico: "otro@negocio-prueba.example", fuente_url: SRC })).status >= 400, "no reemplaza");
  assert.equal(row(id).email_publico, b.email_publico);
  set("aprobacion_estado='aprobado', aprobado_por='Ana Revisora', fecha_aprobacion='2026-11-24T10:00:00-06:00'");
  assert.ok((await ag.post(url, { whatsapp_publico: "4429990002", fuente_url: SRC })).status >= 400, "ya aprobado");
  assert.equal(row(id).whatsapp_publico, "");
});
