// Vistas de lectura. Devuelven las mismas formas que app/server.py para que la interfaz funcione con ambos backends.
import { all, first, docsFor, latestDoc } from "./db.js";
import { diagPath } from "./diagnostico.js";
import { FINALS, TRANSITIONS, STATES, HEADERS, SCHEMA, nowIso, todayIso, mxHolidays } from "./rules.js";
import { candidateChecks, isBlocked, cleanAction, mergeDiff } from "./crm.js";
import { OPORTUNIDADES, PLANTILLAS_SEGUIMIENTO } from "./generated/content.js";

const NEXT = { calificado: "Preparar borrador", mensaje_borrador: "Revisión de cumplimiento", pendiente_aprobacion: "Aprobar o pedir cambios",
  aprobado: "Enviar (persona) y registrar envío", contactado: "Seguimiento", en_conversacion: "Responder", interesado: "Proponer demostración",
  reunion_agendada: "Hacer la demostración", demo_realizada: "Enviar propuesta", propuesta_enviada: "Dar seguimiento a propuesta",
  negociacion: "Cerrar condiciones", pausado: "Retomar en la fecha pedida" };
export const ACTIVE = new Set(SCHEMA["x-estados-con-seguimiento"]);
export function nextAction(L) {
  if (FINALS.includes(L.estado_pipeline)) return "—";
  if (L.estado_pipeline === "calificado" && L.clasificacion === "C") return "Sin mensaje (clase C)";
  const a = cleanAction(L.proxima_accion) || NEXT[L.estado_pipeline] || "—";  // la acción concreta capturada por una persona tiene prioridad
  return L.proximo_seguimiento ? `${a} · ${L.proximo_seguimiento}` : a;
}
const S = (v) => (v == null ? "" : String(v));
export function leadSummary(L) {
  const keys = ["lead_id", "nombre_negocio", "nicho", "subnicho", "ciudad", "estado_mx", "sitio_web", "telefono_publico", "whatsapp_publico", "email_publico",
    "puntaje_total", "clasificacion", "estado_pipeline", "fecha_registro", "fecha_fuente", "proximo_seguimiento", "aprobacion_estado", "fuente", "opt_out", "canal_preferido",
    "motivo_perdida", "fecha_demo", "fecha_propuesta", "monto_implementacion", "monto_mensual", "fecha_actualizacion", "senales_oportunidad", "decisor_nombre", "zona_horaria"];
  return { ...Object.fromEntries(keys.map((k) => [k, S(L[k])])), proxima_accion: nextAction(L) };
}
const counter = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
const parseAudit = (r) => ({ ts: r.ts, evento: r.evento, actor: r.actor, entidad: r.entidad, entorno: r.entorno, detalle: JSON.parse(r.detalle || "{}") });

export async function settingsConfig(env) {
  const r = await first(env, "SELECT valor FROM settings WHERE clave='sales_os'");
  return r ? JSON.parse(r.valor) : { objetivo_diario_calificados: 30, nichos: [], ciudades: [] };
}

