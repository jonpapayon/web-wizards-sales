// Sexta ronda: la meta del día cuenta mensajes enviados (la misma cifra en todas las pantallas) y la lista de seguimientos trae el contacto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setup, loginAs } from "./helpers.mjs";

const LEAD = "WW-20261111-002";

test("meta del día = mensajes enviados hoy (iniciales + seguimientos), igual que «enviados hoy» de Hoy", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  const before = (await s.get("/api/summary")).body.objetivo;
  assert.equal(before.tipo, "enviados");
  await env.DB.prepare("UPDATE leads SET estado_pipeline='pendiente_aprobacion', aprobacion_estado='pendiente', aprobado_por='', fecha_aprobacion='' WHERE lead_id=?").bind(LEAD).run();
  assert.equal((await s.post(`/api/leads/${LEAD}/approve`, {})).status, 200);
  assert.equal((await s.post(`/api/leads/${LEAD}/interaction`, { direccion: "saliente", tipo: "mensaje_inicial", canal: "email", resumen: "Enviado" })).status, 200);
  const after = (await s.get("/api/summary")).body;
  assert.equal(after.objetivo.hoy, before.hoy + 1);
  assert.equal(after.objetivo.hoy, (await s.get("/api/today")).body.racha.enviados_hoy, "Hoy y Rendimiento cuentan lo mismo");
  assert.ok(after.objetivo_calificados && typeof after.objetivo_calificados.meta === "number", "los calificados siguen como dato aparte");
});

test("la meta de mensajes se configura aparte de la de calificados", async () => {
  const { call } = await setup({ seed: "real" });
  const s = await loginAs(call);
  assert.equal((await s.post("/api/config", { objetivo_diario_envios: 12 })).status, 200);
  assert.equal((await s.get("/api/summary")).body.objetivo.meta, 12);
  assert.ok((await s.post("/api/config", { objetivo_diario_envios: 0 })).status >= 400);
});

test("cada seguimiento trae WhatsApp, teléfono, correo y nombre del contacto (sin abrir la ficha)", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  await env.DB.prepare("UPDATE leads SET estado_pipeline='pendiente_aprobacion', aprobacion_estado='pendiente', aprobado_por='', fecha_aprobacion='', decisor_nombre='Dra. Prueba' WHERE lead_id=?").bind(LEAD).run();
  assert.equal((await s.post(`/api/leads/${LEAD}/approve`, {})).status, 200);
  assert.equal((await s.post(`/api/leads/${LEAD}/transition`, { to: "contactado", proxima_accion: "Enviar seguimiento 1 (FU1) si no responde", proximo_seguimiento: "2026-12-15" })).status, 200);
  const a = (await s.get("/api/followups")).body.proximas.find((x) => x.lead_id === LEAD);
  assert.ok(a);
  assert.equal(a.decisor_nombre, "Dra. Prueba");
  for (const k of ["whatsapp_publico", "telefono_publico", "email_publico"]) assert.ok(k in a, k);
  const b = (await s.get("/api/drafts")).body.borradores.find((x) => x.lead_id === LEAD);
  if (b) assert.equal(b.lead.decisor_nombre, "Dra. Prueba");
});
