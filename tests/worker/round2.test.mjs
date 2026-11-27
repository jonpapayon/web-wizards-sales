// Segunda ronda: fusión de duplicados, «notas» que ya no bloquean, respuesta → Respondió y próxima acción sin fechas repetidas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setup, loginAs } from "./helpers.mjs";

async function dupCandidate(env, id, tweak = (c) => c) {
  const cand = JSON.parse((await env.DB.prepare("SELECT data FROM candidates WHERE lead_id='WW-20261111-001'").first()).data);
  await env.DB.prepare("INSERT INTO candidates (id,lote,data,estado,creado_en,actualizado_en) VALUES (?,'x',?, 'revision','x','x')").bind(id, JSON.stringify(tweak(cand))).run();
  return cand;
}

test("duplicado: la revisión muestra qué datos nuevos trae y se puede fusionar sin sobrescribir", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  await env.DB.prepare("UPDATE leads SET instagram_url='' WHERE lead_id='WW-20261111-001'").run();
  const before = await env.DB.prepare("SELECT * FROM leads WHERE lead_id='WW-20261111-001'").first();
  await dupCandidate(env, "dup-merge", (c) => ({ ...c, instagram_url: "https://www.instagram.com/aiteli_prueba", nombre_negocio: "OTRO NOMBRE", notas: "nota de investigación" }));
  const item = (await s.get("/api/research")).body.revision.find((x) => x.archivo === "dup-merge");
  assert.ok(item.duplicados.some(([id]) => id === "WW-20261111-001"));
  assert.ok(!item.errores.some((e) => /notas/.test(e)), "«notas» ya no es un error");
  assert.deepEqual(item.nuevos["WW-20261111-001"].campos, [["instagram_url", "https://www.instagram.com/aiteli_prueba"]]);
  const r = await s.post("/api/review/merge", { archivo: "dup-merge", lead_id: "WW-20261111-001" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const after = await env.DB.prepare("SELECT * FROM leads WHERE lead_id='WW-20261111-001'").first();
  assert.equal(after.instagram_url, "https://www.instagram.com/aiteli_prueba");
  assert.equal(after.nombre_negocio, before.nombre_negocio, "nunca sobrescribe datos existentes");
  assert.equal(after.telefono_e164, before.telefono_e164);
  const c = await env.DB.prepare("SELECT estado, motivo FROM candidates WHERE id='dup-merge'").first();
  assert.equal(c.estado, "rechazado"); assert.match(c.motivo, /Fusionado con WW-20261111-001/);
  assert.ok((await s.post("/api/review/merge", { archivo: "dup-merge", lead_id: "WW-20261111-001" })).status >= 400, "no se fusiona dos veces");
});

test("fusión: rechaza un prospecto que no coincide y un duplicado real sigue sin poder registrarse", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  await dupCandidate(env, "dup-x");
  assert.ok((await s.post("/api/review/merge", { archivo: "dup-x", lead_id: "WW-20261111-002" })).status >= 400);
  assert.equal((await s.post("/api/review/register", { archivo: "dup-x" })).status, 422);
  assert.equal((await s.post("/api/review/reject", { archivo: "dup-x", motivo: "Duplicado" })).status, 200);
});