// Una sola definición para todas las cifras (KPIs, embudo y tasa de respuesta):
// contactado = se registró su primer mensaje o ya está en una etapa posterior al envío;
// respondió = tiene una respuesta registrada (no cuenta pedir la baja) o ya está en una etapa posterior a la respuesta;
// pidieron la baja = se cuentan aparte. «Tu semana», la lista de Hoy y el embudo usan esta misma regla.
const AFTER_SEND = new Set([...ACTIVE, "ganado", "perdido"]);
const AFTER_REPLY = new Set(["en_conversacion", "interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion", "ganado"]);
const AFTER_MEETING = new Set(["reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion", "ganado"]);
export function outcomeSets(leads, ints) {
  const ent = new Set(ints.filter((i) => i.direccion === "entrante" && i.tipo === "respuesta_lead").map((i) => i.lead_id));
  const bajas = new Set([...ints.filter((i) => i.tipo === "opt_out").map((i) => i.lead_id), ...leads.filter((L) => L.opt_out === "true").map((L) => L.lead_id)]);
  const first = new Set(ints.filter((i) => i.tipo === "mensaje_inicial").map((i) => i.lead_id));
  const met = new Set(ints.filter((i) => i.tipo === "reunion").map((i) => i.lead_id));
  const ids = (f) => leads.filter(f).map((L) => L.lead_id);
  return { contactados: ids((L) => L.fecha_primer_contacto || first.has(L.lead_id) || AFTER_SEND.has(L.estado_pipeline)),
    respondieron: ids((L) => ent.has(L.lead_id) || AFTER_REPLY.has(L.estado_pipeline)),
    reuniones: ids((L) => met.has(L.lead_id) || AFTER_MEETING.has(L.estado_pipeline)), ganados: ids((L) => L.estado_pipeline === "ganado"),
    bajas: ids((L) => bajas.has(L.lead_id)) };
}
export async function summary(env) {
  const leads = await all(env, "SELECT * FROM leads");
  const ints = await all(env, "SELECT lead_id, direccion, tipo FROM interactions");
  const ab = leads.filter((L) => ["A", "B"].includes(L.clasificacion));
  const O = outcomeSets(leads, ints);
  const contactados = O.contactados, respuestas = O.respondieron, reuniones = new Set(O.reuniones), ganados = O.ganados;
  const cands = await all(env, "SELECT estado, COUNT(*) n FROM candidates GROUP BY estado");
  const cc = Object.fromEntries(cands.map((c) => [c.estado, c.n]));
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 864e5)).map((d) => nowIso(d).slice(0, 10));
  const act = await all(env, "SELECT substr(ts,1,10) d, evento, COUNT(*) n FROM audit_log WHERE ts >= ? GROUP BY d, evento", days[0]);
  const actMap = {}, actTop = {};
  for (const a of act) { actMap[a.d] = (actMap[a.d] || 0) + a.n; (actTop[a.d] ||= []).push([a.evento, a.n]); }
  for (const d of Object.keys(actTop)) actTop[d] = actTop[d].sort((x, y) => y[1] - x[1]).slice(0, 3);
  const cfg = await settingsConfig(env);
  const today = todayIso();
  // Meta del día = mensajes enviados hoy (iniciales + seguimientos): la misma cuenta que «enviados hoy» en Hoy (streakFrom).
  const enviadosHoy = Number((await first(env, "SELECT COUNT(*) AS n FROM interactions WHERE tipo IN ('mensaje_inicial','seguimiento') AND substr(fecha_hora,1,10)=?", today))?.n || 0);
  return {
    entorno: env.WW_ENTORNO || "real",
    kpis: { investigados: leads.length + (cc.revision || 0) + (cc.rechazado || 0), registrados: leads.length, calificados: ab.length,
      aprobados: leads.filter((L) => L.aprobacion_estado === "aprobado").length, pendientes_aprobacion: leads.filter((L) => L.estado_pipeline === "pendiente_aprobacion").length,
      contactados: contactados.length, respuestas: respuestas.length, reuniones: reuniones.size, ganados: ganados.length, en_revision: cc.revision || 0,
      tasa_conversion: contactados.length ? Math.round((1000 * ganados.length) / contactados.length) / 10 : null,
      tasa_respuesta: contactados.length ? Math.round((1000 * respuestas.length) / contactados.length) / 10 : null },
    listas: O,
    objetivo: { tipo: "enviados", meta: cfg.objetivo_diario_envios || cfg.objetivo_diario_calificados || 30, hoy: enviadosHoy },
    objetivo_calificados: { meta: cfg.objetivo_diario_calificados || 30, hoy: ab.filter((L) => L.fecha_registro.slice(0, 10) === today).length },
    por_estado: counter(leads, (L) => L.estado_pipeline), por_clase: counter(leads, (L) => L.clasificacion),
    actividad: days.map((d) => ({ dia: d, eventos: actMap[d] || 0, top: actTop[d] || [], calificados: ab.filter((L) => L.fecha_registro.slice(0, 10) === d).length })),
    recientes: (await all(env, "SELECT * FROM audit_log ORDER BY id DESC LIMIT 12")).map(parseAudit),
  };
}

