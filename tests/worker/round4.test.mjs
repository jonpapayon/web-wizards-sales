// Cuarta ronda: control del lead desde la ficha — aprobar todo, marcar como enviado con FU1 y respuesta que detiene la cadencia.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setup, loginAs } from "./helpers.mjs";

const LEAD = "WW-20261111-002";  // Clínica Dental Biodental

test("ficha: aprobar todo → marcar enviado → FU1 aparece solo en Seguimientos; si contesta, se cancelan sus recordatorios", async () => {
  const { call, env } = await setup({ seed: "real" });
  const s = await loginAs(call);
  await env.DB.prepare("UPDATE leads SET estado_pipeline='pendiente_aprobacion', aprobacion_estado='pendiente', aprobado_por='', fecha_aprobacion='', proximo_seguimiento='', proxima_accion='' WHERE lead_id=?").bind(LEAD).run();
  await env.DB.prepare("DELETE FROM interactions WHERE lead_id=? AND tipo IN ('mensaje_inicial','seguimiento','respuesta_lead')").bind(LEAD).run();

  // Aprobar (lo que hace «Aprobar todo lo pendiente» para el mensaje inicial) y luego un seguimiento con texto listo.
  assert.equal((await s.post(`/api/leads/${LEAD}/approve`, {})).status, 200);
  const fecha = "2026-12-15";  // martes hábil
  const fu = await s.post("/api/followups", { lead_id: LEAD, fecha_programada: "2026-12-22", numero_seguimiento: 2, canal: "email" });
  assert.equal(fu.status, 200, JSON.stringify(fu.body));
  const fuId = fu.body.resultado.programado;
  await env.DB.prepare("UPDATE followups SET estado='pendiente_aprobacion' WHERE seguimiento_id=?").bind(fuId).run();
  const st = await s.post(`/api/followups/${fuId}/status`, { estado: "aprobado", nota: "Aprobado por Ana" });
  assert.equal(st.status, 200, JSON.stringify(st.body));

  // «Ya lo envié»: interacción con fecha y hora + Primer contacto con el FU1 programado.
  const i = await s.post(`/api/leads/${LEAD}/interaction`, { direccion: "saliente", tipo: "mensaje_inicial", canal: "email", resumen: "Enviado" });
  assert.equal(i.status, 200, JSON.stringify(i.body));
  const t = await s.post(`/api/leads/${LEAD}/transition`, { to: "contactado", proxima_accion: "Enviar seguimiento 1 (FU1) si no responde", proximo_seguimiento: fecha });
  assert.equal(t.status, 200, JSON.stringify(t.body));
  const d = (await s.get(`/api/leads/${LEAD}`)).body;
  assert.match(d.interacciones.find((x) => x.tipo === "mensaje_inicial").fecha_hora, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  const card = (await s.get("/api/followups")).body.proximas.find((a) => a.lead_id === LEAD);
  assert.ok(card, "el FU1 aparece en Seguimientos sin crearlo a mano");
  assert.equal(card.fecha, fecha); assert.equal(card.estado, "contactado"); assert.equal(card.enviados, 0);

  // Contesta: pasa a «Respondió» y los recordatorios pendientes se cancelan.
  const r = await s.post(`/api/leads/${LEAD}/interaction`, { direccion: "entrante", tipo: "respuesta_lead", canal: "email", resumen: "Sí, mándenlo" });
  assert.equal(r.body.resultado.etapa, "en_conversacion");
  const row = await env.DB.prepare("SELECT estado, notas FROM followups WHERE seguimiento_id=?").bind(fuId).first();
  assert.equal(row.estado, "cancelado"); assert.match(row.notas, /contestó/);
  assert.equal((await s.get("/api/followups")).body.proximas.find((a) => a.lead_id === LEAD).accion_texto, "Responder su mensaje");
});