test("registro: un candidato con «notas» se registra y las notas pasan al prospecto", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  await env.DB.prepare("DELETE FROM suppression WHERE 0").run();
  await dupCandidate(env, "nuevo-notas", (c) => ({ ...c, nombre_negocio: "Clínica Nueva de Prueba", telefono_publico: "222 000 1111", telefono_e164: "+522220001111",
    whatsapp_publico: "+522220001112", email_publico: "hola@clinica-nueva.example", sitio_web: "https://clinica-nueva.example/", dominio: "clinica-nueva.example",
    notas: "Revisado en navegador el 26-nov" }));
  const row = await env.DB.prepare("SELECT data FROM candidates WHERE id='nuevo-notas'").first(); const d = JSON.parse(row.data);
  for (const k of ["google_maps_url", "facebook_url", "instagram_url", "google_place_id"]) delete d[k];
  await env.DB.prepare("UPDATE candidates SET data=? WHERE id='nuevo-notas'").bind(JSON.stringify(d)).run();
  const r = await s.post("/api/review/register", { archivo: "nuevo-notas" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const L = await env.DB.prepare("SELECT notas FROM leads WHERE lead_id=?").bind(r.body.resultado.registrado).first();
  assert.match(L.notas, /Revisado en navegador/);
});

test("respuesta registrada: Primer contacto pasa solo a «Respondió» con plazo de 1 día hábil", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  const L = await env.DB.prepare("SELECT lead_id FROM leads WHERE opt_out='false' AND estado_pipeline NOT IN ('no_contactar') LIMIT 1").first();
  await env.DB.prepare("UPDATE leads SET estado_pipeline='contactado', aprobacion_estado='aprobado', aprobado_por='Ana', proximo_seguimiento='2026-12-15', proxima_accion='Enviar FU1' WHERE lead_id=?").bind(L.lead_id).run();
  const r = await s.post(`/api/leads/${L.lead_id}/interaction`, { direccion: "entrante", tipo: "respuesta_lead", canal: "whatsapp", resumen: "Sí, mándenlo" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const after = await env.DB.prepare("SELECT estado_pipeline, proxima_accion, proximo_seguimiento FROM leads WHERE lead_id=?").bind(L.lead_id).first();
  assert.equal(after.estado_pipeline, "en_conversacion");
  assert.equal(after.proxima_accion, "Responder su mensaje");
  assert.ok(after.proximo_seguimiento > new Date(Date.now() - 864e5).toISOString().slice(0, 10));
});

test("próxima acción: la fecha no se guarda pegada al texto ni se muestra repetida", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  const L = await env.DB.prepare("SELECT lead_id FROM leads WHERE estado_pipeline='calificado' AND opt_out='false' LIMIT 1").first();
  const r = await s.post(`/api/leads/${L.lead_id}/next`, { proxima_accion: "Enviar FU1 · 2026-12-01 · 2026-12-01", proximo_seguimiento: "2026-12-01" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await env.DB.prepare("SELECT proxima_accion FROM leads WHERE lead_id=?").bind(L.lead_id).first()).proxima_accion, "Enviar FU1");
  await env.DB.prepare("UPDATE leads SET proxima_accion='Llamar · 2026-11-18 · 2026-11-18' WHERE lead_id=?").bind(L.lead_id).run();
  const one = (await s.get("/api/pipeline")).body.leads.find((x) => x.lead_id === L.lead_id);
  assert.equal(one.accion_texto, "Llamar", "el texto de la acción no lleva fechas");
});

test("avance por botón: de Primer contacto a Oportunidad, Cierre y Ganado solo por etapas válidas", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  const L = await env.DB.prepare("SELECT lead_id FROM leads WHERE opt_out='false' AND estado_pipeline NOT IN ('no_contactar') LIMIT 1").first();
  await env.DB.prepare("UPDATE leads SET estado_pipeline='contactado', aprobacion_estado='aprobado', aprobado_por='Ana', proximo_seguimiento='2026-12-15', proxima_accion='Enviar FU1' WHERE lead_id=?").bind(L.lead_id).run();
  const go = (to, extra = {}) => s.post(`/api/leads/${L.lead_id}/transition`, { to, proxima_accion: "Agendar llamada", proximo_seguimiento: "2026-12-15", ...extra });
  assert.ok((await go("interesado")).status >= 400, "no se salta Respondió");
  for (const to of ["en_conversacion", "interesado", "propuesta_enviada"]) assert.equal((await go(to, to === "propuesta_enviada" ? { fecha_propuesta: "2026-12-01" } : {})).status, 200, to);
  assert.equal((await go("ganado")).status, 200);
  const after = await env.DB.prepare("SELECT estado_pipeline, proxima_accion FROM leads WHERE lead_id=?").bind(L.lead_id).first();
  assert.equal(after.estado_pipeline, "ganado"); assert.equal(after.proxima_accion, "");
  const fun = (await s.get("/api/reports")).body.embudo;
  for (const st of ["contactado", "en_conversacion", "interesado", "propuesta_enviada", "ganado"]) assert.ok(fun.find((e) => e.etapa === st).ids.includes(L.lead_id), st);
});

test("conteo de respuestas: una sola regla (no cuenta las bajas) y aviso de fechas repetidas en la próxima acción", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  // a: el mismo prospecto que usan las otras pruebas para Primer contacto; b: cualquier otro, solo para registrar su baja.
  const a = (await env.DB.prepare("SELECT lead_id FROM leads WHERE opt_out='false' AND estado_pipeline NOT IN ('no_contactar') LIMIT 1").first()).lead_id;
  const b = (await env.DB.prepare("SELECT lead_id FROM leads WHERE opt_out='false' AND estado_pipeline NOT IN ('no_contactar','ganado') AND lead_id<>? LIMIT 1").bind(a).first()).lead_id;
  await env.DB.prepare("UPDATE leads SET estado_pipeline='contactado', aprobacion_estado='aprobado', aprobado_por='Ana', proximo_seguimiento='2026-12-15', proxima_accion='Enviar FU1 · 2026-11-18 · 2026-11-18' WHERE lead_id=?").bind(a).run();
  assert.ok((await s.get("/api/today")).body.acciones_sucias.some((x) => x.lead_id === a && x.proxima_accion === "Enviar FU1"), "avisa y propone el texto limpio");
  await s.post(`/api/leads/${a}/interaction`, { direccion: "entrante", tipo: "respuesta_lead", canal: "whatsapp", resumen: "Hola" });
  assert.equal((await s.post(`/api/leads/${b}/optout`, { fuente: "Pidió la baja por WhatsApp" })).status, 200);
  const sum = (await s.get("/api/summary")).body;
  assert.ok(sum.listas.respondieron.includes(a)); assert.ok(!sum.listas.respondieron.includes(b), "la baja no cuenta como respuesta");
  assert.ok(sum.listas.bajas.includes(b));
  const fun = (await s.get("/api/reports")).body.embudo.find((e) => e.etapa === "en_conversacion");
  assert.deepEqual([...fun.ids].sort(), [...sum.listas.respondieron].sort(), "el embudo y el resumen cuentan lo mismo");
  assert.ok(!(await s.get("/api/today")).body.acciones_sucias.some((x) => x.lead_id === a), "al pasar a Respondió se limpió el texto");
});