export function parseDraft(doc) {
  const text = doc.content; let meta = {}, body = text;
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) { body = text.slice(m[0].length); for (const line of m[1].split("\n")) { const i = line.indexOf(":"); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, ""); } }
  const secs = {}; let cur = "_intro", buf = [];
  for (const line of body.split("\n")) { if (line.startsWith("## ")) { secs[cur] = buf.join("\n").trim(); cur = line.slice(3).trim(); buf = []; } else buf.push(line); }
  secs[cur] = buf.join("\n").trim();
  const comp = Object.keys(secs).reverse().find((k) => k.startsWith("Revisión de cumplimiento") || k.startsWith("Dictamen de cumplimiento"));
  // Las notas internas en comentarios HTML nunca forman parte del texto que se copia o se abre en WhatsApp.
  const clean = (t) => (t || "").replace(/<!--[\s\S]*?-->/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return { archivo: doc.path, lead_id: meta.lead_id || doc.lead_id, meta, version: doc.version, asunto: clean(secs["Asunto (solo email)"]), mensaje: clean(secs["Mensaje"]),
    variante_b: clean(secs["Variante B (opcional, otro gancho)"]), trazabilidad: secs["Trazabilidad"] || "", notas: secs["Notas para quien aprueba"] || "",
    verificacion: secs["Verificación previa al envío"] || "", auditoria: secs["Auditoría a enviar si acepta"] || secs["Diagnóstico a enviar si acepta"] || "", cumplimiento: comp ? secs[comp] : "", historial: secs["Historial"] || "", aviso: secs._intro || "", markdown: body };
}

// ¿Tiene diagnóstico visual? Versión y fecha para el botón «Ver diagnóstico» (la página la arma src/diagnostico.js).
async function diagnosisInfo(env, id) {
  const r = await first(env, "SELECT version, creado_en FROM documents WHERE path = ? ORDER BY version DESC LIMIT 1", diagPath(id));
  return r ? { version: r.version, actualizado: r.creado_en, url: `/api/leads/${id}/diagnostico` } : null;
}

export async function leadDetail(env, id, L) {
  const ev = await latestDoc(env, `data/research/${id}.evidence.json`);
  const dossier = await latestDoc(env, L.evidencias);
  return { lead: L, proxima_accion: nextAction(L), transiciones: TRANSITIONS[L.estado_pipeline] || [], bloqueado: await isBlocked(env, L),
    interacciones: await all(env, "SELECT * FROM interactions WHERE lead_id=? ORDER BY fecha_hora", id),
    seguimientos: await all(env, "SELECT * FROM followups WHERE lead_id=? ORDER BY fecha_programada", id),
    dossier: dossier?.content || null, evidencia: ev ? JSON.parse(ev.content) : null,
    borradores: (await docsFor(env, id, "borrador")).map(parseDraft),
    auditoria: (await all(env, "SELECT * FROM audit_log WHERE entidad LIKE ? ORDER BY id", `%${id}%`)).map(parseAudit),
    fuentes_oficiales: await all(env, "SELECT * FROM lead_sources WHERE lead_id=?", id),
    diagnostico: await diagnosisInfo(env, id),
    catalogo_oportunidades: OPORTUNIDADES };  // uso interno (precios): la ruta del agente no lo incluye
}

export const evidenceBrief = (e) => (e.evidencias || []).map((x) => ({ senal: S(x.senal), observacion: S(x.observacion), url: S(x.url), fecha: S(x.fecha_verificacion), confianza: S(x.confianza) }));
export async function drafts(env) {
  const docs = await all(env, `SELECT d.* FROM documents d JOIN (SELECT path, MAX(version) v FROM documents WHERE kind='borrador' GROUP BY path) m ON d.path=m.path AND d.version=m.v ORDER BY d.path`);
  const leads = Object.fromEntries((await all(env, "SELECT * FROM leads")).map((L) => [L.lead_id, L]));
  // Hallazgos de la investigación (una sola consulta) para mostrarlos al aprobar, con su confianza y fuente.
  const evs = await all(env, `SELECT d.lead_id, d.content FROM documents d JOIN (SELECT path, MAX(version) v FROM documents WHERE kind='evidencia' GROUP BY path) m ON d.path=m.path AND d.version=m.v`);
  const ev = {}; for (const e of evs) { try { ev[e.lead_id] = evidenceBrief(JSON.parse(e.content)); } catch { /* evidencia ilegible: se omite */ } }
  return { borradores: docs.map(parseDraft).filter((d) => leads[d.lead_id]).map((d) => ({ ...d, lead: leadSummary(leads[d.lead_id]), evidencias: ev[d.lead_id] || [] })) };
}

export async function research(env) {
  const leads = await all(env, "SELECT * FROM leads");
  // Una sola consulta para toda la evidencia (antes era una por prospecto y la página tardaba >30 s).
  const evBy = {};
  for (const d of await all(env, `SELECT d.lead_id, d.content FROM documents d JOIN (SELECT path, MAX(version) v FROM documents WHERE kind='evidencia' GROUP BY path) m ON d.path=m.path AND d.version=m.v`)) {
    try { evBy[d.lead_id] = JSON.parse(d.content); } catch { /* evidencia ilegible: se omite */ }
  }
  const out = [];
  for (const L of leads) {
    const e = evBy[L.lead_id] || {};
    const evid = e.evidencias || [];
    out.push({ lead_id: L.lead_id, nombre_negocio: L.nombre_negocio, fuente: L.fuente, fuente_url: L.fuente_url, fecha_fuente: L.fecha_fuente,
      otras_fuentes: S(L.otras_fuentes).split(";").filter(Boolean), senales: S(L.senales_oportunidad).split(";").filter(Boolean), evidencias: evid,
      confianza: counter(evid, (x) => x.confianza || "media"), campos_no_encontrados: e.campos_no_encontrados || [],
      no_disponibles: (S(L.notas).match(/no disponibles?[^.;|]*/gi) || []), clasificacion: L.clasificacion, puntaje: L.puntaje_total });
  }
  const supp = await all(env, "SELECT tipo, valor FROM suppression");
  const revision = [];
  for (const c of await all(env, "SELECT * FROM candidates WHERE estado='revision' ORDER BY creado_en DESC LIMIT 200")) {
    const { cand, errs, dup, hits, ok } = await candidateChecks(env, c, leads, supp);
    // Para cada prospecto con el que choca: qué datos nuevos traería este candidato si se fusiona.
    const byId = Object.fromEntries(leads.map((L) => [L.lead_id, L]));
    const nuevos = Object.fromEntries([...dup.exact, ...dup.possible].map(([id]) => { const d = mergeDiff(cand, byId[id] || {}, evBy[id]);
      return [id, { campos: d.campos, evidencias: d.evidencias.map((e) => ({ senal: e.senal, observacion: e.observacion, confianza: e.confianza })) }]; }));
    const cal = cand.calificacion || {};
    revision.push({ archivo: c.id, lote: c.lote, request_id: c.request_id, nombre_negocio: cand.nombre_negocio, nicho: cand.nicho, ciudad: cand.ciudad,
      sitio_web: cand.sitio_web || "", calificado: !!cand.calificacion, clasificacion: cal.clasificacion, puntaje: cal.puntaje_total, errores: errs,
      suprimido: hits, duplicados: dup.exact, posibles_duplicados: dup.possible, nuevos, evidencias: cand.evidencias || [], campos_no_encontrados: cand.campos_no_encontrados || [],
      dossier: c.dossier || null, fuente_ref: c.fuente_ref, listo_para_registrar: ok });
  }
  return { leads: out, revision };
}

export async function followups(env) {
  const leads = await all(env, "SELECT * FROM leads"); const by = Object.fromEntries(leads.map((L) => [L.lead_id, L]));
  const today = todayIso();
  // Seguimientos ya enviados por lead (interacciones salientes): define cuál toca después (policies/contact-cadence.md §1).
  const sent = Object.fromEntries((await all(env, "SELECT lead_id, COUNT(*) AS n FROM interactions WHERE direccion='saliente' AND tipo IN ('seguimiento','llamada') AND resumen NOT LIKE 'Diagnóstico enviado%' GROUP BY lead_id")).map((r) => [r.lead_id, Number(r.n)]));
  const last = Object.fromEntries((await all(env, "SELECT lead_id, MAX(fecha_hora) AS m FROM interactions WHERE tipo IN ('mensaje_inicial','seguimiento','llamada','respuesta_lead') GROUP BY lead_id")).map((r) => [r.lead_id, r.m]));
  const proximas = leads.filter((L) => L.proximo_seguimiento && !FINALS.includes(L.estado_pipeline))
    .map((L) => ({ lead_id: L.lead_id, negocio: L.nombre_negocio, estado: L.estado_pipeline, fecha: L.proximo_seguimiento, vencido: L.proximo_seguimiento < today, accion: nextAction(L),
      canal: L.canal_preferido, ciudad: L.ciudad, enviados: sent[L.lead_id] || 0, clasificacion: L.clasificacion, puntaje_total: L.puntaje_total,
      accion_texto: cleanAction(L.proxima_accion), ultimo_contacto: last[L.lead_id] || "",
      whatsapp_publico: S(L.whatsapp_publico), telefono_publico: S(L.telefono_publico), email_publico: S(L.email_publico), decisor_nombre: S(L.decisor_nombre) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fus = (await all(env, "SELECT * FROM followups ORDER BY fecha_programada")).map((f) => ({ ...f, negocio: by[f.lead_id]?.nombre_negocio || "",
    vencido: !["enviado", "cancelado"].includes(f.estado) && f.fecha_programada < today }));
  const ints = await all(env, "SELECT * FROM interactions WHERE tipo <> 'cambio_estado' ORDER BY fecha_hora DESC LIMIT 200");
  return { proximas, seguimientos: fus, plantillas: PLANTILLAS_SEGUIMIENTO, historial: ints.map((i) => ({ ...i, negocio: by[i.lead_id]?.nombre_negocio || "" })),
    respuestas: ints.filter((i) => i.direccion === "entrante"),
    pausados: leads.filter((L) => L.estado_pipeline === "pausado").map(leadSummary),
    perdidos: leads.filter((L) => ["perdido", "no_contactar"].includes(L.estado_pipeline)).map(leadSummary),
    tareas: await all(env, "SELECT * FROM tasks WHERE estado='abierta' ORDER BY id DESC LIMIT 100") };
}

export async function reports(env) {
  const leads = await all(env, "SELECT * FROM leads");
  const group = (k) => leads.reduce((g, L) => { const key = L[k] || "—"; g[key] ||= { total: 0, A: 0, B: 0, C: 0, descartado: 0 }; g[key].total++; g[key][L.clasificacion]++; return g; }, {});
  const order = ["calificado", "mensaje_borrador", "pendiente_aprobacion", "aprobado", "contactado", "en_conversacion", "interesado", "reunion_agendada",
    "demo_realizada", "propuesta_enviada", "negociacion", "ganado"];
  const hist = await all(env, "SELECT lead_id, resumen FROM interactions WHERE tipo='cambio_estado'");
  const O = outcomeSets(leads, await all(env, "SELECT lead_id, direccion, tipo FROM interactions WHERE direccion='entrante' OR tipo IN ('mensaje_inicial','reunion','opt_out')"));
  const sets = { contactado: new Set(O.contactados), en_conversacion: new Set(O.respondieron), reunion_agendada: new Set(O.reuniones) };
  const reached = {}, reachedIds = {}, now = {};
  const byLead = {}; for (const x of hist) if (x.resumen.includes(" → ")) (byLead[x.lead_id] ||= []).push(x.resumen.split(" → ")[1].split(".")[0]);
  for (const L of leads) {
    const s = new Set(byLead[L.lead_id] || []);
    s.add(L.estado_pipeline); s.add("calificado");
    for (const [st, set] of Object.entries(sets)) if (set.has(L.lead_id)) s.add(st);
    // Quien llegó a una etapa pasó por todas las anteriores del flujo (un ganado también fue contactado).
    const last = Math.max(...order.map((st, i) => (s.has(st) ? i : -1)));
    order.forEach((st, i) => { if (i <= last && (st !== "mensaje_borrador" || s.has(st))) { reached[st] = (reached[st] || 0) + 1; (reachedIds[st] ||= []).push(L.lead_id); } });
    now[L.estado_pipeline] = (now[L.estado_pipeline] || 0) + 1;
  }
  const calidad = {}, nf = {};
  for (const d of await all(env, `SELECT d.content FROM documents d JOIN (SELECT path, MAX(version) v FROM documents WHERE kind='evidencia' GROUP BY path) m ON d.path=m.path AND d.version=m.v`)) {
    const e = JSON.parse(d.content);
    for (const x of e.evidencias || []) calidad[x.confianza || "media"] = (calidad[x.confianza || "media"] || 0) + 1;
    for (const c of e.campos_no_encontrados || []) nf[c] = (nf[c] || 0) + 1;
  }
  const daily = {}, weekly = {};
  for (const L of leads) {
    const d = L.fecha_registro.slice(0, 10); daily[d] = (daily[d] || 0) + 1;
    const dt = new Date(d + "T12:00:00Z"); const jan4 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
    const wk = Math.ceil(((dt - jan4) / 864e5 + ((jan4.getUTCDay() + 6) % 7) + 1) / 7);
    weekly[`${dt.getUTCFullYear()}-S${String(wk).padStart(2, "0")}`] = (weekly[`${dt.getUTCFullYear()}-S${String(wk).padStart(2, "0")}`] || 0) + 1;
  }
  const req = await all(env, "SELECT SUM(encontrados) e, SUM(investigados) i, SUM(descartados) d, SUM(calificados) c FROM research_requests");
  const durs = (await all(env, "SELECT resultado FROM research_jobs WHERE estado='hecho' AND resultado LIKE '%duracion%' LIMIT 500"));
  const cands = await all(env, "SELECT estado, COUNT(*) n FROM candidates GROUP BY estado");
  return { por_nicho: group("nicho"), por_ciudad: group("ciudad"), por_fuente: group("fuente"), embudo: order.map((st) => ({ etapa: st, leads: reached[st] || 0, hoy: now[st] || 0, ids: reachedIds[st] || [] })),
    calidad_evidencia: calidad, campos_no_encontrados: nf, diario: daily, semanal: weekly,
    tiempo_investigacion: durs.length ? `Medido en ${durs.length} trabajos del investigador (ver detalle por solicitud en Prospección).` : "Aún sin trabajos del investigador con duración registrada.",
    prospeccion: req[0] || {}, revision: { pendientes: cands.find((c) => c.estado === "revision")?.n || 0, rechazados: cands.find((c) => c.estado === "rechazado")?.n || 0 } };
}

export async function config(env, POLICIES, APPROVAL_RULES) {
  const year = Number(todayIso().slice(0, 4));
  const vars = ["DENUE_TOKEN", "AUTH_USERS", "WORKER_TOKEN", "N8N_TOKEN", "EVENTS_TOKEN", "CF_ACCESS_AUD", "GOOGLE_PLACES_API_KEY"];
  return { config: await settingsConfig(env), puntuacion: { senales: SCHEMA["x-senales-puntos"], clasificacion: SCHEMA["x-clasificacion"], oportunidad: SCHEMA["x-oportunidad-reglas"] },
    transiciones: TRANSITIONS, politicas: POLICIES, reglas_aprobacion: APPROVAL_RULES,
    dias_inhabiles: [year, year + 1].flatMap((y) => Object.entries(mxHolidays(y)).map(([fecha, motivo]) => ({ fecha, motivo }))),
    integraciones: [
      { nombre: "CRM en Cloudflare D1", estado: "activo" },
      { nombre: "INEGI DENUE", estado: env.DENUE_TOKEN ? "activo (token configurado)" : "preparado, sin token", requiere: env.DENUE_TOKEN ? "" : "secreto DENUE_TOKEN" },
      { nombre: "Investigador local (Mac, Playwright)", estado: env.WORKER_TOKEN ? "habilitado (token configurado)" : "preparado, sin token", requiere: "WORKER_TOKEN + `bin/ww investigator` en el Mac" },
      { nombre: "n8n (autohospedado)", estado: env.N8N_TOKEN ? "habilitado (token configurado)" : "preparado, sin token", requiere: "N8N_TOKEN + instancia local" },
      { nombre: "Cloudflare Access", estado: env.CF_ACCESS_AUD ? "verificado por el Worker" : "no configurado (recomendado)", requiere: "CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD" },
      { nombre: "Google Places API", estado: "no conectado (de pago)", requiere: "autorización explícita" },
      { nombre: "WhatsApp / email saliente", estado: "prohibido en esta fase", requiere: "decisión de negocio y legal" },
    ],
    variables_entorno: Object.fromEntries(vars.map((k) => [k, !!env[k]])),
    automatizaciones: { envios_automaticos: "desactivados (no existe ningún mecanismo de envío)", n8n: env.N8N_TOKEN ? "token configurado (solo lectura y tareas)" : "sin conectar" } };
}

export async function pipeline(env) {
  return { estados: STATES, transiciones: TRANSITIONS, finales: FINALS, con_seguimiento: [...ACTIVE], motivos_perdida: SCHEMA.$defs.motivoPerdida.enum,
    leads: await (async () => { const last = Object.fromEntries((await all(env, "SELECT lead_id, MAX(fecha_hora) AS m FROM interactions WHERE tipo IN ('mensaje_inicial','seguimiento','llamada','respuesta_lead') GROUP BY lead_id")).map((r) => [r.lead_id, r.m]));
      return (await all(env, "SELECT * FROM leads")).map((L) => ({ ...leadSummary(L), accion_texto: cleanAction(L.proxima_accion), ultimo_contacto: last[L.lead_id] || "" })); })() };
}

// "Hoy": lo que una persona debe hacer hoy, para que ningún prospecto activo quede olvidado.
const isDiagSent = (i) => String(i.resumen || "").startsWith("Diagnóstico enviado");
// Estado del diagnóstico por lead: listo (hay diagnóstico visual) → enviado (se registró «Diagnóstico enviado») → contestado (respondió después).
export function diagStateFrom(ids, ints) {
  const out = {}; for (const id of ids) out[id] = "listo";
  const sentAt = {};
  for (const i of ints) if (i.direccion === "saliente" && isDiagSent(i) && (!sentAt[i.lead_id] || i.fecha_hora > sentAt[i.lead_id])) sentAt[i.lead_id] = i.fecha_hora;
  for (const [id, ts] of Object.entries(sentAt)) out[id] = ints.some((i) => i.lead_id === id && i.tipo === "respuesta_lead" && i.fecha_hora > ts) ? "contestado" : "enviado";
  return out;
}
export async function diagStates(env) {
  const ids = (await all(env, "SELECT DISTINCT lead_id FROM documents WHERE path LIKE 'data/outreach/diagnosticos/%'")).map((r) => r.lead_id);
  const ints = await all(env, "SELECT lead_id, tipo, direccion, fecha_hora, resumen FROM interactions WHERE tipo IN ('seguimiento','respuesta_lead')");
  return diagStateFrom(ids, ints);
}
// Actividad de una persona (aprobar, enviar, dar seguimiento, llamar) por día: racha y avance del día.
const ACTIVIDAD = new Set(["aprobacion", "mensaje_inicial", "seguimiento", "llamada"]);
export function streakFrom(ints, today) {
  const dias = new Set(ints.filter((i) => ACTIVIDAD.has(i.tipo)).map((i) => String(i.fecha_hora || "").slice(0, 10)));
  const d = new Date(`${today}T12:00:00Z`); const hoy = dias.has(today); let n = 0;
  if (!hoy) d.setUTCDate(d.getUTCDate() - 1);
  for (let k = 0; k < 400; k++) {
    const ymd = d.toISOString().slice(0, 10);
    if (d.getUTCDay() !== 0) { if (!dias.has(ymd)) break; n++; }  // el domingo no rompe la racha (no se contacta en domingo)
    d.setUTCDate(d.getUTCDate() - 1);
  }
  const deHoy = (t) => ints.filter((i) => i.tipo === t && String(i.fecha_hora || "").startsWith(today)).length;
  return { dias: n, hoy_activo: hoy, aprobados_hoy: deHoy("aprobacion"), enviados_hoy: deHoy("mensaje_inicial") + deHoy("seguimiento") };
}
// Resumen semanal (últimos 7 días contra los 7 anteriores) y primeros logros para celebrar en «Hoy».
const POST_REPLY = ["interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion", "ganado"];
const shiftDay = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const toState = (i, states) => i.tipo === "cambio_estado" && states.some((s) => String(i.resumen || "").includes(` → ${s}`));
export function weekStats(ints, today) {
  const inR = (i, a, b) => { const d = String(i.fecha_hora || "").slice(0, 10); return d >= a && d <= b; };
  const calc = (a, b) => ({
    enviados: ints.filter((i) => i.direccion === "saliente" && ["mensaje_inicial", "seguimiento"].includes(i.tipo) && inR(i, a, b)).length,
    aprobados: ints.filter((i) => i.tipo === "aprobacion" && inR(i, a, b)).length,
    contestaron: new Set(ints.filter((i) => i.direccion === "entrante" && i.tipo === "respuesta_lead" && inR(i, a, b)).map((i) => i.lead_id)).size,
    avanzaron: new Set(ints.filter((i) => toState(i, POST_REPLY) && inR(i, a, b)).map((i) => i.lead_id)).size });
  return { actual: calc(shiftDay(today, -6), today), anterior: calc(shiftDay(today, -13), shiftDay(today, -7)) };
}
export function milestones(ints, leads) {
  const nombre = Object.fromEntries(leads.map((L) => [L.lead_id, L.nombre_negocio]));
  const first = (f) => ints.filter(f).sort((a, b) => String(a.fecha_hora).localeCompare(String(b.fecha_hora)))[0];
  const pack = (i) => (i ? { fecha: i.fecha_hora, lead_id: i.lead_id, negocio: nombre[i.lead_id] || "" } : null);
  const fromLeads = (states) => { const L = leads.find((x) => states.includes(x.estado_pipeline)); return L ? { fecha: "", lead_id: L.lead_id, negocio: L.nombre_negocio } : null; };
  return { primera_respuesta: pack(first((i) => i.direccion === "entrante" && i.tipo === "respuesta_lead")),
    primera_oportunidad: pack(first((i) => toState(i, POST_REPLY))) || fromLeads(POST_REPLY),
    primer_ganado: pack(first((i) => toState(i, ["ganado"]))) || fromLeads(["ganado"]) };
}
export function todayView(leads, fus, today, in7, ints = []) {
  const sent = {}; for (const i of ints) if (i.direccion === "saliente" && (i.tipo === "seguimiento" || i.tipo === "llamada") && !isDiagSent(i)) sent[i.lead_id] = (sent[i.lead_id] || 0) + 1;
  const S2 = (L) => ({ ...leadSummary(L), accion: cleanAction(L.proxima_accion) || NEXT[L.estado_pipeline] || "", fecha: L.proximo_seguimiento });
  const live = leads.filter((L) => !FINALS.includes(L.estado_pipeline) && L.opt_out !== "true");
  const byFecha = (a, b) => (a.fecha || "").localeCompare(b.fecha || "");
  const nombre = Object.fromEntries(leads.map((L) => [L.lead_id, L.nombre_negocio]));
  return {
    hoy: today,
    acciones: live.filter((L) => L.proximo_seguimiento && L.proximo_seguimiento <= today).map((L) => ({ ...S2(L), vencido: L.proximo_seguimiento < today, enviados: sent[L.lead_id] || 0 })).sort(byFecha),
    sin_accion: live.filter((L) => ACTIVE.has(L.estado_pipeline) && (!L.proxima_accion || !L.proximo_seguimiento)).map(S2),
    por_enviar: live.filter((L) => L.estado_pipeline === "aprobado").map(S2),
    por_aprobar: live.filter((L) => L.estado_pipeline === "pendiente_aprobacion").map(S2),
    proximos: live.filter((L) => L.proximo_seguimiento > today && L.proximo_seguimiento <= in7).map(S2).sort(byFecha),
    seguimientos: fus.filter((f) => !["enviado", "cancelado"].includes(f.estado) && f.fecha_programada <= today)
      .map((f) => ({ ...f, negocio: nombre[f.lead_id] || "", vencido: f.fecha_programada < today })),
    racha: streakFrom(ints, today),
    // Contestaron (respuesta registrada) pero siguen en Primer contacto o en pausa: hay que pasarlos a «Respondió».
    sin_pasar: (() => { const r = new Set(ints.filter((i) => i.direccion === "entrante" && i.tipo === "respuesta_lead").map((i) => i.lead_id));
      return live.filter((L) => r.has(L.lead_id) && ["contactado", "pausado"].includes(L.estado_pipeline)).map(S2); })(),
    semana: weekStats(ints, today),
    hitos: milestones(ints, leads),
    // Registros viejos con la fecha pegada (a veces repetida) en el texto de la próxima acción: una persona los limpia con un clic.
    acciones_sucias: live.filter((L) => /·\s*\d{4}-\d{2}-\d{2}/.test(L.proxima_accion || "")).map((L) => ({ lead_id: L.lead_id, nombre_negocio: L.nombre_negocio,
      proxima_accion: cleanAction(L.proxima_accion), proximo_seguimiento: L.proximo_seguimiento || "" })),
  };
}
export async function today(env) {
  const t = todayIso(), d = new Date(`${t}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7);
  return todayView(await all(env, "SELECT * FROM leads"), await all(env, "SELECT * FROM followups"), t, d.toISOString().slice(0, 10),
    await all(env, "SELECT lead_id, tipo, direccion, fecha_hora, resumen FROM interactions WHERE tipo IN ('aprobacion','mensaje_inicial','seguimiento','llamada','respuesta_lead','cambio_estado')"));
}

export function toCsv(headers, rows) {
  const esc = (v) => { const s = v == null ? "" : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\r\n") + "\r\n";
}
export const CSV_EXPORTS = { leads: ["leads", HEADERS.lead, "lead_id"], interactions: ["interactions", HEADERS.interaccion, "rowid"],
  followups: ["followups", HEADERS.seguimiento, "rowid"], suppression: ["suppression", HEADERS.supresion, "rowid"] };
