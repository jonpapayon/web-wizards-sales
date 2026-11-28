// Web Wizards Sales OS — interfaz. Sin dependencias. Todo el texto se inserta como texto (no HTML) salvo el
// markdown, que se escapa antes de convertirse. Ninguna acción de esta interfaz envía mensajes.
const $ = (s, el = document) => el.querySelector(s);
const STATE_LABEL = {
  calificado: "Calificado", descartado: "Descartado", mensaje_borrador: "Borrador", pendiente_aprobacion: "Pendiente de aprobación",
  aprobado: "Aprobado (uso humano)", contactado: "Primer contacto", en_conversacion: "Respondió", interesado: "Interesado",
  reunion_agendada: "Demo programada", demo_realizada: "Demo realizada", propuesta_enviada: "Propuesta enviada", negociacion: "Negociación",
  ganado: "Ganado", perdido: "Perdido", pausado: "Seguimiento futuro", no_contactar: "No contactar",
};
const NICHO = { dentista: "Clínica dental", clinica: "Consultorio / clínica", estetica_spa: "Estética / spa", veterinaria: "Veterinaria",
  belleza: "Salón, barbería, uñas", fitness: "Gimnasio, yoga, pilates", inmobiliaria: "Inmobiliaria", autos: "Agencia de autos", energia_solar: "Paneles solares",
  construccion: "Construcción / remodelación", educacion: "Escuela / academia", viajes: "Agencia de viajes", industrial: "Proveedor industrial",
  retail: "Tienda / retail", distribucion: "Distribuidora / mayorista", otro: "Otro" };
const CANAL = { whatsapp: "WhatsApp", email: "Correo", facebook_messenger: "Messenger", instagram_dm: "Instagram DM", formulario: "Formulario", llamada: "Llamada", telefono: "Llamada" };
const CRITERIO = { citas: ["Citas o reservaciones", 20], whatsapp: ["WhatsApp comercial", 15], anuncios: ["Actividad publicitaria", 15], volumen: ["Volumen / reseñas", 10],
  tamano: ["Sucursales o personal", 10], problema: ["Problema operativo", 15], presencia: ["Presencia digital mejorable", 5], contacto: ["Contacto verificable", 10] };
function scoreLine(L) {
  let c = null; try { c = L.criterios ? JSON.parse(L.criterios) : null; } catch {}
  if (!c) return `${L.puntaje_total}/100 · rúbrica v1 (ICP ${L.puntaje_icp} · Oportunidad ${L.puntaje_oportunidad} · Contacto ${L.puntaje_contacto} · Capacidad ${L.puntaje_capacidad})`;
  return h("div", {}, h("div", {}, `${L.puntaje_total}/100 · rúbrica v2`), h("ul", { style: "margin:4px 0 0;padding-left:18px" },
    Object.entries(CRITERIO).map(([k, [label, mx]]) => h("li", { class: c[k] ? "" : "faint" }, `${label}: ${c[k] ?? 0}/${mx}`))));
}
const MOTIVO = { sin_respuesta: "Sin respuesta", no_interesado: "No interesado", precio: "Precio", sin_presupuesto: "Sin presupuesto",
  ya_tiene_proveedor: "Ya tiene proveedor", no_es_momento: "No es el momento", fuera_de_perfil: "Fuera de perfil", otro: "Otro" };
let NEEDS_DATE = new Set(["contactado", "en_conversacion", "interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion", "pausado"]);
let SESSION = null, FINALS = [];
const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

// ---------------------------------------------------------------- utilidades
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") { if (el.style) el.style.cssText = v; else el.setAttribute("style", v); }  // CSSOM: lo permite la CSP style-src 'self'; setAttribute("style") no
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
// Ícono del sprite de index.html. Decorativo por defecto (aria-hidden); con label se anuncia.
function icon(name, label) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "i");
  if (label) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); } else svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "use"); use.setAttribute("href", `#i-${name}`); svg.append(use);
  return svg;
}
// Estado vacío: qué significa y, si aplica, el siguiente paso.
function emptyState(title, text, action) {
  return h("div", { class: "empty-state" }, h("div", { class: "empty-ico" }, icon("empty")), h("strong", {}, title), text ? h("p", {}, text) : null, action || null);
}
const fmtDate = (s) => (s ? s.slice(0, 10) : "—");
const fmtDT = (s) => (s ? s.replace("T", " ").slice(0, 16) : "—");
const who = () => { try { return localStorage.getItem("ww-name") || ""; } catch { return ""; } };
const setWho = (n) => { try { localStorage.setItem("ww-name", n); } catch {} $("#who-name").textContent = n || "sin nombre"; };

async function api(path, body) {
  const opt = body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json", "X-WW-Token": SESSION.token },
    body: JSON.stringify({ por: who(), ...body }),
  };
  const r = await fetch(path, opt);
  let data; try { data = await r.json(); } catch { data = { ok: false, error: `Respuesta inesperada (${r.status})` }; }
  if (r.status === 401 && data.login) { renderLogin(); throw new Error("Sesión expirada: inicia sesión."); }
  if (!r.ok || data.ok === false) throw new Error(data.error || `Error ${r.status}`);
  return data;
}
const isWorker = () => SESSION?.backend === "worker";

function renderLogin(msg = "") {
  document.querySelector(".layout").setAttribute("hidden", "");
  let box = $("#login");
  if (!box) { box = h("div", { id: "login", class: "modal-back", style: "background:var(--bg)" }); document.body.append(box); }
  const user = h("input", { class: "input", id: "lg-user", autocomplete: "username", required: true });
  const pass = h("input", { class: "input", id: "lg-pass", type: "password", autocomplete: "current-password", required: true });
  const err = h("p", { class: "notice bad", hidden: !msg }, msg);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: user.value, password: pass.value }) });
      const d = await r.json();
      if (!r.ok) { err.textContent = d.error || "No se pudo iniciar sesión."; err.hidden = false; pass.value = ""; return; }
      box.remove(); document.querySelector(".layout").removeAttribute("hidden"); init();
    } catch { err.textContent = "No se pudo conectar con el servidor."; err.hidden = false; }
  };
  box.replaceChildren(h("form", { class: "modal", onsubmit: submit },
    h("div", { class: "brand", style: "padding:0 0 12px" }, h("div", { class: "logo" }, icon("mark")), h("div", {}, "Web Wizards", h("small", {}, "Sales OS"))),
    h("h2", {}, "Iniciar sesión"), h("p", {}, "Acceso privado. La información comercial solo se muestra con sesión."), err,
    h("label", { for: "lg-user" }, "Usuario"), user, h("label", { for: "lg-pass" }, "Contraseña"), pass,
    h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Entrar"))));
  user.focus();
}
function toast(msg, kind = "") {
  const t = h("div", { class: `toast ${kind}`, role: "status" }, msg);
  $("#toasts").append(t); setTimeout(() => t.remove(), kind === "bad" ? 9000 : 4500);
}
function badgeClass(c) { return h("span", { class: `badge ${c || "neutral"}` }, c === "descartado" ? "Desc." : c || "—"); }
// Color del punto por etapa: lo que te toca (aprobar), en contacto, avanzando, cerrado, bloqueado.
const STATE_GROUP = { mensaje_borrador: "todo", pendiente_aprobacion: "todo", aprobado: "todo", contactado: "contact", en_conversacion: "contact",
  interesado: "won", reunion_agendada: "won", demo_realizada: "won", propuesta_enviada: "won", negociacion: "won", ganado: "won" };
function stateEl(s) {
  const g = s === "no_contactar" ? "blocked" : FINALS.includes(s) ? "final" : s === "pausado" ? "paused" : STATE_GROUP[s] || "";
  return h("span", { class: `state ${g}` }, STATE_LABEL[s] || s);
}
// Leyenda única de clases y etapas (Prospectos y Pipeline). Los mismos colores significan lo mismo en todas las secciones.
function legendBar() {
  const dot = (cls, label) => h("span", { class: `state ${cls}` }, label);
  return h("div", { class: "legend-bar", "aria-label": "Qué significa cada color" },
    h("span", { class: "lg-group" }, h("span", { class: "lg-title" }, "Clase:"), badgeClass("A"), "prioridad alta", badgeClass("B"), "media", badgeClass("C"), "baja, sin mensaje"),
    h("span", { class: "lg-group" }, h("span", { class: "lg-title" }, "Etapa:"), dot("", "calificado"), dot("todo", "te toca (preparar, aprobar o enviar)"), dot("contact", "en contacto"),
      dot("won", "avanzando o ganado"), dot("final", "cerrado o en pausa"), dot("blocked", "no contactar")));
}
// Carga: silueta de título + filas (se parece a casi todas las vistas y no salta al llegar los datos).
function skeleton(label = "Cargando…") {
  return h("div", { class: "sk-page", "aria-busy": "true", "aria-label": label }, h("div", { class: "sk-label", role: "status" }, label), h("div", { class: "skeleton sk-title" }), h("div", { class: "skeleton sk-sub" }),
    h("div", { class: "sk-rows" }, Array.from({ length: 6 }, () => h("div", { class: "skeleton sk-row" }))));
}

// markdown mínimo y seguro (escapa primero)
function esc(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)|]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
}
function md(text) {
  const out = []; const lines = (text || "").split("\n"); let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const b = []; i++; while (i < lines.length && !/^```/.test(lines[i])) b.push(lines[i++]); i++; out.push(`<pre>${esc(b.join("\n"))}</pre>`); continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
      const body = rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r));
      out.push("<table>" + body.map((r, k) => "<tr>" + cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("") + "</tr>").join("") + "</table>");
      continue;
    }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^>\s?/.test(l)) { const b = []; while (i < lines.length && /^>\s?/.test(lines[i])) b.push(lines[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${b.map(inline).join("<br>")}</blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const b = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) b.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, "")); out.push("<ul>" + b.map((x) => `<li>${inline(x.replace(/^\[ \]\s*|^\[x\]\s*/i, (c) => (c.includes("x") ? "☑ " : "☐ ")))}</li>`).join("") + "</ul>"); continue; }
    if (!l.trim()) { i++; continue; }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#|\||>|```|\s*([-*]|\d+\.)\s)/.test(lines[i])) p.push(lines[i++]);
    out.push(`<p>${p.map(inline).join("<br>")}</p>`);
  }
  const d = h("div", { class: "md" }); d.innerHTML = out.join(""); return d;
}

// ---------------------------------------------------------------- modales
function modal({ title, text, fields = [], confirm = "Confirmar", danger = false, checks = [] }) {
  return new Promise((resolve) => {
    const inputs = {};
    const opener = document.activeElement;  // al cerrar, el foco vuelve a donde estaba
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(null); } };
    const close = (v) => { document.removeEventListener("keydown", onKey); back.remove(); if (opener && opener.focus) opener.focus(); resolve(v); };
    document.addEventListener("keydown", onKey);
    const body = h("div", {},
      fields.map((f) => [h("label", { for: `f-${f.name}` }, f.label),
        inputs[f.name] = f.type === "select"
          ? h("select", { class: "input", id: `f-${f.name}` }, f.options.map((o) => h("option", { value: o.value, selected: String(o.value) === String(f.value ?? "") }, o.label)))
          : f.type === "textarea" ? (() => { const t = h("textarea", { class: "input", id: `f-${f.name}`, placeholder: f.placeholder || "" }); t.value = f.value || ""; return t; })()
          : h("input", { class: "input", id: `f-${f.name}`, type: f.type || "text", placeholder: f.placeholder || "", value: f.value || "" })]),
      checks.map((c, k) => h("label", { class: "check" }, inputs[`chk${k}`] = h("input", { type: "checkbox" }), c)));
    const ok = h("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => {
      const vals = {}; for (const f of fields) { vals[f.name] = inputs[f.name].value.trim(); if (f.required && !vals[f.name]) { inputs[f.name].focus(); return toast(`Falta: ${f.label}`, "bad"); } }
      for (let k = 0; k < checks.length; k++) if (!inputs[`chk${k}`].checked) return toast("Marca la casilla de confirmación.", "bad");
      close(vals);
    } }, confirm);
    const back = h("div", { class: "modal-back", onclick: (e) => e.target === back && close(null) },
      h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "modal-title" }, h("h2", { id: "modal-title" }, title), text ? h("p", { style: "white-space:pre-line" }, text) : null, body,
        h("div", { class: "actions" }, h("button", { class: "btn", onclick: () => close(null) }, "Cancelar"), ok)));
    document.body.append(back);
    (Object.values(inputs)[0] || ok).focus();
  });
}
async function askName() {
  const r = await modal({ title: "¿Quién eres?", text: "Tu nombre se guarda en este navegador y se registra en la auditoría de cada aprobación o acción. Nunca uses el nombre de un agente.",
    fields: [{ name: "n", label: "Nombre y apellido", required: true, value: who() }], confirm: "Guardar" });
  if (r) setWho(r.n); return r?.n;
}

// ---------------------------------------------------------------- acciones de lead (comparten validación con crm_tool.py)
const MONEY = { placeholder: "Ej. 6000 (MXN, sin comas)" };
async function moveLead(L, to, after) {
  const fields = [];
  if (to === "perdido") fields.push({ name: "motivo_perdida", label: "Motivo de pérdida", type: "select", options: Object.entries(MOTIVO).map(([value, label]) => ({ value, label })) });
  if (to === "demo_realizada") fields.push({ name: "fecha_demo", label: "Fecha de la demostración", type: "date", required: true, value: L.fecha_demo || todayStr() });
  if (to === "propuesta_enviada" || to === "negociacion") fields.push({ name: "fecha_propuesta", label: "Fecha en que se envió la propuesta", type: "date", required: true, value: L.fecha_propuesta || todayStr() },
    { name: "monto_implementacion", label: "Implementación propuesta (MXN, opcional)", ...MONEY, value: L.monto_implementacion || "" },
    { name: "monto_mensual", label: "Mensualidad propuesta (MXN, opcional)", ...MONEY, value: L.monto_mensual || "" });
  if (NEEDS_DATE.has(to)) fields.push({ name: "proxima_accion", label: "Próxima acción concreta", placeholder: "Ej. Llamar para confirmar la demo", required: true },
    { name: "fecha", label: "Fecha de la próxima acción (día hábil; domingos y festivos se rechazan)", type: "date", required: true });
  fields.push({ name: "nota", label: "Nota (opcional)", type: "textarea" });
  const r = await modal({ title: `Mover a «${STATE_LABEL[to]}»`, text: `${L.nombre_negocio} · ${STATE_LABEL[L.estado_pipeline]} → ${STATE_LABEL[to]}. Solo se permiten transiciones válidas del esquema.`, fields, confirm: "Mover" });
  if (!r) return;
  const { fecha, nota, ...extra } = r;
  try { await api(`/api/leads/${L.lead_id}/transition`, { to, nota, proximo_seguimiento: fecha, ...extra }); toast("Estado actualizado y auditado.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
async function editNext(L, after) {
  const r = await modal({ title: "Próxima acción", text: `${L.nombre_negocio}: qué sigue y cuándo. Evita contactos olvidados.`,
    fields: [{ name: "proxima_accion", label: "Próxima acción concreta", required: true, value: plainAction(L.proxima_accion), placeholder: "Ej. Enviar propuesta con alcance de recordatorios" },
      { name: "fecha", label: "Nueva fecha (día hábil)", type: "date", required: true, value: L.proximo_seguimiento || addBizDays(todayStr(), 3) },
      { name: "nota", label: "Nota (opcional)", type: "textarea" }], confirm: "Guardar" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/next`, { proxima_accion: r.proxima_accion, proximo_seguimiento: r.fecha, nota: r.nota }); toast("Próxima acción guardada.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
async function editContact(L, after) {
  const r = await modal({ title: "Editar contacto", text: `${L.nombre_negocio}: solo datos que el propio negocio publica. Lo que dejes vacío no cambia.`,
    fields: [{ name: "email_publico", label: "Correo publicado", type: "email", value: L.email_publico || "" },
      { name: "whatsapp_publico", label: "WhatsApp publicado (10 dígitos)", type: "tel", value: L.whatsapp_publico || "" },
      { name: "fuente_url", label: "¿Dónde lo publica? (URL)", type: "url", required: true, placeholder: "https://…" }], confirm: "Guardar" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/contact`, r); toast("Contacto guardado y auditado.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
async function approveLead(L, after) {
  if (!isWorker() && !who() && !(await askName())) return;
  const r = await modal({ title: "Aprobar para uso humano", text: `${L.nombre_negocio}: el borrador queda listo para que una persona lo envíe desde su propia cuenta. Este sistema NO enviará nada.`
      + (isWorker() ? ` Se registrará como aprobado por ${SESSION.nombre} (tu sesión).` : ""),
    fields: isWorker() ? [] : [{ name: "por", label: "Aprobado por (persona)", required: true, value: who() }],
    checks: ["Revisé el mensaje, sus evidencias y las observaciones de cumplimiento. Entiendo que aprobar no envía el mensaje."], confirm: "Aprobar" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/approve`, { aprobado_por: r.por || SESSION.nombre }); toast("Aprobado. Nada fue enviado.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
// Suma n días hábiles (lunes a viernes). Los festivos los rechaza el servidor con su propio calendario.
function addBizDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w !== 0 && w !== 6) n--; }
  return d.toISOString().slice(0, 10);
}
const CANALES = ["whatsapp", "email", "telefono", "formulario_web", "instagram_dm", "facebook_messenger", "presencial"];
// «Marcar como enviado»: una persona ya envió el mensaje aprobado fuera del sistema. Hace los dos pasos de siempre con los
// mismos endpoints: registra la interacción (mensaje_inicial) y mueve a «Primer contacto» con el FU1 (D+3 hábiles, policies/contact-cadence.md).
async function markSent(L, after, canal) {
  if (!isWorker() && !who() && !(await askName())) return;
  const persona = isWorker() ? SESSION.nombre : who();
  const canal0 = CANALES.includes(canal) ? canal : CANALES.includes(L.canal_preferido) ? L.canal_preferido : "whatsapp";
  const r = await modal({ title: "Marcar como enviado", text: `${L.nombre_negocio}: el CRM anota el envío con fecha y hora y programa solo el primer seguimiento (Recordatorio) a 3 días hábiles. Puedes cambiar la fecha. Este sistema no envía nada.`,
    fields: [{ name: "canal", label: "Canal por el que se envió", type: "select", value: canal0, options: CANALES.map((v) => ({ value: v, label: CANAL[v] || v })) },
      { name: "resumen", label: "Resumen (sin datos sensibles)", type: "textarea", required: true, value: `Mensaje inicial aprobado enviado por ${persona}.` },
      { name: "proxima_accion", label: "Próxima acción", required: true, value: "Enviar seguimiento 1 (FU1) si no responde" },
      { name: "fecha", label: "Fecha del seguimiento (FU1 = 3 días hábiles; festivos se rechazan)", type: "date", required: true, value: addBizDays(todayStr(), 3) }],
    checks: ["Confirmo que una persona ya envió este mensaje desde su propia cuenta."], confirm: "Registrar envío" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/interaction`, { direccion: "saliente", tipo: "mensaje_inicial", canal: r.canal, resumen: r.resumen }); }
  catch (e) { return toast(e.message, "bad"); }
  try { await api(`/api/leads/${L.lead_id}/transition`, { to: "contactado", proxima_accion: r.proxima_accion, proximo_seguimiento: r.fecha, nota: "Envío registrado desde el dashboard" });
    delete LEAD_CACHE[L.lead_id]; toast(`Envío registrado. Primer seguimiento programado para el ${prettyDate(r.fecha)}; ya aparece en Seguimientos.`, "ok"); }
  catch (e) { toast(`El envío quedó registrado, pero no se pudo mover a «Primer contacto»: ${e.message}. Muévelo desde la ficha.`, "bad"); }
  after();
}
// «Abrir en WhatsApp» (policies/consent.md §2: manual, una persona, uno a uno, al número que el negocio publica, tras aprobación).
// Solo arma un enlace wa.me con el texto escrito; quien envía es la persona, en su WhatsApp. El CRM no envía nada.
function waNumber(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10) return `52${d}`;                      // número nacional de 10 dígitos
  if (d.length === 12 && d.startsWith("52")) return d;         // +52 + 10 dígitos
  if (d.length === 13 && d.startsWith("521")) return `52${d.slice(3)}`;  // formato móvil antiguo
  return null;
}
function waLink(raw, text) { const n = waNumber(raw); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null; }
const sendableDraft = (L, b) => L?.estado_pipeline === "aprobado" && b && !(b.meta?.estado || "").startsWith("no_elegible") && waNumber(L.whatsapp_publico);
async function openWhatsApp(L, b) {
  const url = sendableDraft(L, b) ? waLink(L.whatsapp_publico, b.mensaje || "") : null;
  if (!url) return toast("Solo se abre WhatsApp para leads aprobados con un WhatsApp publicado y completo.", "bad");
  const verif = (b.verificacion || "").replace(/^[-*]\s*/gm, "• ").replace(/\*\*/g, "").trim();
  const ok = await modal({ title: "Abrir en WhatsApp", confirm: "Abrir WhatsApp",
    text: `Se abrirá WhatsApp con el mensaje ya escrito para ${L.nombre_negocio} (+${waNumber(L.whatsapp_publico)}). Tú lo revisas y presionas Enviar; el CRM no envía nada.`
      + (verif ? `\n\nAntes de enviar, verifica:\n${verif}` : ""),
    checks: ["Revisé la verificación previa y confirmé que este número es el WhatsApp que publica el negocio."] });
  if (!ok) return;
  const a = h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }); document.body.append(a); a.click(); a.remove();
  toast("WhatsApp abierto con el mensaje escrito. Cuando lo envíes, regresa y presiona «Ya lo envié».", "ok");
}
// «Enviar diagnóstico» (R-entrega_diagnostico en templates/outreach/response-playbook.md): cuando el lead aceptó el diagnóstico
// del primer contacto. Arma el texto desde «Auditoría a enviar si acepta» (copia del §10.6 del dossier); la persona lo edita,
// lo envía desde su WhatsApp o correo y lo registra como seguimiento «Diagnóstico enviado». El CRM no envía nada.
const DIAG_STATES = ["en_conversacion", "interesado"];
function diagnosisSource(d) {
  const b = (d.borradores || []).find((x) => (x.auditoria || "").trim());
  if (b) return b.auditoria;
  const t = d.dossier || ""; const m = t.match(/^###\s*10\.6[^\n]*\n/m);
  if (!m) return "";
  const rest = t.slice(m.index + m[0].length); const end = rest.search(/^#{2,3}\s/m);
  return end >= 0 ? rest.slice(0, end) : rest;
}
function diagnosisText(L, raw, canal) {
  const wa = canal === "whatsapp";
  const lines = String(raw || "").split("\n")
    .filter((l) => !/^\s*(>|#|\|)/.test(l))                                  // notas de plantilla, títulos y tablas internas
    .map((l) => {
      let t = l.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, wa ? "$1" : "$1 ($2)");
      if (wa) t = t.replace(/\s*\((https?:\/\/[^)\s]+)\)/g, "");
      t = t.replace(/\*\*([^*]+)\*\*/g, wa ? "*$1*" : "$1");
      const top = /^[-*]\s+/.test(t);
      t = t.replace(/^\s*[-*]\s+/, "").trimEnd();
      if (/^\*?Lo que ya hacen bien/i.test(t)) t = `✅ ${t}`;
      return top && t ? `\n${t}` : t;
    });
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const n = L.nombre_negocio || "su negocio";
  return `¡Gracias! Aquí va el diagnóstico de ${n}:\n\n${body}\n\nSi le sirve, en 10 minutos le muestro cómo se vería la #1 en ${n}. ¿Le acomoda esta semana?`;
}
const canSendDiagnosis = (L, d) => DIAG_STATES.includes(L?.estado_pipeline) && !!diagnosisSource(d).trim();
async function sendDiagnosis(L, d, after) {
  if (!canSendDiagnosis(L, d)) return toast("El diagnóstico se envía cuando el lead está en conversación y tiene la sección «Auditoría a enviar si acepta».", "bad");
  const num = waNumber(L.whatsapp_publico);
  const canal = num ? "whatsapp" : "email";
  const r = await modal({ title: "Enviar diagnóstico",
    text: (num ? `Se abrirá WhatsApp (+${num}) con este texto. Tú lo revisas y presionas Enviar; el CRM no envía nada.`
               : `Este lead no tiene un WhatsApp publicado completo: copia el texto y envíalo por correo (asunto «Diagnóstico de ${L.nombre_negocio || ""}»).`)
      + "\n\nEdita el saludo si sabes el nombre. Solo HECHOS; las hipótesis van como pregunta. Sin precios, plazos ni promesas.",
    fields: [{ name: "texto", label: "Diagnóstico", type: "textarea", required: true, value: diagnosisText(L, diagnosisSource(d), canal) }],
    checks: ["Confirmé en el navegador cada evidencia de confianza media o baja, y el lead aceptó recibir el diagnóstico."],
    confirm: num ? "Abrir WhatsApp" : "Copiar texto" });
  if (!r) return;
  if (num && r.texto.length > 900) toast(`El texto tiene ${r.texto.length} caracteres; la guía sugiere ≤ 900 en WhatsApp.`, "bad");
  if (num) { const a = h("a", { href: waLink(L.whatsapp_publico, r.texto), target: "_blank", rel: "noopener noreferrer" }); document.body.append(a); a.click(); a.remove(); }
  else await copyText(r.texto, "Diagnóstico copiado. Pégalo en tu correo.");
  const done = await modal({ title: "¿Ya lo enviaste?", text: "Cuando lo hayas enviado, regístralo para que quede en el historial como seguimiento «Diagnóstico enviado».", confirm: "Ya lo envié, registrar" });
  if (!done) return toast("No se registró el envío. Puedes hacerlo después con «Registrar interacción».", "ok");
  if (!isWorker() && !who() && !(await askName())) return;
  try { await api(`/api/leads/${L.lead_id}/interaction`, { direccion: "saliente", tipo: "seguimiento", canal, resumen: "Diagnóstico enviado" }); toast("Envío del diagnóstico registrado.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
async function copyText(text, okMsg = "Copiado.") {
  try { await navigator.clipboard.writeText(text); toast(okMsg, "ok"); } catch { toast("No se pudo copiar automáticamente; selecciona el texto.", "bad"); }
}
async function requestChanges(L, after) {
  const r = await modal({ title: "Pedir cambios", fields: [{ name: "nota", label: "¿Qué hay que cambiar?", type: "textarea", required: true }], confirm: "Enviar a borrador" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/request-changes`, { nota: r.nota }); toast("Vuelve a borrador con tu nota.", "ok"); after(); } catch (e) { toast(e.message, "bad"); }
}
async function logInteraction(L, after) {
  const r = await modal({ title: "Registrar interacción", text: "Solo registra lo que ya ocurrió fuera del sistema. No envía nada.",
    fields: [{ name: "kind", label: "Tipo", type: "select", options: [
      { value: "entrante|respuesta_lead", label: "Respuesta recibida del prospecto" },
      { value: "saliente|mensaje_inicial", label: "Una persona envió el mensaje inicial aprobado" },
      { value: "saliente|seguimiento", label: "Una persona envió un seguimiento" },
      { value: "saliente|llamada", label: "Una persona hizo una llamada" },
      { value: "interna|reunion", label: "Reunión realizada" }, { value: "interna|nota", label: "Nota interna" }] },
      { name: "canal", label: "Canal", type: "select", options: ["email", "whatsapp", "telefono", "formulario_web", "instagram_dm", "facebook_messenger", "presencial"].map((v) => ({ value: v, label: v })) },
      { name: "resumen", label: "Resumen (sin datos sensibles)", type: "textarea", required: true }],
    checks: ["Si es una respuesta: no contiene una petición de baja (si la contiene, usa «Registrar baja»)."], confirm: "Registrar" });
  if (!r) return;
  const [direccion, tipo] = r.kind.split("|");
  if (direccion === "saliente" && !isWorker() && !who() && !(await askName())) return;
  try { await api(`/api/leads/${L.lead_id}/interaction`, { direccion, tipo, canal: tipo === "nota" || tipo === "reunion" ? "interno" : r.canal, resumen: r.resumen }); toast("Interacción registrada.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
async function optOut(L, after) {
  const r = await modal({ title: "Registrar baja (no contactar)", danger: true,
    text: "Irreversible: el prospecto pasa a «No contactar», sus datos de contacto entran a la lista de exclusión y se cancelan sus seguimientos.",
    fields: [{ name: "fuente", label: "Origen de la baja", placeholder: "Ej. respuesta por email del 12-nov: «no me interesa»", required: true },
      { name: "confirm", label: "Escribe BAJA para confirmar", required: true }], confirm: "Registrar baja" });
  if (!r) return;
  if (r.confirm.toUpperCase() !== "BAJA") return toast("No se registró: escribe BAJA para confirmar.", "bad");
  try { await api(`/api/leads/${L.lead_id}/optout`, { fuente: r.fuente }); toast("Baja registrada. El prospecto no volverá a contactarse.", "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
// ---------------------------------------------------------------- alta manual e importación CSV (entran como candidatos «por investigar»)
const IMPORT_COLS = ["nombre_negocio", "nicho", "subnicho", "ciudad", "estado_mx", "direccion", "telefono_publico", "whatsapp_publico", "email_publico",
  "sitio_web", "google_maps_url", "instagram_url", "facebook_url", "fuente", "fuente_url", "notas"];
const FUENTES = ["manual", "google_maps", "meta_ad_library", "sitio_web", "instagram", "facebook", "google_busqueda", "doctoralia", "directorio_otro", "referido", "evento"];
function parseCsv(text) {  // RFC 4180: comas, comillas dobles y saltos de línea dentro de comillas
  const rows = []; let row = [], f = "", q = false; text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function importSummary(res) {
  const lines = [`${res.creados.length} candidato(s) creados en Investigación → «Por investigar».`];
  if (res.duplicados.length) lines.push(`${res.duplicados.length} duplicado(s) omitidos: ${res.duplicados.slice(0, 5).map((d) => `fila ${d.fila} (${d.nombre} = ${d.de.join(", ")})`).join("; ")}${res.duplicados.length > 5 ? "…" : ""}`);
  if (res.excluidos) lines.push(`${res.excluidos} en lista de exclusión: no se guardaron.`);
  if (res.invalidos.length) lines.push(`${res.invalidos.length} fila(s) con errores: ${res.invalidos.slice(0, 5).map((x) => `fila ${x.fila}: ${x.errores.join(", ")}`).join(" · ")}${res.invalidos.length > 5 ? "…" : ""}`);
  const posibles = res.creados.filter((c) => c.posibles_duplicados?.length);
  if (posibles.length) lines.push(`${posibles.length} con posible duplicado por nombre y ciudad: revísalos antes de registrar.`);
  return lines;
}
async function newProspect() {
  const r = await modal({ title: "Nuevo prospecto", text: "Entra a Investigación como «por investigar» (sin calificar). Solo datos públicos del negocio, con su fuente.",
    fields: [{ name: "nombre_negocio", label: "Nombre del negocio", required: true },
      { name: "nicho", label: "Nicho", type: "select", options: Object.entries(NICHO).map(([value, label]) => ({ value, label })) },
      { name: "ciudad", label: "Ciudad", required: true }, { name: "estado_mx", label: "Estado", required: true },
      { name: "telefono_publico", label: "Teléfono publicado (opcional)" }, { name: "whatsapp_publico", label: "WhatsApp publicado (opcional)" },
      { name: "email_publico", label: "Email publicado (opcional)" }, { name: "sitio_web", label: "Sitio web (opcional)", placeholder: "https://…" },
      { name: "google_maps_url", label: "Enlace de Google Maps (opcional)", placeholder: "https://maps.google.com/…" },
      { name: "fuente", label: "Dónde lo encontraste", type: "select", options: FUENTES.map((x) => ({ value: x, label: x })) },
      { name: "fuente_url", label: "URL de la fuente (si no es ninguna de las anteriores)", placeholder: "https://…" },
      { name: "notas", label: "Notas (opcional)", type: "textarea" }], confirm: "Agregar" });
  if (!r) return;
  try { const res = (await api("/api/candidates", { rows: [r], origen: "manual", por: who() })).resultado;
    if (res.creados.length) { toast("Agregado a Investigación → Por investigar.", "ok"); location.hash = "#/investigacion"; } else toast(importSummary(res).slice(1).join(" "), "bad"); }
  catch (e) { toast(e.message, "bad"); }
}
function downloadTemplate() {
  const ej = ["Clínica Ejemplo", "dentista", "ortodoncia", "Morelia", "Michoacán", "Av. Ejemplo 123", "443 000 0000", "", "", "https://ejemplo.mx", "https://maps.google.com/?cid=0", "", "", "google_maps", "", "Fila de ejemplo: bórrala"];
  const csv = [IMPORT_COLS.join(","), ej.map((x) => (/[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(",")].join("\n") + "\n";
  const a = h("a", { href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })), download: "plantilla-prospectos.csv" });
  document.body.append(a); a.click(); a.remove();
}
async function importCsv() {
  const input = h("input", { type: "file", accept: ".csv,text/csv" });
  input.onchange = async () => {
    const file = input.files[0]; if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast("Archivo demasiado grande (máximo 2 MB).", "bad");
    const rows = parseCsv(await file.text());
    if (rows.length < 2) return toast("El CSV no tiene filas de datos.", "bad");
    const head = rows[0].map((x) => x.trim().toLowerCase());
    const missing = ["nombre_negocio", "ciudad", "estado_mx"].filter((c) => !head.includes(c));
    if (missing.length) return toast(`Faltan columnas: ${missing.join(", ")}. Descarga la plantilla.`, "bad");
    const data = rows.slice(1).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ""]).filter(([k]) => IMPORT_COLS.includes(k))));
    if (data.length > 1000) return toast("Máximo 1000 filas por archivo.", "bad");
    const ok = await modal({ title: "Importar prospectos", text: `${data.length} fila(s) de «${file.name}». Entran a Investigación como «por investigar». Se omiten duplicados del CRM y de la cola, y negocios en la lista de exclusión.`, confirm: "Importar" });
    if (!ok) return;
    const total = { creados: [], duplicados: [], excluidos: 0, invalidos: [] };
    try {
      for (let i = 0; i < data.length; i += 100) {  // lotes de 100 (límite por petición)
        const res = (await api("/api/candidates", { rows: data.slice(i, i + 100), origen: "csv", por: who() })).resultado;
        total.creados.push(...res.creados); total.excluidos += res.excluidos;
        total.duplicados.push(...res.duplicados.map((d) => ({ ...d, fila: d.fila + i }))); total.invalidos.push(...res.invalidos.map((d) => ({ ...d, fila: d.fila + i })));
      }
    } catch (e) { toast(e.message, "bad"); }
    await modal({ title: "Resultado de la importación", text: importSummary(total).join("\n"), confirm: "Ver en Investigación" }) && (location.hash = "#/investigacion");
  };
  input.click();
}
function transitionSelect(L, transitions, after) {
  const opts = transitions.filter((t) => t !== "aprobado");
  if (!opts.length) return null;
  return h("select", { class: "input", "aria-label": "Mover a", onchange: (e) => { const v = e.target.value; e.target.value = ""; if (v) moveLead(L, v, after); } },
    h("option", { value: "" }, "Mover a…"), opts.map((t) => h("option", { value: t }, STATE_LABEL[t])));
}

// ---------------------------------------------------------------- vistas
const views = {};

function hbar(label, n, total) {
  return h("div", { class: "hbar" }, h("span", { class: "lbl", title: label }, label), h("div", { class: "track" }, h("div", { class: "fill", style: `width:${total ? (100 * n) / total : 0}%` })), h("span", { class: "n" }, n));
}

// Etiquetas legibles para códigos del esquema (el código queda como dato secundario en el title).
const SENAL = { WEB_NONE: "Sin sitio web", WEB_SOCIAL_ONLY: "Solo tiene redes sociales", WEB_BROKEN: "Sitio roto o con error", WEB_NOT_MOBILE: "Su sitio no se ve bien en celular", WEB_NO_HTTPS: "Sitio sin candado de seguridad (HTTPS)",
  WEB_OUTDATED: "Sitio viejo, sin actualizar", WEB_SLOW: "Sitio lento", WEB_NO_CTA: "Su sitio no invita a agendar ni a escribir", BOOK_NONE: "No se puede agendar en línea", BOOK_PHONE_ONLY: "Citas solo por teléfono",
  WA_NO_LINK: "WhatsApp sin botón directo", WA_NONE: "Sin WhatsApp", FORM_BROKEN: "Formulario de contacto roto", REV_CONTACT_ISSUES: "Reseñas que se quejan de que no contestan", REV_UNANSWERED: "Reseñas sin responder",
  GBP_INCOMPLETE: "Perfil de Google incompleto", INFO_INCONSISTENT: "Datos que no coinciden entre fuentes", ADS_WEAK_LANDING: "Anuncia pero su página no convierte", GROWTH_SIGNAL: "Está creciendo (nueva sucursal o contratando)" };
const SERVICIO = { citas_whatsapp: "Citas por WhatsApp", seguimiento_comercial: "Seguimiento comercial", agente_ia: "Agente de IA", web_conversion: "Web que convierte", sistema_interno: "Sistema interno",
  reputacion: "Reputación", integraciones: "Integraciones", sitio_nuevo: "Sitio nuevo", rediseno_web: "Rediseño web", whatsapp_integracion: "Integración de WhatsApp", agenda_en_linea: "Agenda en línea",
  automatizacion: "Automatización", seo_local: "SEO local" };
// Oportunidades de venta (uso interno): problema detectado → qué venderle, precio de lanzamiento y pregunta para confirmarlo.
// Catálogo en config/oportunidades.json (precios de templates/propuestas/guia-precios.md); llega en el detalle del lead, nunca en archivos estáticos.
const OPP_ORDEN = ["A", "F", "B", "D", "C", "E", "REGALO"];
function oportunidades(L, cat) {
  if (!cat) return [];
  const items = [], vistos = new Set();
  (L.senales_oportunidad || "").split(";").filter(Boolean).forEach((sg) => {
    const o = cat.senales?.[sg]; if (!o || !cat.modulos[o.modulo]) return;
    items.push({ ...o, origen: "Detectado al investigar" }); vistos.add(o.modulo);
  });
  (L.servicio_recomendado || "").split(";").filter(Boolean).forEach((sv) => {
    const o = cat.servicios?.[sv]; if (!o || !cat.modulos[o.modulo] || vistos.has(o.modulo)) return;
    items.push({ ...o, problema: `Servicio recomendado en la calificación: ${SERVICIO[sv] || sv}`, origen: "Recomendado al calificar" }); vistos.add(o.modulo);
  });
  return items.sort((a, b) => OPP_ORDEN.indexOf(a.modulo) - OPP_ORDEN.indexOf(b.modulo));
}
function precioModulo(m) {
  if (m.implementacion === null) return "Por cotizar";
  if (!m.implementacion && !m.mensual) return "Gratis";
  return `${money(m.implementacion)}${m.mensual ? ` + ${money(m.mensual)}/mes` : ""}`;
}
function oppCard(L, cat) {
  const items = oportunidades(L, cat);
  if (!cat) return null;
  const mods = [...new Set(items.map((i) => i.modulo))].map((k) => cat.modulos[k]);
  const impl = mods.reduce((t, m) => t + (m.implementacion || 0), 0), mens = mods.reduce((t, m) => t + (m.mensual || 0), 0);
  const cotizar = mods.some((m) => m.implementacion === null);
  return h("div", { class: "card opp-card" },
    h("div", { class: "card-head" }, h("h3", {}, "Oportunidades de venta"),
      impl || mens ? h("span", { class: "opp-total" }, `Valor posible: ${money(impl)}${mens ? ` + ${money(mens)}/mes` : ""}${cotizar ? " + por cotizar" : ""}`) : null),
    items.length ? h("ul", { class: "opp-list" }, items.map((i) => { const m = cat.modulos[i.modulo]; return h("li", { class: `opp-item${i.modulo === "REGALO" ? " gift" : ""}` },
      h("div", { class: "opp-problem" }, h("span", { class: "opp-label" }, "Problema"), i.problema, h("span", { class: "faint opp-origin" }, ` · ${i.origen}`)),
      h("div", { class: "opp-sell" }, h("span", { class: "opp-label" }, "Le puedes vender"), h("strong", {}, m.nombre), h("span", { class: "opp-price" }, precioModulo(m)), h("div", { class: "muted" }, m.que_es)),
      h("div", { class: "opp-ask" }, h("span", { class: "opp-label" }, "Pregúntale"), `«${i.pregunta}»`)); }))
      : h("p", { class: "muted" }, "Sin problemas detectados todavía. Cuando el cliente te cuente uno, regístralo en sus notas."),
    h("p", { class: "faint opp-note" }, "Precios de lanzamiento, uso interno: no van en mensajes. Si «es caro», se quita alcance, no se baja el precio."));
}
// Campos del CRM en palabras (para «buscado y no publicado» / «aún no consultado»).
const CAMPO = { instagram_url: "Instagram", facebook_url: "Facebook", email_publico: "Correo", whatsapp_publico: "WhatsApp", telefono_publico: "Teléfono", sitio_web: "Sitio web",
  google_maps_url: "Google Maps", google_place_id: "Google Maps", decisor_nombre: "Nombre de quien decide", decisor_cargo: "Cargo de quien decide", num_resenas: "Número de reseñas",
  calificacion_google: "Calificación en Google", direccion: "Dirección", tomador_decision: "Quién decide", resenas: "Reseñas", anuncios: "Anuncios", horario: "Horario" };
const INT_TIPO = { respuesta_lead: "Respondió", mensaje_inicial: "Primer mensaje enviado", seguimiento: "Seguimiento enviado", llamada: "Llamada", opt_out: "Pidió la baja", aprobacion: "Mensaje aprobado",
  nota: "Nota", reunion: "Reunión", cambio_estado: "Cambio de etapa" };
const APROB = { aprobado: "Aprobado", pendiente: "Por aprobar", no_aplica: "Aún sin mensaje", cambios_solicitados: "Pediste cambios", rechazado: "Rechazado" };
const notConsulted = (L) => (String(L.notas || "").match(/no disponibles?[^.;|]*/gi) || []).map((x) => x.replace(/^no disponibles?:?\s*/i, "").trim()).filter(Boolean);
const senalChip = (x) => h("span", { class: "badge accent", title: x }, SENAL[x] || x);
const CONTACT_STATES = new Set(["contactado", "en_conversacion"]), DEAL_STATES = new Set(["interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion"]);
const daysSince = (iso) => { const t = Date.parse(iso || ""); return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 864e5)) : null; };
let LEAD_NAV = null;  // orden de la última lista de prospectos: anterior/siguiente en la ficha y regreso con los mismos filtros
function replaceHash(hash) { window.history?.replaceState?.(null, "", hash); LAST_ROUTE = hash; }

// Sitio web: solo el dominio, que se parte en los puntos (nunca a mitad de palabra); el enlace completo, en la ayuda.
function siteLink(url) {
  const host = url.replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#].*$/, "");
  const parts = host.split("."); const kids = parts.flatMap((x, i) => (i < parts.length - 1 ? [x, ".", h("wbr")] : [x]));
  return h("a", { href: url, target: "_blank", rel: "noopener noreferrer", title: url, onclick: (e) => e.stopPropagation() }, kids);
}
// Tabla ancha: sombra en la columna fija al desplazar y aviso de que hay más columnas a la derecha.
function watchScroll(wrap) {
  const box = wrap.parentNode; if (!box || !wrap.addEventListener) return;
  const upd = () => { const more = wrap.scrollWidth - wrap.clientWidth - wrap.scrollLeft > 4; box.classList.toggle("more-right", more); wrap.classList.toggle("scrolled", wrap.scrollLeft > 2); };
  wrap.addEventListener("scroll", upd, { passive: true }); ON_RESIZE = upd; window.requestAnimationFrame?.(upd); setTimeout(upd, 300);
}
let ON_RESIZE = null;  // una sola escucha de cambio de tamaño para la vista activa

views.prospectos = async (v, param, qp) => {
  if (param) return leadDetail(v, param);
  const { leads } = await api("/api/leads");
  const QUICK = [
    ["todos", "Todos", () => true],
    ["aprobar", "Por aprobar", (L) => L.estado_pipeline === "pendiente_aprobacion"],
    ["enviar", "Por enviar", (L) => L.estado_pipeline === "aprobado"],
    ["preparar", "Calificados sin mensaje", (L) => ["calificado", "mensaje_borrador"].includes(L.estado_pipeline) && ["A", "B"].includes(L.clasificacion)],
    ["contacto", "En contacto", (L) => CONTACT_STATES.has(L.estado_pipeline)],
    ["oportunidad", "Oportunidades", (L) => DEAL_STATES.has(L.estado_pipeline)],
    ["diag", "Con diagnóstico", (L) => !!L.diag_estado],
    ["sin_accion", "Sin próxima acción", (L) => NEEDS_DATE.has(L.estado_pipeline) && !L.proximo_seguimiento],
    ["cerrados", "Cerrados", (L) => FINALS.includes(L.estado_pipeline)],
  ];
  const g = (k, d = "") => qp?.get?.(k) || d;
  const f = { vista: g("vista", "todos"), q: g("q"), nicho: g("nicho"), clase: g("clase"), estado: g("estado"), ciudad: g("ciudad"), ids: g("ids"), titulo: g("titulo") };
  const idSet = () => new Set(f.ids.split(",").filter(Boolean)); const idNote = h("div");
  const [sk, sd] = g("orden", "puntaje_total:-1").split(":"); let sort = { k: sk, dir: +sd || -1 };
  const uniq = (k) => [...new Set(leads.map((L) => L[k]).filter(Boolean))].sort();
  const sync = () => { const p = new URLSearchParams(Object.entries({ ...f, orden: `${sort.k}:${sort.dir}` }).filter(([k, x]) => x && !(k === "vista" && x === "todos") && !(k === "orden" && x === "puntaje_total:-1")));
    const qs = p.toString(); replaceHash(`#/prospectos${qs ? `?${qs}` : ""}`); };
  const sel = (key, label, values, map = (x) => x) => h("select", { class: "input", "aria-label": label, onchange: (e) => { f[key] = e.target.value; draw(); } },
    h("option", { value: "" }, label), values.map((x) => h("option", { value: x, selected: f[key] === x }, map(x))));
  const body = h("tbody"); const chips = h("div", { class: "chips", role: "tablist", "aria-label": "Vistas rápidas" }); const countEl = h("span", { class: "faint result-count" });
  const cols = [["nombre_negocio", "Negocio"], ["clasificacion", "Clase"], ["puntaje_total", "Puntos", "num"], ["estado_pipeline", "Estado"],
    ["ciudad", "Ciudad"], ["whatsapp_publico", "Contacto", "hide-sm"], ["sitio_web", "Sitio web"],
    ["proxima_accion", "Próxima acción"]];  // el ID va en el texto de ayuda del nombre y sigue funcionando en la búsqueda
  const inds = {};
  const ths = cols.map(([k, l, c]) => h("th", { class: `sortable ${c || ""}`, scope: "col", tabindex: "0",
    onclick: () => { sort = { k, dir: sort.k === k ? -sort.dir : (k === "puntaje_total" ? -1 : 1) }; draw(); }, onkeydown: (e) => e.key === "Enter" && e.target.click() }, l, inds[k] = h("span", { class: "sort-ind", "aria-hidden": "true" })));
  const thead = h("thead", {}, h("tr", {}, ths));
  const search = h("input", { class: "input search", type: "search", value: f.q, placeholder: "Buscar por nombre, teléfono, correo o ID…", title: "Busca por nombre, ciudad, teléfono, WhatsApp, correo o ID", "aria-label": "Buscar en prospectos",
    oninput: (e) => { f.q = e.target.value; draw(); } });
  // Ciudad: se escribe para filtrar (más de 70 ciudades no caben en una lista).
  const cityInput = h("input", { class: "input city-input", type: "search", list: "dl-ciudades", value: f.ciudad, placeholder: "Ciudad…", title: "Escribe para filtrar por ciudad", "aria-label": "Filtrar por ciudad",
    oninput: (e) => { f.ciudad = e.target.value.trim(); draw(); } });
  const wrap = h("div", { class: "table-wrap" }, h("table", { class: "leads-table" }, thead, body));
  const moreHint = h("p", { class: "more-hint" }, "Hay más columnas a la derecha: desliza la tabla →");
  function draw() {
    const q = norm(f.q.trim()), qd = f.q.replace(/\D/g, "");
    const base = leads.filter((L) => (!q || norm([L.lead_id, L.nombre_negocio, L.ciudad, L.telefono_publico, L.whatsapp_publico, L.email_publico, L.sitio_web].join(" ")).includes(q)
        || (qd.length >= 4 && [L.telefono_publico, L.whatsapp_publico].join(" ").replace(/\D/g, "").includes(qd)))
      && (!f.nicho || L.nicho === f.nicho) && (!f.clase || L.clasificacion === f.clase) && (!f.estado || L.estado_pipeline === f.estado) && (!f.ciudad || norm(L.ciudad).includes(norm(f.ciudad)))
      && (!f.ids || idSet().has(L.lead_id)));
    idNote.replaceChildren(f.ids ? h("div", { class: "notice" }, h("strong", {}, `Mostrando: ${f.titulo || "selección"} `), `(${base.length}). `,
      h("button", { class: "btn sm ghost", onclick: () => { f.ids = ""; f.titulo = ""; draw(); } }, "Quitar este filtro")) : "");
    const test = (QUICK.find((x) => x[0] === f.vista) || QUICK[0])[2];
    const list = base.filter(test).sort((a, b) => { const x = a[sort.k], y = b[sort.k]; const n = sort.k === "puntaje_total"; return (n ? (+x - +y) : String(x || "").localeCompare(String(y || ""))) * sort.dir; });
    chips.replaceChildren(...QUICK.map(([k, label, fn]) => { const n = base.filter(fn).length; if (!n && k !== "todos" && k !== f.vista) return null;
      return h("button", { role: "tab", "aria-selected": String(f.vista === k), class: `chip ${f.vista === k ? "on" : ""}`, onclick: () => { f.vista = k; draw(); } }, label, h("span", { class: "chip-n" }, n)); }).filter(Boolean));
    cols.forEach(([k], i) => { const on = sort.k === k; ths[i].setAttribute("aria-sort", on ? (sort.dir > 0 ? "ascending" : "descending") : "none");
      inds[k].textContent = on ? (sort.dir > 0 ? " ↑" : " ↓") : ""; });
    countEl.textContent = list.length === leads.length ? `${leads.length} prospectos` : `${list.length} de ${leads.length}`;
    body.replaceChildren(...(list.length ? list.map((L) => h("tr", { onclick: () => (location.hash = `#/prospectos/${L.lead_id}`), tabindex: "0", onkeydown: (e) => e.key === "Enter" && (location.hash = `#/prospectos/${L.lead_id}`) },
      h("td", { class: "biz", title: L.nombre_negocio }, h("strong", {}, L.nombre_negocio), h("small", {}, NICHO[L.nicho] || L.nicho, " · ", h("span", { class: "mono faint" }, L.lead_id), L.diag_estado ? h("span", { class: `badge diag-${L.diag_estado}` }, DIAG_LABEL[L.diag_estado]) : null)),
      h("td", {}, badgeClass(L.clasificacion)), h("td", { class: "num" }, L.puntaje_total), h("td", { class: "nowrap" }, stateEl(L.estado_pipeline)),
      h("td", { class: "nowrap" }, L.ciudad),
      h("td", { class: "hide-sm contact", title: [L.whatsapp_publico && `WhatsApp ${L.whatsapp_publico}`, L.telefono_publico && `Teléfono ${L.telefono_publico}`, L.email_publico && `Correo ${L.email_publico}`].filter(Boolean).join(" · ") || null },
        L.whatsapp_publico ? h("span", {}, h("b", {}, "WA "), L.whatsapp_publico) : L.telefono_publico ? h("span", {}, h("b", {}, "Tel "), L.telefono_publico) : h("span", { class: "faint" }, L.email_publico || "—")),
      h("td", { class: "site" }, L.sitio_web ? siteLink(L.sitio_web) : h("span", { class: "faint" }, "sin sitio")),
      h("td", { class: "muted next" }, L.proximo_seguimiento ? `${plainAction(L.proxima_accion)} · ${relDate(L.proximo_seguimiento)}` : plainAction(L.proxima_accion) || h("span", { class: "faint" }, "—"))))
      : [h("tr", {}, h("td", { colspan: cols.length }, emptyState("Ningún prospecto coincide", "Prueba con otra búsqueda, otra vista o quita algún filtro.",
          h("button", { class: "btn", onclick: () => { Object.assign(f, { vista: "todos", q: "", nicho: "", clase: "", estado: "", ciudad: "", ids: "", titulo: "" }); replaceHash("#/prospectos"); route(); } }, "Quitar filtros"))))]));
    sync(); LEAD_NAV = { ids: list.map((L) => L.lead_id), back: LAST_ROUTE };
  }
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Prospectos"), h("p", {}, `${leads.length} registrados en el CRM.`)),
      h("div", { class: "row" },
        h("button", { class: "btn primary", onclick: () => newProspect() }, "Nuevo prospecto"),
        h("button", { class: "btn", onclick: () => importCsv() }, "Importar CSV"),
        h("details", { class: "menu" }, h("summary", { class: "btn" }, "Más"),
          h("div", { class: "menu-list" }, h("button", { class: "menu-item", onclick: () => downloadTemplate() }, "Descargar plantilla CSV"),
            h("a", { class: "menu-item", href: "/api/export/leads.csv", download: "leads.csv" }, "Exportar prospectos (CSV)"))))),
    idNote, chips,
    h("div", { class: "toolbar" }, search,
      sel("nicho", "Nicho", uniq("nicho"), (x) => NICHO[x] || x), sel("clase", "Clase", ["A", "B", "C", "descartado"]),
      sel("estado", "Estado", uniq("estado_pipeline"), (x) => STATE_LABEL[x] || x), cityInput, h("datalist", { id: "dl-ciudades" }, uniq("ciudad").map((x) => h("option", { value: x }))), countEl),
    legendBar(),
    h("div", { class: "card flat table-scroll" }, wrap), moreHint);
  draw(); watchScroll(wrap);
};

// Acción principal según el estado: lo más probable que toque hacer con este prospecto.
function primaryAction(L, reload) {
  const s = L.estado_pipeline;
  if (s === "pendiente_aprobacion") return h("a", { class: "btn primary", href: `#/mensajes/${L.lead_id}` }, "Revisar y aprobar mensaje");
  if (s === "aprobado") return h("button", { class: "btn primary", onclick: () => markSent(L, reload) }, icon("check"), "Marcar como enviado");
  if (CONTACT_STATES.has(s) || DEAL_STATES.has(s)) return h("button", { class: "btn primary", onclick: () => logInteraction(L, reload) }, "Registrar interacción");
  if (!FINALS.includes(s)) return h("button", { class: "btn primary", onclick: () => editNext(L, reload) }, "Definir próxima acción");
  return null;
}
async function leadDetail(v, id) {
  const d = await api(`/api/leads/${id}`); const L = d.lead;
  const reload = () => route();
  const audit = auditSection(d.dossier);
  const tabs = ["Resumen", "Auditoría", "Investigación", "Mensajes", "Historial"]; let tab = "Resumen";
  const pane = h("div");
  const tabBar = h("div", { class: "tabs", role: "tablist" }, tabs.map((t) => h("button", { role: "tab", "aria-selected": String(t === tab), class: t === tab ? "active" : "",
    onclick: (e) => { tab = t; [...tabBar.children].forEach((b) => { const on = b === e.currentTarget; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); }); drawTab(); } },
    t, t === "Mensajes" && d.borradores.length ? h("span", { class: "chip-n" }, d.borradores.length) : null)));
  const kv = (pairs) => h("dl", { class: "kv" }, pairs.filter(([, val]) => val !== undefined).map(([k, val]) => [h("dt", {}, k), h("dd", {}, val || h("span", { class: "faint" }, "no encontrado"))]));
  // Próxima acción: el texto sin fechas pegadas y, aparte y una sola vez cada una, la fecha programada y el último contacto real.
  const nextBox = () => {
    if (FINALS.includes(L.estado_pipeline)) return null;
    const venc = L.proximo_seguimiento && L.proximo_seguimiento < todayStr();
    const accion = plainAction(L.proxima_accion) || plainAction(d.proxima_accion);
    const last = (d.interacciones || []).filter((i) => ["mensaje_inicial", "seguimiento", "llamada", "respuesta_lead"].includes(i.tipo)).map((i) => i.fecha_hora).sort().pop();
    return h("div", { class: `next-box ${!accion && NEEDS_DATE.has(L.estado_pipeline) ? "missing" : venc ? "late" : ""}` },
      h("div", {}, h("div", { class: "next-label" }, "Próxima acción"),
        h("div", { class: "next-text" }, accion || "Sin definir"),
        h("div", { class: "next-dates" }, L.proximo_seguimiento ? h("span", { class: venc ? "bad-text" : "" }, `Programado: ${venc ? dueText(L.proximo_seguimiento) : relDate(L.proximo_seguimiento)}`) : h("span", { class: "faint" }, "Sin fecha programada"),
          h("span", { class: "faint" }, last ? ` · Último contacto real: ${relDate(last)}` : " · Sin contacto todavía"))),
      h("button", { class: "btn sm", onclick: () => editNext(L, reload) }, accion ? "Cambiar" : "Definir"));
  };
  function drawTab() {
    pane.replaceChildren();
    queueMicrotask(() => soften(pane));
    if (tab === "Resumen") pane.append(
      controlView(L, d, reload, nextBox),
      h("div", { class: "card summary-top" }, h("div", { class: "summary-contact" }, h("h3", {}, "Contacto"),
        h("div", { class: "contact-name" }, h("span", { class: "faint" }, "Nombre del contacto:"), " ", L.decisor_nombre ? h("strong", {}, L.decisor_nombre) : h("span", { class: "faint" }, "sin dato"), " ",
          h("button", { class: "btn sm ghost", onclick: () => editContactName(L, reload) }, L.decisor_nombre ? "Cambiar" : "Agregar")),
        contactChips(L) || h("span", { class: "faint" }, "Sin teléfono, WhatsApp ni correo publicado."),
        L.sitio_web ? h("a", { class: "site-link", href: L.sitio_web, target: "_blank", rel: "noopener noreferrer" }, L.sitio_web.replace(/^https?:\/\/(www\.)?/, "")) : null)),
      researchBox(L, d),
      oppCard(L, d.catalogo_oportunidades),
      h("div", { class: "grid cols-2", style: "margin-top:16px" },
        h("div", { class: "card" }, h("h3", {}, "Datos verificados"), kv([["Negocio", L.nombre_negocio], ["Nicho", NICHO[L.nicho] || L.nicho], ["Ciudad", `${L.ciudad}, ${L.estado_mx}`], ["Dirección", L.direccion],
          ["Sitio web", L.sitio_web ? h("a", { href: L.sitio_web, target: "_blank", rel: "noopener noreferrer" }, L.sitio_web) : ""], ["Teléfono", L.telefono_publico], ["WhatsApp", L.whatsapp_publico], ["Email", L.email_publico],
          ["Fuente", h("span", {}, `${L.fuente} · `, h("a", { href: L.fuente_url, target: "_blank", rel: "noopener noreferrer" }, "ver"), ` · ${L.fecha_fuente}`)], ["Notas", L.notas ? humanize(L.notas) : h("span", { class: "faint" }, "Sin notas")]])),
        h("div", { class: "card" }, h("h3", {}, "Calificación"), kv([["Puntaje", scoreLine(L)],
          ["Clase", badgeClass(L.clasificacion)], ["Motivo", humanize(L.motivo_clasificacion)], ["Señales", h("div", { class: "chip-wrap" }, (L.senales_oportunidad || "").split(";").filter(Boolean).map(senalChip))],
          ["Servicio propuesto", (L.servicio_recomendado || "").split(";").filter(Boolean).map((x) => SERVICIO[x] || x).join(", ")], ["Canal preferido", CANAL[L.canal_preferido] || L.canal_preferido],
          ["Aprobación", (APROB[L.aprobacion_estado] || L.aprobacion_estado) + (L.aprobado_por ? ` · ${L.aprobado_por}` : "")]]))),
      h("div", { class: "card", style: "margin-top:16px" }, h("h3", {}, "Seguimiento comercial"), kv([
        ["Demostración", L.fecha_demo || h("span", { class: "faint" }, "Sin registrar")],
        ["Propuesta", L.fecha_propuesta ? [L.fecha_propuesta, L.monto_implementacion ? ` · implementación $${L.monto_implementacion}` : "", L.monto_mensual ? ` · mensual $${L.monto_mensual}` : ""].join("") : h("span", { class: "faint" }, "Sin registrar")],
        ["Motivo de pérdida", L.motivo_perdida ? MOTIVO[L.motivo_perdida] || L.motivo_perdida : undefined]])));
    if (tab === "Auditoría") pane.append(audit
      ? h("div", { class: "card" }, h("div", { class: "card-head" }, h("h2", {}, "Auditoría comercial"), h("span", { class: "faint" }, "HECHO = evidencia directa · HIPÓTESIS = por confirmar · NO VERIFICABLE = sin información")),
          diagnosisNotice(L, d), auditView(audit))
      : h("div", { class: "card" }, emptyState("Sin auditoría todavía", "Este prospecto se investigó antes del sistema de auditorías. Se agrega en la siguiente revisión de su investigación.")));
    if (tab === "Investigación") pane.append(evidenceCard(d.evidencia, L), h("div", { class: "card", style: "margin-top:16px" }, h("h3", {}, "Dossier"), d.dossier ? md(d.dossier) : emptyState("Sin dossier", "Este prospecto no tiene dossier de investigación.")));
    if (tab === "Mensajes") pane.append(d.borradores.length ? h("div", { class: "stack" }, d.borradores.map((b) => draftCard(b, L, reload, true))) : h("div", { class: "card" }, emptyState("Sin borradores", "Solo los prospectos A y B llevan mensaje.")));
    if (tab === "Historial") pane.append(h("div", { class: "grid cols-2" },
      h("div", { class: "card" }, h("h3", {}, "Interacciones"), d.interacciones.length ? h("ul", { class: "timeline" }, d.interacciones.slice().reverse().map((i) => h("li", {}, h("div", {}, h("strong", {}, INT_TIPO[i.tipo] || i.tipo), ` · ${humanize(i.resumen)}`), h("div", { class: "when" }, `${relDate(i.fecha_hora)} · ${fmtDT(i.fecha_hora)} · ${CANAL[i.canal] || i.canal} · ${i.registrado_por}`)))) : emptyState("Sin interacciones", "Aquí aparecen envíos, respuestas, llamadas y notas.")),
      h("div", { class: "card" }, h("h3", {}, "Auditoría"), d.auditoria.length ? h("ul", { class: "timeline" }, d.auditoria.slice().reverse().map((e) => h("li", {}, h("div", {}, EVENTO[e.evento] || e.evento), h("div", { class: "when" }, `${relDate(e.ts)} · ${fmtDT(e.ts)} · ${e.actor}`)))) : emptyState("Sin eventos", "Cada cambio queda registrado aquí."))));
  }
  const nav = LEAD_NAV && LEAD_NAV.ids.includes(id) ? LEAD_NAV : null;
  const idx = nav ? nav.ids.indexOf(id) : -1;
  const goRel = (step) => { const n = nav?.ids[idx + step]; if (n) location.hash = `#/prospectos/${n}`; };
  // Un solo botón principal; todo lo demás en «Más acciones». Los cambios de etapa viven solo en la sección «Cambiar etapa».
  const primary = primaryAction(L, reload);
  const wbSend = d.borradores.find((b) => !(b.meta?.estado || "").startsWith("no_elegible"));
  const mi = (label, onclick, cls = "") => h("button", { class: `menu-item ${cls}`, onclick: (e) => { e.target.closest("details")?.removeAttribute("open"); onclick(); } }, label);
  const fuItem = fuLinkBtn(L, reload, "menu-item");
  const actions = d.bloqueado ? h("div", { class: "notice bad" }, "Dado de baja / no contactar. El sistema impide cualquier cambio o reactivación.")
    : h("div", { class: "row lead-actions" }, primary,
      pendingFor(d).some((x) => !x.bloqueado) ? h("button", { class: "btn", onclick: () => approveAllPending(L.lead_id, reload) }, icon("check"), "Aprobar todo lo pendiente") : null,
      h("details", { class: "menu" }, h("summary", { class: "btn" }, "Más acciones"),
        h("div", { class: "menu-list" },
          L.estado_pipeline === "pendiente_aprobacion" ? [mi("Aprobar para uso humano", () => approveLead(L, reload)), mi("Pedir cambios", () => requestChanges(L, reload))] : null,
          sendableDraft(L, wbSend) ? mi("Abrir en WhatsApp", () => openWhatsApp(L, wbSend)) : null,
          canSendDiagnosis(L, d) ? mi("Enviar diagnóstico", () => sendDiagnosis(L, d, reload)) : null,
          d.diagnostico ? h("a", { class: "menu-item", href: d.diagnostico.url, target: "_blank", rel: "noopener", title: "Abre el diagnóstico en otra pestaña; ahí está el botón «Descargar PDF»" }, "Diagnóstico (PDF)") : null,
          fuItem && fuItem.tagName !== "SPAN" ? fuItem : null,
          h("div", { class: "menu-sep" }),
          FINALS.includes(L.estado_pipeline) ? null : mi("Próxima acción", () => editNext(L, reload)),
          mi("Editar contacto", () => editContact(L, reload)),
          primary?.textContent === "Registrar interacción" ? null : mi("Registrar interacción", () => logInteraction(L, reload)),
          h("div", { class: "menu-sep" }),
          mi("Registrar baja", () => optOut(L, reload), "danger"))));
  v.append(h("div", { class: "detail-top" }, h("a", { href: nav?.back || "#/prospectos", class: "back-link" }, "← Prospectos"),
      nav ? h("div", { class: "rv-nav" }, h("span", { class: "faint" }, `${idx + 1} de ${nav.ids.length}`),
        h("button", { class: "btn ghost icon-btn", "aria-label": "Prospecto anterior (K)", title: "Anterior (K)", disabled: idx <= 0, onclick: () => goRel(-1) }, "‹"),
        h("button", { class: "btn ghost icon-btn", "aria-label": "Prospecto siguiente (J)", title: "Siguiente (J)", disabled: idx >= nav.ids.length - 1, onclick: () => goRel(1) }, "›")) : null),
    h("div", { class: "page-head lead-head" }, h("div", {}, h("h1", {}, L.nombre_negocio),
      h("p", { class: "row lead-meta" }, badgeClass(L.clasificacion), h("span", { class: "muted" }, `${L.puntaje_total} pts`), stateEl(L.estado_pipeline),
        h("span", { class: "muted" }, [L.ciudad, NICHO[L.nicho] || L.nicho].filter(Boolean).join(" · ")), h("span", { class: "mono faint" }, L.lead_id))), actions), tabBar, pane);
  VIEW_KEYDOWN = (e) => { if (e.key === "j" || e.key === "J") goRel(1); else if (e.key === "k" || e.key === "K") goRel(-1); };
  drawTab();
}
// En la ficha, el único botón azul sólido es el de arriba; los de cada sección quedan suaves (siguen siendo el paso sugerido de esa sección).
function soften(el) { (el.querySelectorAll?.(".btn") || []).forEach((b) => { if (b.classList.contains("primary")) { b.classList.remove("primary"); b.classList.add("soft"); } }); return el; }

// ---------------------------------------------------------------- control por prospecto: aprobar, enviar, registrar y seguir desde la ficha
const PEND_FU = ["borrador_listo", "pendiente_aprobacion"];  // seguimientos con texto listo que esperan aprobación humana
const draftLabel = (b) => (/-diagnostico\.md$/.test(b.archivo || "") ? "Mensaje del diagnóstico" : /-inicial\.md$/.test(b.archivo || "") ? "Mensaje inicial" : "Mensaje");
// Todo lo que este contacto tiene por aprobar: su(s) borrador(es) de primer contacto y los seguimientos con texto listo.
function pendingFor(d) {
  const L = d.lead; const out = [];
  if (L.estado_pipeline === "pendiente_aprobacion")
    for (const b of d.borradores || []) if (!(b.meta?.estado || "").startsWith("no_elegible"))
      out.push({ kind: "borrador", label: draftLabel(b), canal: b.meta?.canal || L.canal_preferido, bloqueado: (b.meta?.compliance || "").startsWith("bloq"), b });
  for (const f of d.seguimientos || []) if (PEND_FU.includes(f.estado))
    out.push({ kind: "fu", label: `Seguimiento ${f.numero_seguimiento}${FU_NAME[f.numero_seguimiento] ? ` (${FU_NAME[f.numero_seguimiento]})` : ""}`, canal: f.canal, f });
  return out;
}
const canalName = (c) => CANAL[c] || (c ? c.replace(/_/g, " ") : "canal sin definir");
// «Aprobar todo lo pendiente de este contacto»: muestra cuántos y de qué canal antes de aprobar. Aprobar no envía nada.
async function approveAllPending(id, after) {
  let d; try { d = await api(`/api/leads/${id}`); } catch (e) { return toast(humanize(e.message), "bad"); }
  delete LEAD_CACHE[id];
  const items = pendingFor(d); const ok = items.filter((x) => !x.bloqueado); const blocked = items.length - ok.length;
  if (!items.length) return toast(`${d.lead.nombre_negocio} no tiene mensajes pendientes por aprobar.`);
  if (!ok.length) return toast("Cumplimiento bloqueó lo pendiente de este contacto. Revisa sus observaciones o pide cambios.", "bad");
  if (!isWorker() && !who() && !(await askName())) return;
  const por = isWorker() ? SESSION.nombre : who();
  const r = await modal({ title: `Aprobar ${ok.length} mensaje${ok.length === 1 ? "" : "s"} de ${d.lead.nombre_negocio}`,
    text: `Se aprobará${ok.length === 1 ? "" : "n"}:\n${ok.map((x) => `• ${x.label} · ${canalName(x.canal)}`).join("\n")}`
      + (blocked ? `\n\n${blocked} más no se aprueba${blocked === 1 ? "" : "n"} porque cumplimiento lo${blocked === 1 ? "" : "s"} bloqueó.` : "")
      + `\n\nQuedan listos para que una persona los envíe desde su cuenta${isWorker() ? `, aprobados por ${por}` : ""}. Nada se envía solo.`,
    checks: ["Revisé cada uno de estos mensajes."], confirm: `Aprobar ${ok.length === 1 ? "" : `los ${ok.length}`}`.trim() });
  if (!r) return;
  let n = 0;
  const drafts = ok.filter((x) => x.kind === "borrador");
  if (drafts.length) { try { await api(`/api/leads/${id}/approve`, { aprobado_por: por }); n += drafts.length; } catch (e) { toast(humanize(e.message), "bad"); } }
  for (const x of ok.filter((y) => y.kind === "fu")) {
    try { await api(`/api/followups/${x.f.seguimiento_id}/status`, { estado: "aprobado", nota: `Aprobado por ${por}` }); n++; }
    catch (e) { toast(`${x.label}: ${humanize(e.message)}`, "bad"); }
  }
  if (n) toast(`${n} aprobado${n === 1 ? "" : "s"} de ${d.lead.nombre_negocio}. Nada fue enviado.`, "ok");
  after(n);
}
// Botón hacia el seguimiento del prospecto. Sin fecha: lo programa con sus datos ya cargados. Antes de enviar el primer mensaje
// no hay seguimiento que programar: se programa solo al marcarlo como enviado.
function fuLinkBtn(L, reload, cls = "btn") {
  if (FINALS.includes(L.estado_pipeline)) return null;
  if (L.proximo_seguimiento) return h("a", { class: cls, href: `#/seguimientos/${L.lead_id}` }, "Ir a seguimiento");
  if (NEEDS_DATE.has(L.estado_pipeline)) return h("button", { class: cls, onclick: () => scheduleFu(L, reload) }, "Programar seguimiento");
  return h("span", { class: "faint fu-hint" }, "El seguimiento se programa solo al marcar el mensaje como enviado.");
}
async function scheduleFu(L, reload) {
  const fu1 = L.estado_pipeline === "contactado";
  const r = await modal({ title: `Programar seguimiento: ${L.nombre_negocio}`, text: "Qué sigue y cuándo. Después te llevo a Seguimientos con su texto listo para copiar.",
    fields: [{ name: "proxima_accion", label: "Próxima acción", required: true, value: plainAction(L.proxima_accion) || (fu1 ? "Enviar seguimiento 1 (FU1) si no responde" : "") },
      { name: "fecha", label: "Fecha (día hábil; domingos y festivos se rechazan)", type: "date", required: true, value: addBizDays(todayStr(), fu1 ? 3 : 1) }], confirm: "Programar" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/next`, { proxima_accion: r.proxima_accion, proximo_seguimiento: r.fecha, nota: "Seguimiento programado desde la ficha" }); }
  catch (e) { return toast(humanize(e.message), "bad"); }
  delete LEAD_CACHE[L.lead_id]; toast(`Seguimiento programado para el ${prettyDate(r.fecha)}.`, "ok");
  location.hash = `#/seguimientos/${L.lead_id}`;
}
// Plantillas de seguimiento (templates/outreach/follow-up-messages.md): se piden una vez por sesión.
let FU_SECS = null;
const fuSecs = () => (FU_SECS ||= api("/api/followups").then((s) => fuSections(s.plantillas)).catch((e) => { FU_SECS = null; throw e; }));
const SENT_TIPOS = ["mensaje_inicial", "seguimiento", "llamada"];
const fuSentCount = (ints) => (ints || []).filter((i) => i.direccion === "saliente" && ["seguimiento", "llamada"].includes(i.tipo) && !String(i.resumen || "").startsWith("Diagnóstico enviado")).length;
// Vista de control (pestaña Resumen): estado → por aprobar → enviados → seguimiento → diagnóstico → cambio de etapa.
function controlView(L, d, reload, nextBox) {
  const ints = d.interacciones || [];
  const last = ints.filter((i) => [...SENT_TIPOS, "respuesta_lead"].includes(i.tipo)).map((i) => i.fecha_hora).sort().pop();
  const step = (n, title, ...kids) => h("section", { class: "card ctl-step" }, h("div", { class: "card-head" }, h("h3", {}, title)), ...kids);  // el número se pone al final, según las secciones que haya
  // 1. Estado actual
  const s1 = step(1, "Estado actual",
    h("dl", { class: "kv ctl-kv" }, [["Etapa", stateEl(L.estado_pipeline)], ["Clase", badgeClass(L.clasificacion)], ["Puntos", `${L.puntaje_total || 0} de 100`],
      ["Canal", canalName(L.canal_preferido)], ["Último contacto", last ? `${relDate(last)} (${prettyDate(last.slice(0, 10))})` : h("span", { class: "faint" }, "Sin contacto todavía")]]
      .map(([k, val]) => [h("dt", {}, k), h("dd", {}, val)])),
    nextBox() || h("p", { class: "faint" }, "Prospecto cerrado: ya no lleva próxima acción."));
  // 2. Por aprobar
  const pend = pendingFor(d); const okN = pend.filter((x) => !x.bloqueado).length;
  const wb = (d.borradores || []).find((b) => !(b.meta?.estado || "").startsWith("no_elegible"));
  const wbText = wb ? [wb.asunto && !/^No aplica/.test(wb.asunto) ? `Asunto: ${wb.asunto}` : "", wb.mensaje].filter(Boolean).join("\n\n") : "";
  const s2 = step(2, "Mensajes por aprobar",
    pend.length ? [h("ul", { class: "ctl-list" }, pend.map((x) => h("li", {}, h("strong", {}, x.label), h("span", { class: "badge info" }, canalName(x.canal)),
        x.bloqueado ? h("span", { class: "badge bad" }, "Bloqueado por cumplimiento") : null, x.b ? h("small", { class: "faint" }, preview(x.b.mensaje, 120)) : null))),
      h("div", { class: "row" }, okN ? h("button", { class: "btn primary", onclick: () => approveAllPending(L.lead_id, reload) }, icon("check"), "Aprobar todo lo pendiente de este contacto") : null,
        L.estado_pipeline === "pendiente_aprobacion" ? h("a", { class: "btn", href: `#/mensajes/${L.lead_id}` }, "Revisar uno por uno") : null)]
    : L.estado_pipeline === "aprobado" && wb ? [h("p", {}, "Aprobado y listo para enviar. Mándalo desde tu cuenta y luego márcalo como enviado: el CRM anota la fecha y programa el primer seguimiento solo."),
      h("div", { class: "row" }, sendableDraft(L, wb) ? h("button", { class: "btn", onclick: () => openWhatsApp(L, wb) }, "Abrir en WhatsApp") : null,
        h("button", { class: "btn", onclick: () => copyText(wbText, "Mensaje copiado. Recuerda: lo envía una persona desde su cuenta.") }, "Copiar mensaje"),
        h("button", { class: "btn primary", onclick: () => markSent(L, reload, wb.meta?.canal) }, icon("check"), "Ya lo envié"))]
    : h("p", { class: "faint" }, "Nada pendiente por aprobar."));
  // 3. Enviados
  const sent = ints.filter((i) => i.direccion === "saliente" && SENT_TIPOS.includes(i.tipo)).slice().reverse();
  const s3 = step(3, "Mensajes enviados",
    sent.length ? h("ul", { class: "timeline" }, sent.map((i) => h("li", {}, h("div", {}, h("strong", {}, INT_TIPO[i.tipo] || i.tipo), ` · ${canalName(i.canal)}`),
      h("div", { class: "when" }, `${prettyDate(i.fecha_hora.slice(0, 10))} a las ${fmtDT(i.fecha_hora).slice(11)} · ${relDate(i.fecha_hora)} · ${String(i.registrado_por || "").replace(/^[a-z]+:/, "")}`))))
    : h("p", { class: "faint" }, "Todavía no se le ha enviado nada."));
  // 4. Seguimiento programado (con su texto ya resuelto)
  const plan = fuPlan(L.canal_preferido); const fuStep = L.estado_pipeline === "contactado" ? plan[fuSentCount(ints)] : null;
  const textBox = h("div");
  if (fuStep && L.proximo_seguimiento) { textBox.append(h("div", { class: "faint" }, "Preparando el texto…"));
    fuSecs().then((secs) => textBox.replaceChildren(h("p", {}, h("strong", {}, `Texto del ${stepName(L.canal_preferido, fuStep)} (paso ${plan.indexOf(fuStep) + 1} de ${plan.length})`)), fuComposer(secs, L.canal_preferido, fuStep, d)))
      .catch((e) => textBox.replaceChildren(h("div", { class: "bad-text" }, `No se pudo preparar el texto: ${humanize(e.message)}`))); }
  const venc = L.proximo_seguimiento && L.proximo_seguimiento < todayStr();
  const s4 = step(4, "Seguimiento programado",
    L.proximo_seguimiento && !FINALS.includes(L.estado_pipeline)
      ? h("div", { class: `ctl-when ${venc ? "late" : ""}` }, h("strong", {}, `${prettyDate(L.proximo_seguimiento)[0].toUpperCase()}${prettyDate(L.proximo_seguimiento).slice(1)}`),
          h("span", { class: venc ? "bad-text" : "muted" }, ` · ${venc ? dueText(L.proximo_seguimiento) : relDate(L.proximo_seguimiento)}`), h("div", { class: "muted" }, plainAction(L.proxima_accion)))
      : h("p", { class: "faint" }, FINALS.includes(L.estado_pipeline) ? "Prospecto cerrado: sin seguimientos." : "Sin seguimiento programado."),
    textBox,
    h("div", { class: "row fu-gap" }, fuLinkBtn(L, reload), L.proximo_seguimiento && !FINALS.includes(L.estado_pipeline) ? h("button", { class: "btn ghost", onclick: () => editNext(L, reload) }, "Cambiar fecha") : null));
  // 5. Diagnóstico en PDF
  const dc = diagCard(L, d, reload);
  const s5 = dc ? (dc.classList.add("ctl-step"), dc) : null;
  // 6. Cambio de etapa (los mismos botones de siempre)
  const jumps = d.bloqueado ? [] : jumpsFor(L);
  const s6 = jumps.length || (d.transiciones || []).some((t) => t !== "aprobado") && !d.bloqueado ? step(6, "Cambiar etapa",
    h("div", { class: "row" }, jumps.map((k) => h("button", { class: "btn", onclick: async () => { const pp = await api("/api/pipeline"); jumpTo(L, k, pp.transiciones, reload); } }, JUMP[k][0])),
      transitionSelect(L, d.transiciones, reload))) : null;
  const secs = [s1, s2, s3, s4, s5, s6].filter(Boolean);
  secs.forEach((x, i) => x.querySelector("h3")?.prepend(h("span", { class: "ctl-n" }, i + 1)));
  return h("div", { class: "ctl" }, secs);
}

// Nombre de la persona con la que se habla (para el saludo de los seguimientos), siempre con de dónde se supo.
async function editContactName(L, reload) {
  const r = await modal({ title: "Nombre del contacto", text: `${L.nombre_negocio}: se usa en el saludo de los mensajes («Buenos días, Dra. …»).`,
    fields: [{ name: "nombre", label: "Nombre (como se presenta)", required: true, value: L.decisor_nombre || "", placeholder: "Ej. Dra. Mariana López" },
      { name: "fuente", label: "¿Dónde lo supiste?", required: true, value: L.decisor_fuente_url || "", placeholder: "Ej. Se presentó en su respuesta por WhatsApp, o la URL donde aparece" }], confirm: "Guardar" });
  if (!r) return;
  try { await api(`/api/leads/${L.lead_id}/next`, { decisor_nombre: r.nombre, decisor_fuente_url: r.fuente, nota: `Nombre del contacto: ${r.nombre} (fuente: ${r.fuente})` }); delete LEAD_CACHE[L.lead_id]; toast("Nombre guardado.", "ok"); reload(); }
  catch (e) { toast(humanize(e.message), "bad"); }
}
// Pasar a «Respondió» a quienes ya contestaron (respuesta registrada). Desde hoy el CRM lo hace solo al registrar la respuesta.
async function toReplied(items, reload) {
  const ok = await modal({ title: items.length === 1 ? `Pasar a Respondió: ${items[0].nombre_negocio}` : `Pasar ${items.length} prospectos a Respondió`,
    text: `${items.map((x) => x.nombre_negocio).join(", ")}. Quedan en «Respondió» con la próxima acción «Responder su mensaje» para el siguiente día hábil.`, confirm: "Pasar a Respondió" });
  if (!ok) return; let n = 0;
  for (const x of items) { try { await api(`/api/leads/${x.lead_id}/transition`, { to: "en_conversacion", proxima_accion: "Responder su mensaje", proximo_seguimiento: addBizDays(todayStr(), 1), nota: "Ya había contestado: pasa a Respondió" }); n++; }
    catch (e) { toast(`${x.nombre_negocio}: ${humanize(e.message)}`, "bad"); } }
  toast(`${n} pasado${n === 1 ? "" : "s"} a Respondió.`, "ok"); reload();
}
// Diagnóstico en PDF: estado (listo → enviado → contestó) y la acción que toca, grande y arriba en la ficha.
function diagState(L, d) {
  const ints = d.interacciones || [];
  const sent = ints.filter((i) => i.direccion === "saliente" && String(i.resumen || "").startsWith("Diagnóstico enviado")).map((i) => i.fecha_hora).sort().pop();
  if (sent) return { k: ints.some((i) => i.tipo === "respuesta_lead" && i.fecha_hora > sent) ? "contestado" : "enviado", sent };
  return { k: d.diagnostico ? "listo" : "falta" };
}
const DIAG_LABEL = { listo: "Diagnóstico listo", enviado: "Diagnóstico enviado", contestado: "Contestó al diagnóstico" };
function diagCard(L, d, reload) {
  const st = diagState(L, d);
  if (!d.diagnostico && st.k === "falta" && !CONTACT_STATES.has(L.estado_pipeline) && !DEAL_STATES.has(L.estado_pipeline)) return "";  // pane.append(null) escribiría «null»
  const steps = [["listo", "Listo para descargar"], ["enviado", "Enviado"], ["contestado", "Contestó"]];
  const pos = { falta: -1, listo: 0, enviado: 1, contestado: 2 }[st.k];
  const pdf = d.diagnostico ? h("a", { class: "btn primary btn-lg", href: d.diagnostico.url, target: "_blank", rel: "noopener" }, "Abrir y descargar PDF") : null;
  const reply = h("button", { class: "btn btn-lg", onclick: () => logInteraction(L, reload) }, "Registrar su respuesta");
  const what = {
    falta: ["Aún no hay diagnóstico para este negocio. Se prepara para todos los prospectos A y B.", []],
    listo: canSendDiagnosis(L, d) ? ["Contestó y está en conversación: mándale el PDF por el mismo canal con un mensaje corto.", [pdf, h("button", { class: "btn btn-lg", onclick: () => sendDiagnosis(L, d, reload) }, "Enviar y registrar")]]
      : ["Ya está listo. Se manda cuando el prospecto conteste y acepte recibirlo; cuando conteste, registra su respuesta.", [pdf, reply]],
    enviado: [`Se lo mandaste ${relDate(st.sent)}. Esperando su respuesta.`, [pdf, reply]],
    contestado: ["Contestó después de recibirlo. Siguiente paso: proponerle la llamada de 15 minutos.",
      [(d.transiciones || []).includes("interesado") ? h("button", { class: "btn primary btn-lg", onclick: () => moveLead(L, "interesado", reload) }, "Mover a Interesado") : null, pdf]],
  }[st.k];
  return h("div", { class: `card diag-card ${st.k}` },
    h("div", { class: "card-head" }, h("h3", {}, "Diagnóstico en PDF"), st.k !== "falta" ? h("span", { class: "badge info" }, DIAG_LABEL[st.k]) : null),
    h("ol", { class: "diag-steps" }, steps.map(([k, l], i) => h("li", { class: i < pos ? "done" : i === pos ? "now" : "" }, h("span", { class: "ds-dot" }, i < pos ? "✓" : i + 1), l))),
    h("p", { class: "diag-what" }, what[0]), h("div", { class: "row" }, what[1]));
}
// Resumen de la ficha: lo que encontró la investigación (2–3 hallazgos) y el mensaje que se le va a mandar.
function researchBox(L, d) {
  const evs = (d.evidencia?.evidencias || []).map((e) => ({ ...e, fecha: e.fecha_verificacion }))
    .sort((a, b) => (a.confianza === "alta" ? 0 : 1) - (b.confianza === "alta" ? 0 : 1)).slice(0, 3);
  const b = d.borradores.find((x) => !(x.meta?.estado || "").startsWith("no_elegible")) || d.borradores[0];
  const nc = notConsulted(L);
  const state = L.estado_pipeline === "pendiente_aprobacion" ? ["warn", "Por aprobar"] : L.estado_pipeline === "aprobado" ? ["ok", "Aprobado, listo para enviar"]
    : CONTACT_STATES.has(L.estado_pipeline) || DEAL_STATES.has(L.estado_pipeline) ? ["info", "Ya se envió"] : ["neutral", "Borrador"];
  return h("div", { class: "grid cols-2 research-box" },
    h("div", { class: "card" }, h("h3", {}, "Qué encontró la investigación"), findingsView(evs),
      (d.evidencia?.evidencias || []).length > 3 ? h("p", { class: "faint" }, `Hay ${d.evidencia.evidencias.length - 3} hallazgo(s) más en la pestaña Investigación.`) : null,
      nc.length ? h("p", { class: "faint" }, h("strong", {}, "Aún no consultado: "), nc.join("; ")) : null),
    h("div", { class: "card" }, h("div", { class: "card-head" }, h("h3", {}, "El mensaje para este negocio"), b ? h("span", { class: `badge ${state[0]}` }, state[1]) : null),
      b ? [h("div", { class: "message compact" }, preview(b.mensaje, 420)),
        h("div", { class: "row fu-gap" }, L.estado_pipeline === "pendiente_aprobacion" ? h("a", { class: "btn primary", href: `#/mensajes/${L.lead_id}` }, "Revisar y aprobar") : null,
          L.estado_pipeline === "aprobado" ? h("a", { class: "btn primary", href: `#/mensajes/${L.lead_id}` }, "Ir a enviarlo") : null,
          h("button", { class: "btn", onclick: () => copyText(b.mensaje, "Mensaje copiado.") }, "Copiar"))]
        : emptyState("Aún no hay mensaje", L.clasificacion === "C" ? "Los prospectos clase C no llevan mensaje." : "Su mensaje se prepara en la rutina diaria y aparece aquí para que lo apruebes.")));
}
// Diagnóstico visual (cloudflare/src/diagnostico.js): página para el cliente que se descarga en PDF y se envía a mano.
function diagnosisNotice(L, d) {
  if (d.diagnostico) return h("div", { class: "notice safe", style: "margin-bottom:12px" }, `Diagnóstico visual listo (versión ${d.diagnostico.version}, ${fmtDT(d.diagnostico.actualizado)}). `,
    h("a", { href: d.diagnostico.url, target: "_blank", rel: "noopener" }, "Ver diagnóstico y descargar PDF"));
  return h("div", { class: "notice", style: "margin-bottom:12px" }, "Sin diagnóstico visual todavía. Se prepara para todos los prospectos A y B.");
}
// Auditoría comercial: sección «## 10. Auditoría comercial» del dossier (hasta la siguiente sección numerada).
function auditSection(dossier) {
  const t = dossier || ""; const m = t.match(/^##\s*10\.?\s*Auditor[ií]a comercial[^\n]*\n/m);
  if (!m) return "";
  const rest = t.slice(m.index + m[0].length); const end = rest.search(/^##\s+\d+\.?\s/m);
  return (end >= 0 ? rest.slice(0, end) : rest).trim();
}
const TIPO = { "HECHO": "ok", "HIPÓTESIS": "warn", "HIPOTESIS": "warn", "NO VERIFICABLE": "neutral" };
function auditView(text) {
  const box = md(text); box.classList?.add("audit");
  box.querySelectorAll?.("td").forEach((td) => { const k = (td.textContent || "").trim().toUpperCase(); if (TIPO[k]) td.replaceChildren(h("span", { class: `badge ${TIPO[k]}` }, k)); });
  return box;
}
function confBadge(c) { const [tone, label] = CONF[c] || ["neutral", "Aún no verificado"]; return h("span", { class: `badge ${tone}` }, tone === "ok" ? `✓ ${label}` : label); }
function evidenceCard(ev, L) {
  if (!ev) return h("div", { class: "card empty" }, "Sin evidencia estructurada.");
  return h("div", { class: "card" }, h("h3", {}, "Problemas que encontró la investigación"),
    h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Problema", "Qué se vio", "Dónde", "Cuándo", "¿Verificado?"].map((x) => h("th", {}, x)))),
      h("tbody", {}, ev.evidencias.map((e) => h("tr", {}, h("td", {}, h("strong", {}, SENAL[e.senal] || "Hallazgo")), h("td", {}, e.observacion, e.metodo ? h("div", { class: "faint" }, `Cómo: ${e.metodo}`) : null),
        h("td", {}, e.url ? h("a", { href: e.url, target: "_blank", rel: "noopener noreferrer" }, sourceName(e.url)) : "—"), h("td", {}, relDate(e.fecha_verificacion)), h("td", {}, confBadge(e.confianza))))))),
    h("div", { class: "grid cols-2", style: "margin-top:14px" },
      h("div", {}, h("h3", {}, "Fuentes consultadas"), h("ul", {}, [ev.fuente_url, ...(ev.otras_fuentes || [])].filter(Boolean).map((u) => h("li", {}, h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, u))))),
      h("div", {}, h("h3", {}, "Buscado y no publicado"), (ev.campos_no_encontrados || []).length ? h("ul", {}, ev.campos_no_encontrados.map((c) => h("li", {}, CAMPO[c] || c))) : h("p", { class: "muted" }, "Nada: todo lo buscado apareció."),
        notConsulted(L).length ? [h("h3", { class: "fu-gap" }, "Aún no consultado"), h("ul", {}, notConsulted(L).map((c) => h("li", {}, c)))] : null,
        h("p", { class: "faint", style: "font-size:12px" }, "«Buscado y no publicado»: se revisó y el negocio no lo publica. «Aún no consultado»: esa fuente no se pudo revisar todavía."))));
}

// Pipeline: cinco fases del flujo activo; cada tarjeta muestra su estado exacto. Lo que está fuera del flujo, plegado abajo.
const PHASES = [["Preparación", ["calificado", "mensaje_borrador"]], ["Aprobación", ["pendiente_aprobacion", "aprobado"]], ["Contacto", ["contactado", "en_conversacion"]],
  ["Oportunidad", ["interesado", "reunion_agendada", "demo_realizada"]], ["Cierre", ["propuesta_enviada", "negociacion"]]];
const money = (n) => `$${Math.round(n).toLocaleString("es-MX")}`;
// Qué hacer cuando una fase está vacía.
const EMPTY_PHASE = {
  Preparación: ["Nada por preparar.", "Los prospectos nuevos A y B aparecen aquí hasta que su mensaje esté listo."],
  Aprobación: ["Nada por aprobar ni enviar.", "Cuando haya mensajes listos, los revisas en «Aprobar mensajes»."],
  Contacto: ["Nadie en contacto todavía.", "Cuando envíes un mensaje aprobado y lo marques como enviado, aparece aquí."],
  Oportunidad: ["Pasa tu primer prospecto a Oportunidad.", "Cuando alguien conteste con interés, usa «Más → Pasar a Oportunidad» en su tarjeta o arrástrala aquí."],
  Cierre: ["Sin propuestas todavía.", "Aquí llegan los prospectos a los que ya les enviaste propuesta. Usa «Pasar a Cierre» cuando la mandes."],
};
const emptyPhase = (name) => { const [t, x] = EMPTY_PHASE[name] || ["Vacío.", "Arrastra aquí un prospecto."]; return [h("strong", {}, t), x]; };
// Avance natural de cada estado (lo que se ofrece como botón principal). Solo transiciones válidas del esquema.
const FORWARD = { mensaje_borrador: ["pendiente_aprobacion"], pendiente_aprobacion: ["aprobado"], aprobado: ["contactado"], contactado: ["en_conversacion"],
  en_conversacion: ["interesado"], interesado: ["reunion_agendada"], reunion_agendada: ["demo_realizada"], demo_realizada: ["propuesta_enviada"], propuesta_enviada: ["ganado", "negociacion"], negociacion: ["ganado"], pausado: ["en_conversacion"] };
const FORWARD_LABEL = { mensaje_borrador: "Preparar mensaje", pendiente_aprobacion: "Mandar a aprobar", aprobado: "Revisar y aprobar", contactado: "Ya lo envié", en_conversacion: "Contestó",
  interesado: "Está interesado", reunion_agendada: "Agendó reunión", demo_realizada: "Demo hecha", propuesta_enviada: "Propuesta enviada", negociacion: "Negociando", ganado: "¡Ganado!" };
// Por qué no se puede soltar en una fase, en palabras.
function whyNot(L, phase) {
  const s = L.estado_pipeline;
  if (s === "pendiente_aprobacion" || s === "mensaje_borrador" || s === "calificado") return "Primero hay que aprobar su mensaje y enviarlo.";
  if (s === "aprobado") return "Primero envíale el mensaje y márcalo como enviado.";
  if (s === "contactado") return "Para pasar a Oportunidad primero tiene que contestar: muévelo a «Contacto» como En conversación.";
  if (phase === "Cierre") return "Para Cierre primero tiene que mostrar interés o tener una reunión.";
  return "Ese movimiento no está permitido desde su etapa actual.";
}
// Avance por botón a una fase (Oportunidad, Cierre, Ganado): recorre las etapas intermedias válidas del esquema, sin saltarse reglas.
const FLOW = ["calificado", "mensaje_borrador", "pendiente_aprobacion", "aprobado", "contactado", "en_conversacion", "interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion", "ganado"];
const JUMP = { oportunidad: ["Pasar a Oportunidad", ["interesado"]], cierre: ["Pasar a Cierre", ["propuesta_enviada"]], ganado: ["Marcar como ganado", ["ganado"]] };
function flowPath(from, targets, transitions) {
  const rank = (s) => (s === "pausado" ? FLOW.indexOf("contactado") : FLOW.indexOf(s));
  const prev = { [from]: null }; const queue = [from];
  while (queue.length) { const s = queue.shift(); if (targets.includes(s) && s !== from) { const path = []; for (let x = s; x !== from; x = prev[x]) path.unshift(x); return path; }
    for (const t2 of transitions[s] || []) if (!(t2 in prev) && FLOW.includes(t2) && rank(t2) > rank(s)) { prev[t2] = s; queue.push(t2); } }
  return null;
}
const jumpsFor = (L) => { const s = L.estado_pipeline;
  if (["contactado", "en_conversacion", "pausado"].includes(s)) return ["oportunidad", "cierre", "ganado"];
  if (["interesado", "reunion_agendada", "demo_realizada"].includes(s)) return ["cierre", "ganado"];
  if (["propuesta_enviada", "negociacion"].includes(s)) return ["ganado"];
  return []; };
async function jumpTo(L, key, transitions, reload) {
  const [label, targets] = JUMP[key]; const path = flowPath(L.estado_pipeline, targets, transitions);
  if (!path) return toast(["contactado", "en_conversacion", "pausado", "interesado", "reunion_agendada", "demo_realizada", "propuesta_enviada", "negociacion"].includes(L.estado_pipeline)
    ? "Desde su etapa actual no hay un camino válido a esa fase." : "Primero hay que enviarle el mensaje y que conteste.", "bad");
  const final = path[path.length - 1]; const needsProp = path.some((s) => ["propuesta_enviada", "negociacion"].includes(s));
  const fields = [];
  if (final !== "ganado") fields.push({ name: "proxima_accion", label: "Próxima acción concreta", required: true, placeholder: key === "oportunidad" ? "Ej. Agendar llamada de 15 minutos" : "Ej. Dar seguimiento a la propuesta" },
    { name: "fecha", label: "Fecha de la próxima acción (día hábil)", type: "date", required: true, value: addBizDays(todayStr(), 2) });
  if (needsProp) fields.push({ name: "fecha_propuesta", label: "Fecha en que se envió la propuesta", type: "date", required: true, value: L.fecha_propuesta || todayStr() },
    { name: "monto_implementacion", label: "Implementación (MXN, opcional)", ...MONEY, value: L.monto_implementacion || "" }, { name: "monto_mensual", label: "Mensualidad (MXN, opcional)", ...MONEY, value: L.monto_mensual || "" });
  if (final === "ganado") fields.push({ name: "nota", label: "Nota (opcional)", type: "textarea" });
  const r = await modal({ title: `${label}: ${L.nombre_negocio}`, text: `Se registrarán estos pasos: ${[L.estado_pipeline, ...path].map((s) => STATE_LABEL[s]).join(" → ")}.`
    + (key === "oportunidad" ? " Úsalo cuando el prospecto ya contestó con interés." : ""), fields, confirm: label });
  if (!r) return;
  const fecha = r.fecha || addBizDays(todayStr(), 2), accion = r.proxima_accion || "Cerrar la venta";
  const extra = Object.fromEntries(["fecha_propuesta", "monto_implementacion", "monto_mensual"].filter((k) => r[k]).map((k) => [k, r[k]]));
  for (const to of path) {
    try { await api(`/api/leads/${L.lead_id}/transition`, { to, proxima_accion: accion, proximo_seguimiento: fecha, nota: r.nota || `${label} (por botón)`, ...(["propuesta_enviada", "negociacion", "ganado"].includes(to) ? extra : {}) }); }
    catch (e) { toast(`Se quedó en «${STATE_LABEL[L.estado_pipeline]}»: ${humanize(e.message)}`, "bad"); return reload(); }
    L = { ...L, estado_pipeline: to };
  }
  toast(`${L.nombre_negocio} ahora está en «${STATE_LABEL[final]}».`, "ok"); reload();
}
async function moveTo(L, to, reload) {
  if (to === "aprobado") { location.hash = `#/mensajes/${L.lead_id}`; return; }
  if (to === "contactado") return markSent(L, reload);
  return moveLead(L, to, reload);
}
views.pipeline = async (v) => {
  const p = await api("/api/pipeline"); FINALS = p.finales;
  const reload = () => route();
  const inFlow = new Set(PHASES.flatMap(([, s]) => s));
  const F = { q: "", clase: "", canal: "", orden: "puntos" }; const MAX = 25; const expanded = new Set();
  const valueOf = (L) => (+L.monto_implementacion || 0) ? `${money(+L.monto_implementacion)}${+L.monto_mensual ? ` + ${money(+L.monto_mensual)}/mes` : ""}` : "";
  const card = (L) => {
    const venc = L.proximo_seguimiento && L.proximo_seguimiento < todayStr();
    const trans = p.transiciones[L.estado_pipeline] || [];
    const fwd = (FORWARD[L.estado_pipeline] || []).filter((t) => trans.includes(t) || t === "aprobado");
    const accion = plainAction(L.accion_texto).replace(/\s*\(FU\d\)/g, "");
    const el = h("article", { class: `kcard ${venc ? "late" : ""}`, draggable: L.opt_out === "true" ? null : "true",
      ondragstart: (e) => { e.dataTransfer.setData("text/plain", L.lead_id); el.classList.add("dragging"); }, ondragend: () => el.classList.remove("dragging") },
      h("a", { class: "t", href: `#/prospectos/${L.lead_id}` }, L.nombre_negocio),
      h("div", { class: "meta" }, badgeClass(L.clasificacion), h("span", {}, `${L.puntaje_total} pts`), L.canal_preferido ? h("span", {}, CANAL[L.canal_preferido] || L.canal_preferido) : null, valueOf(L) ? h("span", { class: "k-val" }, valueOf(L)) : null),
      h("div", { class: "k-state" }, stateEl(L.estado_pipeline)),
      L.proximo_seguimiento ? h("div", { class: "k-next" }, h("span", { class: venc ? "bad-text" : "" }, `Programado: ${venc ? dueText(L.proximo_seguimiento) : relDate(L.proximo_seguimiento)}`), accion ? h("span", { class: "faint" }, ` · ${accion}`) : null) : null,
      h("div", { class: "faint k-last" }, L.ultimo_contacto ? `Último contacto real: ${relDate(L.ultimo_contacto)}` : "Sin contacto todavía"),
      L.estado_pipeline === "calificado" ? h("div", { class: "faint k-last" }, L.clasificacion === "C" ? "Clase C: no lleva mensaje." : "Su mensaje todavía no está listo.") : null,
      L.opt_out === "true" ? null : h("div", { class: "k-acts" }, fwd.map((t, i) => h("button", { class: `btn sm ${i === 0 ? "primary" : ""}`, onclick: () => moveTo(L, t, reload) }, `${FORWARD_LABEL[t] || STATE_LABEL[t]} →`)),
        trans.filter((t) => !fwd.includes(t) && t !== "aprobado").length || jumpsFor(L).length ? h("details", { class: "menu k-more" }, h("summary", { class: "btn sm ghost" }, "Más"),
          h("div", { class: "menu-list" }, jumpsFor(L).map((k) => h("button", { class: "menu-item", onclick: () => jumpTo(L, k, p.transiciones, reload) }, JUMP[k][0])),
            jumpsFor(L).length ? h("div", { class: "menu-sep" }) : null,
            trans.filter((t) => !fwd.includes(t) && t !== "aprobado").map((t) => h("button", { class: `menu-item ${["perdido", "descartado"].includes(t) ? "danger" : ""}`, onclick: () => moveTo(L, t, reload) }, STATE_LABEL[t])))) : null));
    return el;
  };
  const filtered = () => p.leads.filter((L) => (!F.q || norm(L.nombre_negocio).includes(norm(F.q))) && (!F.clase || L.clasificacion === F.clase) && (!F.canal || L.canal_preferido === F.canal))
    .sort(F.orden === "fecha" ? (a, b) => (a.proximo_seguimiento || "9999").localeCompare(b.proximo_seguimiento || "9999")
      : F.orden === "contacto" ? (a, b) => (b.ultimo_contacto || "").localeCompare(a.ultimo_contacto || "") : (a, b) => +b.puntaje_total - +a.puntaje_total);
  const board = h("div", { class: "kanban phases" }); const outEl = h("div");
  function drop(e, name, states) {
    e.preventDefault(); e.currentTarget.classList.remove("drop-on");
    const L = p.leads.find((x) => x.lead_id === e.dataTransfer.getData("text/plain")); if (!L || states.includes(L.estado_pipeline)) return;
    const opts = (p.transiciones[L.estado_pipeline] || []).filter((t) => states.includes(t));
    if (L.estado_pipeline === "pendiente_aprobacion" && states.includes("aprobado")) return moveTo(L, "aprobado", reload);
    if (!opts.length) { const key = { Oportunidad: "oportunidad", Cierre: "cierre" }[name];
      if (key && jumpsFor(L).includes(key)) return jumpTo(L, key, p.transiciones, reload);
      return toast(whyNot(L, name), "bad"); }
    if (opts.length === 1) return moveTo(L, opts[0], reload);
    modal({ title: `Mover a ${name}`, text: `${L.nombre_negocio}: ¿a qué etapa?`, fields: [{ name: "to", label: "Etapa", type: "select", options: opts.map((t) => ({ value: t, label: STATE_LABEL[t] })) }], confirm: "Mover" })
      .then((r) => r && moveTo(L, r.to, reload));
  }
  function draw() {
    const list = filtered(); const active = list.filter((L) => inFlow.has(L.estado_pipeline)); const out = list.filter((L) => !inFlow.has(L.estado_pipeline));
    // Fases en cero: columna angosta con el siguiente paso, en vez de una columna alta y vacía.
    const counts = PHASES.map(([, states]) => active.filter((L) => states.includes(L.estado_pipeline)).length);
    if (board.style) board.style.gridTemplateColumns = counts.map((n) => (n ? "minmax(220px, 1fr)" : "minmax(170px, .55fr)")).join(" ");
    board.replaceChildren(...PHASES.map(([name, states], pi) => { const items = active.filter((L) => states.includes(L.estado_pipeline));
      const monto = items.reduce((n, L) => n + (+L.monto_implementacion || 0), 0); const show = expanded.has(name) ? items : items.slice(0, MAX);
      return h("section", { class: `col${counts[pi] ? "" : " col-zero"}`, "aria-label": name, ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add("drop-on"); }, ondragleave: (e) => e.currentTarget.classList.remove("drop-on"), ondrop: (e) => drop(e, name, states) },
        h("div", { class: "col-head" }, h("span", {}, name), h("span", { class: "n" }, items.length)),
        h("div", { class: "col-sub" }, states.map((s) => STATE_LABEL[s]).join(" · "), monto ? h("span", {}, ` · ${money(monto)}`) : null),
        h("div", { class: "col-body" }, items.length ? show.map(card) : h("div", { class: "col-next" }, emptyPhase(name)),
          items.length > show.length ? h("button", { class: "btn sm ghost", onclick: () => { expanded.add(name); draw(); } }, `Ver ${items.length - show.length} más`) : null)); }));
    outEl.replaceChildren(out.length ? h("details", { class: "card out-flow" }, h("summary", {}, `Fuera del flujo activo (${out.length})`, h("span", { class: "faint" }, " · en pausa, ganados, perdidos, descartados y bajas")),
      h("div", { class: "out-grid" }, p.estados.filter((s) => !inFlow.has(s)).map((s) => { const items = out.filter((L) => L.estado_pipeline === s); if (!items.length) return null;
        return h("div", {}, h("h3", {}, `${STATE_LABEL[s]} (${items.length})`), h("div", { class: "col-body" }, items.slice(0, MAX).map(card), items.length > MAX ? h("div", { class: "faint" }, `y ${items.length - MAX} más (búscalos en Prospectos)`) : null)); }).filter(Boolean))) : "");
  }
  const propuesto = p.leads.filter((L) => DEAL_STATES.has(L.estado_pipeline) || L.estado_pipeline === "ganado").reduce((n, L) => n + (+L.monto_implementacion || 0), 0);
  const ganados = p.leads.filter((L) => L.estado_pipeline === "ganado").length;
  const stat = (label, val) => h("div", { class: "pstat" }, h("strong", {}, val), h("span", {}, label));
  const sel = (key, label, opts) => h("select", { class: "input sm", "aria-label": label, onchange: (e) => { F[key] = e.target.value; draw(); } }, opts.map(([v2, l]) => h("option", { value: v2, selected: F[key] === v2 }, l)));
  draw();
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Pipeline"), h("p", {}, "Avanza cada prospecto con su botón o arrastra la tarjeta a otra fase. Si un movimiento no se puede, el CRM te dice por qué.")),
      h("a", { class: "btn", href: "#/prospectos" }, "Ver como lista")),
    h("div", { class: "pstats" }, stat("en flujo activo", p.leads.filter((L) => inFlow.has(L.estado_pipeline)).length), stat("en oportunidad o cierre", p.leads.filter((L) => DEAL_STATES.has(L.estado_pipeline)).length),
      stat("ganados (en implementación)", ganados), stat(propuesto ? "valor de propuestas" : "valor de propuestas (aún no hay)", propuesto ? money(propuesto) : "$0")),
    h("div", { class: "rv-filters" }, h("input", { class: "input sm", type: "search", placeholder: "Buscar negocio…", "aria-label": "Buscar negocio", oninput: (e) => { F.q = e.target.value; draw(); } }),
      sel("clase", "Clase", [["", "Todas las clases"], ["A", "Clase A"], ["B", "Clase B"], ["C", "Clase C"]]),
      sel("canal", "Canal", [["", "Todos los canales"], ["whatsapp", "WhatsApp"], ["facebook_messenger", "Messenger"], ["email", "Correo"], ["telefono", "Llamada"], ["instagram_dm", "Instagram DM"]]),
      sel("orden", "Ordenar", [["puntos", "Más puntos primero"], ["fecha", "Próxima acción más cercana"], ["contacto", "Contacto más reciente"]])),
    legendBar(), board, outEl);
};

// Errores de validación del candidato → qué falta y cómo arreglarlo, en palabras.
const FIELD = { nombre_negocio: "Nombre del negocio", nicho: "Nicho", ciudad: "Ciudad", estado_mx: "Estado", fuente: "Fuente", fuente_url: "Enlace de la fuente", fecha_fuente: "Fecha de la fuente",
  notas: "Notas", evidencias: "Evidencias", calificacion: "Calificación", telefono_e164: "Teléfono", email: "Correo", dominio: "Sitio web", nombre_ciudad: "Nombre y ciudad" };
const fieldName = (k) => FIELD[k] || CAMPO[k] || k.replace(/_/g, " ");
const senalList = (s) => String(s || "").split(/[,;\s]+/).filter(Boolean).map((x) => SENAL[x] || x).join(", ");
function explainError(e) {
  let m;
  if ((m = e.match(/^candidato\.calificacion: obligatorio/))) return ["Todavía no está calificado.", "califícalo"];
  if ((m = e.match(/^candidato\.(\w+)(?:\[\d+\])?(?:\.\w+)*: campo no permitido/))) return [`Trae un dato que el CRM no acepta («${fieldName(m[1])}»).`, "corrígelo y vuelve a subirlo"];
  if ((m = e.match(/^candidato\.(\w+)(?:\[\d+\])?(?:\.(\w+))?: obligatorio/))) return [`Falta «${fieldName(m[2] || m[1])}».`, "complétalo y vuelve a subirlo"];
  if ((m = e.match(/^candidato\.(\w+).*(fuera de catálogo|no cumple|inválido|demasiado)/))) return [`El dato «${fieldName(m[1])}» no tiene un valor válido.`, "corrígelo y vuelve a subirlo"];
  if ((m = e.match(/señales sin evidencia: (.*)/))) return [`Marcó problemas sin prueba: ${senalList(m[1])}.`, "documenta la evidencia o quita esas señales"];
  if ((m = e.match(/confianza baja (.*?);/))) return [`Estos problemas solo se vieron en el buscador: ${senalList(m[1])}.`, "confírmalos en el navegador o quítalos"];
  if (/sin ningún canal de contacto/.test(e)) return ["No tiene teléfono, WhatsApp ni correo verificado; sin eso no puede ser A o B.", "busca un contacto publicado por el negocio"];
  if (/whatsapp > 8 exige/.test(e)) return ["Le dio puntos por WhatsApp, pero no hay un WhatsApp verificado.", "verifica el WhatsApp o ajusta los puntos"];
  if (/contacto > 0 exige/.test(e)) return ["Le dio puntos de contacto sin ningún contacto verificado.", "verifica un contacto o ajusta los puntos"];
  if (/≠|problema > 0 exige/.test(e)) return ["La calificación no cuadra con la rúbrica (puntos o clase mal sumados).", "recalifícalo"];
  return [humanize(e.replace(/^candidato\./, "")), "revísalo"];
}
const DUPKEY = { telefono_e164: "el mismo teléfono", whatsapp: "el mismo WhatsApp", email: "el mismo correo", dominio: "el mismo sitio web", google_maps_url: "la misma ficha de Google Maps", instagram: "el mismo Instagram", facebook: "el mismo Facebook" };
function candidateCard(c, names, reload) {
  const reject = async (motivo0) => { const m = await modal({ title: "Descartar candidato", text: `${c.nombre_negocio}: se quita de la revisión (se conserva en el historial).`, fields: [{ name: "motivo", label: "Motivo", required: true, type: "textarea", value: motivo0 || "" }], confirm: "Descartar" });
    if (!m) return; try { await api("/api/review/reject", { archivo: c.archivo, motivo: m.motivo }); toast("Candidato descartado.", "ok"); reload(); } catch (e) { toast(e.message, "bad"); } };
  const register = async (sucursal) => { const ok = await modal({ title: sucursal ? `Registrar como sucursal de ${names[sucursal] || sucursal}` : "Registrar en el CRM", text: `${c.nombre_negocio}: el CRM lo valida otra vez antes de registrarlo.`, confirm: "Registrar" });
    if (!ok) return; try { const res = await api("/api/review/register", { archivo: c.archivo, ...(sucursal ? { sucursal_de: sucursal } : {}) }); toast(`Registrado como ${res.resultado.registrado}.`, "ok"); reload(); } catch (e) { toast(humanize(e.message), "bad"); } };
  const errs = c.errores.map(explainError);
  const fixes = [...new Set(errs.map(([, f]) => f))];
  const prompt = `Corrige el candidato ${c.archivo} (${c.nombre_negocio}): ${fixes.join("; ")}. Errores del CRM: ${c.errores.join(" | ")}`;
  const possible = (c.posibles_duplicados || []).filter(([, same]) => !same);
  const blocks = [];
  if (c.suprimido.length) blocks.push(h("div", { class: "notice bad" }, "Pidió no recibir mensajes (está en la lista de exclusión): no se puede registrar."));
  // Duplicados: de cuál es copia, qué trae de nuevo y qué hacer (fusionar, descartar o, si es otra sucursal, registrar).
  const news = (id) => c.nuevos?.[id] || { campos: [], evidencias: [] };
  const hasNews = (id) => news(id).campos.length + news(id).evidencias.length > 0;
  const diffView = (id) => { const n = news(id);
    return hasNews(id) ? h("div", { class: "dup-diff" }, h("div", { class: "faint" }, "Trae de nuevo:"), h("ul", {}, n.campos.map(([f, v2]) => h("li", {}, h("strong", {}, `${fieldName(f)}: `), v2)),
        n.evidencias.map((e) => h("li", {}, h("strong", {}, `${SENAL[e.senal] || "Hallazgo"}: `), e.observacion))))
      : h("div", { class: "faint dup-diff" }, "No trae datos nuevos: todo lo que tiene ya está en el prospecto."); };
  const merge = async (id) => { const n = news(id);
    if (!isWorker()) return copyText(`Fusiona el candidato ${c.archivo} con el prospecto ${id}.`, "Instrucción copiada: pégala en Claude Code.");
    const ok = await modal({ title: `Fusionar con ${names[id] || id}`, text: `Se agregan al prospecto existente solo los datos que le faltan (${n.campos.length} dato${n.campos.length === 1 ? "" : "s"} y ${n.evidencias.length} hallazgo${n.evidencias.length === 1 ? "" : "s"}). Nada de lo que ya tiene se sobrescribe. El candidato sale de la revisión.`, confirm: "Fusionar" });
    if (!ok) return; try { const r2 = await api("/api/review/merge", { archivo: c.archivo, lead_id: id }); toast(`Fusionado con ${names[id] || id}: ${r2.resultado.campos.length} dato(s) y ${r2.resultado.evidencias_nuevas} hallazgo(s) nuevos.`, "ok"); reload(); } catch (e) { toast(humanize(e.message), "bad"); } };
  // Duplicado: un solo aviso por tarjeta y la misma acción principal que en bloque («Resolver»: fusiona si trae algo nuevo; si no, descarta).
  const resolve = (id) => (hasNews(id) ? merge(id) : reject(`Duplicado de ${id}`));
  const dupRow = (id, why) => h("div", { class: "dup-row" }, h("div", {}, h("strong", {}, "Ya existe en el CRM: "), "es copia de ", h("a", { href: `#/prospectos/${id}` }, names[id] || id), why), diffView(id),
    h("div", { class: "row" }, h("button", { class: "btn sm primary", onclick: () => resolve(id), title: hasNews(id) ? "Agrega lo nuevo al prospecto y quita este candidato" : "Quita este candidato; el prospecto no cambia" },
        hasNews(id) ? "Resolver: fusionar lo nuevo" : "Resolver: descartar"),
      hasNews(id) ? h("button", { class: "btn sm ghost", onclick: () => reject(`Duplicado de ${id}`) }, "Descartar sin fusionar") : null));
  if (c.duplicados.length) blocks.push(h("div", { class: "notice bad dup" },
    c.duplicados.map(([id, keys]) => dupRow(id, ` (tiene ${[...new Set(keys.map(([k]) => DUPKEY[k] || fieldName(k)))].join(" y ")}).`))));
  else if (possible.length) blocks.push(h("div", { class: "notice warn dup" }, h("strong", {}, "Se llama igual que otro prospecto de la misma ciudad, con otra dirección."),
    possible.map(([id]) => h("div", { class: "dup-row" }, h("div", {}, "Parecido a ", h("a", { href: `#/prospectos/${id}` }, names[id] || id)), diffView(id),
      h("div", { class: "row" }, !errs.length ? h("button", { class: "btn sm primary", onclick: () => register(id) }, "Es otra sucursal: registrar") : null,
        h("button", { class: "btn sm", onclick: () => merge(id) }, "Es el mismo: fusionar"), h("button", { class: "btn sm ghost", onclick: () => reject(`Mismo negocio que ${id}`) }, "Descartar"))))));
  if (!c.calificado) blocks.push(h("div", { class: "notice warn" }, h("strong", {}, "Falta investigarlo: "), "aún no tiene evidencia ni calificación.",
    h("div", { class: "row" }, h("button", { class: "btn sm", onclick: () => copyText(`Investiga y califica el candidato ${c.archivo} (${c.nombre_negocio}, ${c.ciudad || ""}).`, "Instrucción copiada: pégala en Claude Code.") }, "Copiar instrucción para Claude"))));
  else if (errs.length && !c.duplicados.length) blocks.push(h("div", { class: "notice warn" }, h("strong", {}, "Qué falta para registrarlo"),
    h("ul", { class: "fix-list" }, errs.map(([what, fix]) => h("li", {}, what, h("span", { class: "faint" }, ` → ${fix}.`)))),
    h("div", { class: "row" }, h("button", { class: "btn sm", onclick: () => copyText(prompt, "Instrucción copiada: pégala en Claude Code.") }, "Copiar instrucción para Claude"))));
  const canRegister = c.listo_para_registrar && !possible.length;
  const verified = (c.evidencias || []).filter((e) => e.confianza === "alta").length;
  return h("div", { class: "card cand" },
    h("div", { class: "row cand-head" }, h("div", {}, h("strong", {}, c.nombre_negocio || c.archivo), " ", c.clasificacion ? badgeClass(c.clasificacion) : h("span", { class: "badge warn" }, "por investigar"),
        c.puntaje ? h("span", { class: "muted" }, ` ${c.puntaje} pts`) : null, c.ciudad ? h("span", { class: "muted" }, ` · ${c.ciudad}`) : null,
        c.duplicados.length ? null : h("div", { class: "faint" }, canRegister ? "Listo para registrar." : c.suprimido.length ? "No se puede registrar." : "Necesita un ajuste antes de registrarse.")),
      h("div", { class: "row" }, canRegister ? h("button", { class: "btn primary", onclick: () => register() }, "Registrar") : null,
        c.duplicados.length ? null : h("button", { class: "btn ghost", onclick: () => reject() }, "Descartar"))),
    blocks,
    (c.evidencias || []).length ? h("details", {}, h("summary", {}, `Qué encontró (${c.evidencias.length} hallazgo${c.evidencias.length === 1 ? "" : "s"}, ${verified} visto${verified === 1 ? "" : "s"} en navegador)`),
      findingsView(c.evidencias.map((e) => ({ ...e, fecha: e.fecha_verificacion })))) : null);
}

views.investigacion = async (v) => {
  const r = await api("/api/research"); const reload = () => route();
  const names = Object.fromEntries(r.leads.map((L) => [L.lead_id, L.nombre_negocio]));
  const review = r.revision.slice().sort((a, b) => (b.listo_para_registrar - a.listo_para_registrar) || (+b.puntaje || 0) - (+a.puntaje || 0));
  const ready = review.filter((c) => c.listo_para_registrar && !(c.posibles_duplicados || []).some(([, s]) => !s));
  const dups = review.filter((c) => c.duplicados.length);
  let filtro = ready.length ? "listos" : "todos";  // la primera impresión: lo que sí se puede registrar, no los bloqueos
  const seg = h("div", { class: "seg" }); const list = h("div", { class: "stack" });
  const groups = { todos: ["Todos", review], listos: ["Listos para registrar", ready], ajuste: ["Necesitan ajuste", review.filter((c) => !c.listo_para_registrar && !c.duplicados.length)], dup: ["Duplicados", dups] };
  const draw = () => { seg.replaceChildren(...Object.entries(groups).map(([k, [l, items]]) => h("button", { class: filtro === k ? "active" : "", onclick: () => { filtro = k; draw(); } }, `${l} (${items.length})`)));
    const items = groups[filtro][1];
    const withNews = dups.filter((c) => c.duplicados.some(([id]) => (c.nuevos?.[id]?.campos.length || 0) + (c.nuevos?.[id]?.evidencias.length || 0)));
    const bulkRun = async (title, text, jobs) => { const ok = await modal({ title, text, confirm: title }); if (!ok) return; let n = 0;
      for (const [c, fn] of jobs) { try { await fn(c); n++; } catch (e) { toast(`${c.nombre_negocio}: ${humanize(e.message)}`, "bad"); } }
      toast(`${n} de ${jobs.length} resueltos.`, "ok"); reload(); };
    const doMerge = (c) => api("/api/review/merge", { archivo: c.archivo, lead_id: c.duplicados.find(([id]) => (c.nuevos?.[id]?.campos.length || 0) + (c.nuevos?.[id]?.evidencias.length || 0))[0] });
    const doReject = (c) => api("/api/review/reject", { archivo: c.archivo, motivo: `Duplicado: ya registrado como ${c.duplicados.map(([id]) => id).join(", ")}` });
    const bulk = filtro === "dup" && dups.length ? h("div", { class: "notice warn bulk-note" }, h("p", {}, `${dups.length === 1 ? "Este candidato ya está registrado" : `Estos ${dups.length} candidatos ya están registrados`} en el CRM con el mismo teléfono, correo o sitio.`),
      h("p", {}, withNews.length ? `${withNews.length === 1 ? "Uno trae" : `${withNews.length} traen`} datos nuevos que conviene fusionar; ${dups.length - withNews.length === 1 ? "el otro no trae nada nuevo" : `los otros ${dups.length - withNews.length} no traen nada nuevo`}.` : "Ninguno trae datos nuevos: se pueden descartar."),
      h("div", { class: "row" },
        isWorker() && withNews.length ? h("button", { class: "btn sm primary", onclick: () => bulkRun(`Resolver los ${dups.length}`, `Se fusionan ${withNews.length} (solo se agregan los datos que le faltan al prospecto, nada se sobrescribe) y se descartan los otros ${dups.length - withNews.length}.`,
          dups.map((c) => [c, withNews.includes(c) ? doMerge : doReject])) }, `Resolver los ${dups.length} duplicados`) : null,
        h("button", { class: `btn sm ${isWorker() && withNews.length ? "ghost" : "primary"}`, onclick: () => bulkRun(`Descartar ${dups.length} duplicados`, `Se quitan ${dups.length} candidatos de la revisión con el motivo «ya registrado como …». Los prospectos registrados no cambian.`, dups.map((c) => [c, doReject])) },
          isWorker() && withNews.length ? "Descartar todos sin fusionar" : dups.length === 1 ? "Resolver: descartar el duplicado" : `Resolver: descartar los ${dups.length}`))) : null;
    list.replaceChildren(...[bulk, ...(items.length ? items.map((c) => candidateCard(c, names, reload)) : [emptyState("Nada en este grupo", filtro === "listos" ? "Ningún candidato está listo todavía: revisa «Necesitan ajuste» o «Todos»." : "Prueba con otro grupo.")])].filter(Boolean)); };
  draw();
  // Evidencia por prospecto: corta, con buscador; solo prospectos con hallazgos.
  const withEv = r.leads.filter((L) => L.evidencias.length);
  const evList = h("div", { class: "stack" }); let q = ""; let shown = 15;
  const drawEv = () => { const items = withEv.filter((L) => !q || norm(L.nombre_negocio).includes(norm(q)));
    evList.replaceChildren(...items.slice(0, shown).map((L) => { const ok = L.evidencias.filter((e) => e.confianza === "alta"), pend = L.evidencias.filter((e) => e.confianza !== "alta");
      return h("details", { class: "card ev-item" }, h("summary", {}, h("strong", {}, L.nombre_negocio), " ", badgeClass(L.clasificacion), h("span", { class: "muted" }, ` ${L.puntaje} pts · `),
          h("span", { class: "ok-text" }, `${ok.length} verificado${ok.length === 1 ? "" : "s"}`), pend.length ? h("span", { class: "warn-text" }, ` · ${pend.length} por confirmar`) : null),
        ok.length ? [h("h4", {}, "Verificado en navegador"), findingsView(ok.map((e) => ({ ...e, fecha: e.fecha_verificacion })))] : null,
        pend.length ? [h("h4", {}, "Falta confirmar"), findingsView(pend.map((e) => ({ ...e, fecha: e.fecha_verificacion })))] : null,
        L.no_disponibles.length ? h("p", { class: "faint" }, h("strong", {}, "Aún no consultado: "), L.no_disponibles.map((x) => x.replace(/^no disponibles?:?\s*/i, "")).join("; ")) : null,
        h("a", { href: `#/prospectos/${L.lead_id}` }, "Abrir ficha")); }),
      items.length > shown ? h("button", { class: "btn", onclick: () => { shown += 30; drawEv(); } }, `Ver más (${items.length - shown} restantes)`) : "");
  };
  drawEv();
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Investigación"), h("p", {}, "Revisa los candidatos que investigó Claude y decide cuáles entran al CRM."))),
    h("div", { class: "card" }, h("div", { class: "card-head" }, h("h2", {}, `Área de revisión (${review.length})`), review.length ? seg : null),
      review.length ? list : emptyState("No hay candidatos en revisión", "Cuando termine una investigación, los candidatos nuevos aparecen aquí para que decidas cuáles entran al CRM.")),
    h("div", { class: "card fu-gap" }, h("div", { class: "card-head" }, h("h2", {}, `Evidencia por prospecto (${withEv.length})`),
        h("input", { class: "input sm", type: "search", placeholder: "Buscar negocio…", "aria-label": "Buscar en evidencia", oninput: (e) => { q = e.target.value; shown = 15; drawEv(); } })),
      h("p", { class: "faint" }, "Ábrelo para ver lo verificado y lo que falta confirmar."), evList));
};

function draftCard(b, L, reload, compact = false) {
  const copyText = [b.asunto && !/^No aplica/.test(b.asunto) ? `Asunto: ${b.asunto}` : "", b.mensaje].filter(Boolean).join("\n\n");
  const isRef = (b.meta.estado || "").startsWith("no_elegible");
  const comp = (b.meta.compliance || "").replace("_", " ");
  return h("div", { class: "card" },
    h("div", { class: "row", style: "justify-content:space-between" },
      h("div", {}, compact ? null : h("a", { href: `#/prospectos/${b.lead_id}` }, h("strong", {}, L?.nombre_negocio || b.lead_id)), " ",
        h("span", { class: "badge info" }, CANAL[b.meta.canal] || b.meta.canal || "—"), " ",
        isRef ? h("span", { class: "badge neutral" }, "Solo referencia (clase C)") : h("span", { class: `badge ${L?.aprobacion_estado === "aprobado" ? "ok" : "warn"}` }, L?.aprobacion_estado === "aprobado" ? "Aprobado" : L?.aprobacion_estado === "pendiente" ? "Por aprobar" : (L?.aprobacion_estado || "—")), " ",
        h("span", { class: `badge ${comp.startsWith("aprobado") ? "ok" : comp.startsWith("bloq") ? "bad" : "warn"}` }, comp.startsWith("aprobado") ? "Cumplimiento OK" : comp.startsWith("bloq") ? "Bloqueado por cumplimiento" : `Cumplimiento: ${comp || "—"}`)),
      h("div", { class: "row" }, h("button", { class: "btn", onclick: async () => { try { await navigator.clipboard.writeText(copyText); toast("Mensaje copiado. Recuerda: lo envía una persona.", "ok"); } catch { toast("No se pudo copiar automáticamente; selecciona el texto.", "bad"); } } }, "Copiar"),
        !isRef && L?.estado_pipeline === "pendiente_aprobacion" ? [h("button", { class: "btn primary", onclick: () => approveLead(L, reload) }, "Aprobar para uso humano"), h("button", { class: "btn", onclick: () => requestChanges(L, reload) }, "Pedir cambios")] : null)),
    b.aviso ? h("div", { style: "margin-top:12px" }, md(b.aviso)) : null,
    b.asunto ? h("div", { class: "muted", style: "margin-top:12px" }, h("strong", {}, "Asunto: "), b.asunto) : null,
    h("div", { class: "message", style: "margin-top:10px" }, b.mensaje || "(sin mensaje)"),
    h("details", { style: "margin-top:12px" }, h("summary", {}, "Justificación y trazabilidad"), md(b.trazabilidad), b.notas ? [h("h3", { style: "margin-top:12px" }, "Notas para quien aprueba"), md(b.notas)] : null),
    b.cumplimiento ? h("details", { style: "margin-top:8px" }, h("summary", {}, "Observaciones de cumplimiento"), md(b.cumplimiento)) : null,
    b.historial ? h("details", { style: "margin-top:8px" }, h("summary", {}, "Historial del borrador"), md(b.historial)) : null);
}

// ---------------------------------------------------------------- Aprobar mensajes: modo revisión (lista + detalle)
const draftGroup = (b) => b.lead?.estado_pipeline === "pendiente_aprobacion" && !(b.meta.estado || "").startsWith("no_elegible") ? "pendientes"
  : b.lead?.estado_pipeline === "aprobado" ? "enviar" : "otros";
function contactChips(L) {
  if (!L) return null;
  const items = [["WhatsApp", L.whatsapp_publico], ["Teléfono", L.telefono_publico !== L.whatsapp_publico ? L.telefono_publico : ""], ["Correo", L.email_publico]].filter(([, x]) => x);
  if (!items.length) return null;
  return h("div", { class: "contact-chips" }, items.map(([k, x]) => h("button", { class: "chip-copy", type: "button", title: `Copiar ${k.toLowerCase()}`, onclick: () => copyText(x, `${k} copiado.`) },
    h("span", {}, k), h("strong", {}, x))));
}
// Cambia códigos de señales (WEB_NONE…) por su frase dentro de textos libres del borrador.
const humanize = (s) => (s || "").replace(/\b[A-Z]{2,4}_[A-Z_]+\b/g, (k) => (SENAL[k] ? `«${SENAL[k]}»` : k));
// Dónde se vio un hallazgo, en palabras: «Google Maps», «su Facebook», «su sitio (dominio.com)».
function sourceName(url) {
  let host = ""; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return "fuente sin enlace"; }
  if (/google\.[a-z.]+$/.test(host) && /maps/.test(url)) return "Google Maps";
  const known = { "facebook.com": "su Facebook", "instagram.com": "su Instagram", "doctoralia.com.mx": "Doctoralia", "wa.me": "su enlace de WhatsApp", "api.whatsapp.com": "su enlace de WhatsApp" };
  return known[host] || (Object.keys(known).find((k) => host.endsWith(k)) ? known[Object.keys(known).find((k) => host.endsWith(k))] : `su sitio (${host})`);
}
const CONF = { alta: ["ok", "Visto en navegador"], media: ["warn", "Leído automáticamente: confírmalo"], baja: ["warn", "Solo en buscador: confírmalo"] };
function findingsView(evs) {
  if (!evs?.length) return h("div", { class: "empty" }, "La investigación no registró hallazgos para este prospecto.");
  return h("ul", { class: "findings" }, evs.map((e) => { const [tone, label] = CONF[e.confianza] || ["neutral", "Aún no verificado"];
    return h("li", {}, h("div", { class: "f-top" }, h("strong", {}, SENAL[e.senal] || "Hallazgo"), h("span", { class: `badge ${tone}` }, tone === "ok" ? `✓ ${label}` : label)),
      h("div", {}, e.observacion), h("small", { class: "faint" }, e.url ? h("a", { href: e.url, target: "_blank", rel: "noopener noreferrer" }, `Visto en ${sourceName(e.url)}`) : "Sin enlace", e.fecha ? ` · ${relDate(e.fecha)}` : "")); }));
}
// Lo que el CRM ya comprobó por su cuenta (palomita) y lo que solo una persona puede confirmar.
function crmChecks(b, L) {
  const c = []; const comp = b.meta.compliance || ""; const canal = b.meta.canal || L.canal_preferido;
  c.push(L.opt_out === "true" ? ["bad", "Pidió no recibir mensajes: no se le puede escribir."] : ["ok", "No ha pedido la baja ni está en la lista de exclusión."]);
  c.push(comp.startsWith("aprobado") ? ["ok", "La revisión de cumplimiento lo aprobó."] : comp.startsWith("bloq") ? ["bad", "La revisión de cumplimiento lo bloqueó: las observaciones están en su ficha."] : ["warn", "La revisión de cumplimiento dejó observaciones: están en su ficha."]);
  if (canal === "whatsapp") c.push(L.whatsapp_publico ? ["ok", `El negocio publica este WhatsApp: ${L.whatsapp_publico}.`] : ["bad", "No hay un WhatsApp publicado por el negocio."]);
  else if (canal === "email") c.push(L.email_publico ? ["ok", `El negocio publica este correo: ${L.email_publico}.`] : ["bad", "No hay un correo publicado por el negocio."]);
  else if (canal === "telefono") c.push(L.telefono_publico ? ["ok", `El negocio publica este teléfono: ${L.telefono_publico}.`] : ["bad", "No hay un teléfono publicado por el negocio."]);
  else c.push(["warn", `Se manda por ${CANAL[canal] || canal}: confirma que la cuenta es del negocio.`]);
  const ev = b.evidencias || []; const pend = ev.filter((e) => e.confianza !== "alta");
  c.push(!ev.length ? ["warn", "No hay hallazgos registrados: revisa el mensaje con cuidado."] : !pend.length ? ["ok", "Todos los hallazgos ya se vieron en navegador."]
    : ["warn", `${pend.length} de ${ev.length} hallazgo${ev.length === 1 ? "" : "s"} se leyó automáticamente: ábrelo y confírmalo antes de enviar.`]);
  const manual = (b.verificacion || "").split("\n").map((l) => l.replace(/^\s*(\d+\.|[-*])\s*/, "").trim()).filter((l) => l && !/supresi|baja ni|^Envío manual/i.test(l));
  return { c, manual };
}
function checksView(b, L) {
  const { c, manual } = crmChecks(b, L);
  return h("div", { class: "checks" },
    h("div", { class: "checks-col" }, h("strong", {}, "Lo que el CRM ya revisó"), h("ul", {}, c.map(([tone, t]) => h("li", { class: `chk ${tone}` }, h("span", { class: "chk-i" }, tone === "ok" ? "✓" : tone === "bad" ? "✕" : "!"), t)))),
    manual.length ? h("div", { class: "checks-col" }, h("strong", {}, "Confírmalo tú antes de enviar"), h("ul", {}, manual.map((t) => h("li", { class: "chk todo" }, h("span", { class: "chk-i" }, "○"), md(humanize(t)))))) : null);
}

// ---------------------------------------------------------------- Envío rápido: una persona manda desde su cuenta; el CRM solo abre el chat con el texto y registra
// Cola única (la misma en Hoy y en Aprobar): primero lo aprobado (solo falta mandarlo), luego lo por aprobar; dentro, más puntos primero.
const queueRank = (b) => (draftGroup(b) === "enviar" ? 0 : draftGroup(b) === "pendientes" ? 1 : 2);
const queueCmp = (a, b) => queueRank(a) - queueRank(b) || Number(b.lead?.puntaje_total || 0) - Number(a.lead?.puntaje_total || 0) || String(a.lead_id).localeCompare(String(b.lead_id));
const sendQueue = (drafts) => drafts.filter((b) => queueRank(b) < 2).sort(queueCmp);
const draftText = (b) => [b.asunto && !/^No aplica/.test(b.asunto) ? `Asunto: ${b.asunto}` : "", b.mensaje].filter(Boolean).join("\n\n");
const openUrl = (url) => { const a = h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }); document.body.append(a); a.click(); a.remove(); };
// «Abrir en WhatsApp»: copia el texto (respaldo) y abre el chat del número que publica el negocio con el texto escrito. Tú presionas Enviar.
async function copyAndOpenWa(phone, text) {
  const url = waLink(phone, text);
  if (!url) return toast("Este prospecto no tiene un WhatsApp publicado completo.", "bad");
  try { await navigator.clipboard.writeText(text); } catch {}
  openUrl(url); toast("WhatsApp abierto con el mensaje escrito (también quedó copiado). Envíalo y luego presiona «Ya lo envié».", "ok");
}
// Botón con su atajo a la vista: «Copiar  P».
const kbtn = (label, key, onclick, cls = "") => h("button", { class: `btn ${cls}`, onclick, title: key ? `Atajo: ${key}` : null }, label, key ? h("kbd", {}, key) : null);
// Fecha hábil: si el servidor la rechaza por festivo o domingo, se recorre al siguiente día hábil (máximo 3 veces).
async function onBizDay(fecha, fn) {
  let f = fecha;
  for (let k = 0; ; k++) {
    try { await fn(f); return f; }
    catch (e) { if (k < 3 && /cae en/.test(e.message)) { f = addBizDays(f, 1); continue; } throw e; }
  }
}
// «Ya lo envié» de un mensaje inicial en un clic: registra el envío con fecha y hora y programa solo el Recordatorio (FU1) a 3 días hábiles.
async function quickSent(L, canal, after) {
  if (!isWorker() && !who() && !(await askName())) return;
  const persona = isWorker() ? SESSION.nombre : who();
  const c = CANALES.includes(canal) ? canal : CANALES.includes(L.canal_preferido) ? L.canal_preferido : "whatsapp";
  try { await api(`/api/leads/${L.lead_id}/interaction`, { direccion: "saliente", tipo: "mensaje_inicial", canal: c, resumen: `Mensaje inicial aprobado enviado por ${persona}.` }); }
  catch (e) { return toast(humanize(e.message), "bad"); }
  try {
    const f = await onBizDay(addBizDays(todayStr(), 3), (fecha) => api(`/api/leads/${L.lead_id}/transition`, { to: "contactado", proxima_accion: "Enviar seguimiento 1 (FU1) si no responde", proximo_seguimiento: fecha, nota: "Envío registrado desde Aprobar mensajes" }));
    delete LEAD_CACHE[L.lead_id]; toast(`Envío registrado: ${L.nombre_negocio}. Recordatorio programado ${relDate(f)}.`, "ok");
  } catch (e) { toast(`El envío quedó registrado, pero no se pudo programar el recordatorio: ${humanize(e.message)}. Prográmalo desde su ficha.`, "bad"); }
  after();
}
// «Ya lo envié» de un seguimiento en un clic: registra el envío y programa el siguiente paso de la cadencia (o la fecha para cerrarlo).
async function quickFuSent(a, step, plan, after) {
  if (!isWorker() && !who() && !(await askName())) return;
  const persona = isWorker() ? SESSION.nombre : who();
  const next = plan[plan.indexOf(step) + 1]; const gap = next ? FU_DAY[next] - FU_DAY[step] : 2;
  const accion = next ? `Enviar seguimiento ${next} (${FU_NAME[next]}) si no responde` : "Cerrar como perdido (sin respuesta) si no contesta";
  const canal = CANALES.includes(a.canal) ? a.canal : "whatsapp";
  try { await api(`/api/leads/${a.lead_id}/interaction`, { direccion: "saliente", tipo: a.canal === "telefono" ? "llamada" : "seguimiento", canal, resumen: `${stepName(a.canal, step)} (FU${step}) enviado por ${persona}.` }); }
  catch (e) { return toast(humanize(e.message), "bad"); }
  try {
    const f = await onBizDay(addBizDays(todayStr(), gap), (fecha) => api(`/api/leads/${a.lead_id}/next`, { proxima_accion: accion, proximo_seguimiento: fecha, nota: `FU${step} registrado desde Seguimientos` }));
    delete LEAD_CACHE[a.lead_id]; toast(next ? `Listo: ${a.negocio}. ${FU_NAME[next]} programada ${relDate(f)}.` : `Listo: ${a.negocio}. Si no contesta, lo cierras ${relDate(f)}.`, "ok");
  } catch (e) { toast(`El envío quedó registrado, pero no se pudo guardar la siguiente fecha: ${humanize(e.message)}. Ajústala desde la ficha.`, "bad"); }
  after();
}
// Nombre de la persona: a la vista, y si falta, marcado (no escondido) para no frenar el envío.
const contactNameEl = (L) => (L?.decisor_nombre ? h("span", { class: "contact-who" }, h("span", { class: "faint" }, "Contacto:"), " ", h("strong", {}, L.decisor_nombre))
  : h("span", { class: "badge warn", title: "El mensaje saluda al «equipo de…». Si sabes el nombre, agrégalo en su ficha." }, "sin nombre de contacto"));

views.mensajes = async (v, param) => {
  const [dr, td, sm] = await Promise.all([api("/api/drafts"), api("/api/today").catch(() => null), api("/api/summary").catch(() => null)]);
  let all = dr.borradores; let aprobadosHoy = td?.racha?.aprobados_hoy || 0; let enviadosHoy = sm?.objetivo?.hoy ?? td?.racha?.enviados_hoy ?? 0; const meta = sm?.objetivo?.meta;
  const count = (g) => all.filter((b) => draftGroup(b) === g).length;
  // Una sola cola: aprobar → abrir → «Ya lo envié» → siguiente, sin cambiar de pestaña. «Por aprobar» y «Listos» quedan como filtros.
  let tab = "cola";
  let sel = param ? all.find((b) => b.lead_id === param)?.archivo : null;
  const pinned = sel && queueRank(all.find((b) => b.archivo === sel)) === 2 ? sel : null;  // enlace directo a un mensaje que ya salió de la cola
  const F = { canal: "todos", clase: "todas", min: 0 }; const marked = new Set();
  const tabs = h("div", { class: "seg", role: "tablist", "aria-label": "Qué mostrar" });
  const filters = h("div", { class: "rv-filters" });
  const stats = h("div", { class: "rv-stats" });
  const listEl = h("ul", { class: "rv-list", role: "listbox", "aria-label": "Cola de mensajes" });
  const batch = h("div", { class: "rv-batch" });
  const detail = h("section", { class: "rv-detail", "aria-live": "polite" });
  const canalKey = (b) => { const c = b.meta.canal || b.lead?.canal_preferido; return ["whatsapp", "facebook_messenger", "email"].includes(c) ? c : "otro"; };
  const inTab = (b) => (tab === "cola" ? queueRank(b) < 2 : draftGroup(b) === tab) || b.archivo === pinned;
  const shown = () => all.filter((b) => inTab(b) && (F.canal === "todos" || canalKey(b) === F.canal)
      && (F.clase === "todas" || b.lead?.clasificacion === F.clase) && Number(b.lead?.puntaje_total || 0) >= F.min).sort(queueCmp);
  async function refresh(keepIndex) {
    const idx = shown().findIndex((b) => b.archivo === sel);
    all = (await api("/api/drafts")).borradores; refreshCounts();
    const list = shown(); if (!list.find((b) => b.archivo === sel)) sel = list[Math.min(Math.max(keepIndex ?? idx, 0), list.length - 1)]?.archivo || null;
    draw();
  }
  function select(archivo, focusDetail) {
    sel = archivo; draw();
    const b = all.find((x) => x.archivo === archivo);
    if (b) window.history?.replaceState?.(null, "", `#/mensajes/${b.lead_id}`), (LAST_ROUTE = `#/mensajes/${b.lead_id}`);
    if (focusDetail && window.matchMedia?.("(max-width: 1100px)").matches) detail.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }
  function move(step) { const list = shown(); const i = list.findIndex((b) => b.archivo === sel); const n = list[Math.min(list.length - 1, Math.max(0, i + step))]; if (n) select(n.archivo); }
  // Aprobar en un clic: queda a nombre de la persona de la sesión y el mismo prospecto pasa a «listo para enviar» en esta pantalla. No envía nada.
  async function approveNow(L, after) {
    if (!isWorker() && !who() && !(await askName())) return;
    try { await api(`/api/leads/${L.lead_id}/approve`, { aprobado_por: isWorker() ? SESSION.nombre : who() }); aprobadosHoy++; marked.delete(L.lead_id); toast(`Aprobado: ${L.nombre_negocio}. Ahora mándalo desde tu cuenta.`, "ok"); after(); }
    catch (e) { toast(e.message, "bad"); }
  }
  async function approveMarked() {
    const items = all.filter((b) => marked.has(b.lead_id) && draftGroup(b) === "pendientes" && !(b.meta.compliance || "").startsWith("bloq"));
    if (!items.length) return toast("No hay mensajes marcados que se puedan aprobar.", "bad");
    if (!isWorker() && !who() && !(await askName())) return;
    const ok = await modal({ title: `Aprobar ${items.length} mensaje${items.length === 1 ? "" : "s"}`, text: `${items.map((b) => b.lead.nombre_negocio).join(", ")}. Quedan listos para que una persona los envíe uno por uno desde su cuenta. No se envía nada.`,
      checks: ["Ya revisé cada uno de estos mensajes."], confirm: "Aprobar los marcados" });
    if (!ok) return; let n = 0;
    for (const b of items) { try { await api(`/api/leads/${b.lead_id}/approve`, { aprobado_por: isWorker() ? SESSION.nombre : who() }); n++; aprobadosHoy++; marked.delete(b.lead_id); } catch (e) { toast(`${b.lead.nombre_negocio}: ${e.message}`, "bad"); } }
    toast(`${n} aprobado${n === 1 ? "" : "s"}. Nada fue enviado.`, "ok"); refresh();
  }
  // Acciones del prospecto seleccionado (botones y atajos usan las mismas).
  let ACT = {};
  const chip = (label, on, onclick) => h("button", { class: `chip${on ? " active" : ""}`, onclick }, label);
  function draw() {
    const list = shown();
    if (!list.find((b) => b.archivo === sel)) sel = list[0]?.archivo || null;
    stats.replaceChildren(h("span", {}, h("strong", {}, count("enviar")), " listos para enviar"), h("span", {}, h("strong", {}, count("pendientes")), " por aprobar"),
      h("span", { class: "rv-today" }, h("strong", {}, enviadosHoy), meta ? ` de ${meta} enviados hoy (meta del día)` : " enviados hoy"));
    tabs.replaceChildren(...[["cola", "Cola de envío", count("enviar") + count("pendientes")], ["enviar", "Listos para enviar", count("enviar")], ["pendientes", "Por aprobar", count("pendientes")]].map(([k, l, n]) =>
      h("button", { role: "tab", "aria-selected": String(tab === k), class: tab === k ? "active" : "", onclick: () => { tab = k; sel = null; draw(); } }, `${l} (${n})`)));
    const moreOn = F.min > 0;
    filters.replaceChildren(
      h("div", { class: "chips", role: "group", "aria-label": "Canal" }, [["todos", "Todos los canales"], ["whatsapp", "WhatsApp"], ["facebook_messenger", "Messenger"], ["email", "Correo"], ["otro", "Otro"]].map(([k, l]) => chip(l, F.canal === k, () => { F.canal = k; draw(); }))),
      h("span", { class: "filter-sep", "aria-hidden": "true" }),
      h("div", { class: "chips", role: "group", "aria-label": "Clase" }, [["todas", "Todas las clases"], ["A", "A"], ["B", "B"], ["C", "C"]].map(([k, l]) => chip(l, F.clase === k, () => { F.clase = k; draw(); }))),
      h("details", { class: "menu" }, h("summary", { class: `chip${moreOn ? " active" : ""}` }, moreOn ? `Más filtros (${F.min}+ pts)` : "Más filtros"),
        h("div", { class: "menu-list" }, h("label", { class: "muted", for: "f-min" }, "Puntos mínimos"),
          h("select", { class: "input sm", id: "f-min", onchange: (e) => { F.min = Number(e.target.value); draw(); } },
            [0, 50, 60, 70, 80].map((n) => h("option", { value: n, selected: F.min === n }, n ? `${n}+ pts` : "Cualquier puntaje"))))));
    listEl.replaceChildren(...list.map((b) => { const L = b.lead || {}; const g = draftGroup(b);
      return h("li", { role: "option", tabindex: "0", "aria-selected": String(b.archivo === sel), class: `rv-item rich ${b.archivo === sel ? "on" : ""}`,
        onclick: () => select(b.archivo, true), onkeydown: (e) => e.key === "Enter" && select(b.archivo, true) },
        g === "pendientes" ? h("input", { type: "checkbox", class: "rv-mark", title: "Marcar como revisado para aprobar en lote", "aria-label": `Marcar ${L.nombre_negocio}`, checked: marked.has(b.lead_id),
          onclick: (e) => { e.stopPropagation(); e.target.checked ? marked.add(b.lead_id) : marked.delete(b.lead_id); drawBatch(); } }) : h("span", { class: `rv-dot ${g}`, title: g === "enviar" ? "Aprobado: listo para enviar" : "" }),
        h("span", { class: "rv-main" }, h("span", { class: "rv-line" }, h("strong", {}, L.nombre_negocio || b.lead_id), badgeClass(L.clasificacion)),
          h("small", { class: "faint" }, [g === "enviar" ? "Listo para enviar" : g === "pendientes" ? "Por aprobar" : "Ya salió de la cola", CANAL[b.meta.canal] || b.meta.canal, L.ciudad].filter(Boolean).join(" · ")),
          h("small", { class: "rv-prev", title: preview(b.mensaje, 400) }, preview(b.mensaje, 110)))); }));
    if (!list.length) listEl.append(h("li", { class: "empty" }, "Ningún mensaje con estos filtros."));
    drawBatch();
    const b = all.find((x) => x.archivo === sel); ACT = {};
    if (!b) { detail.replaceChildren(h("div", { class: "card" }, emptyState(tab === "pendientes" ? "Nada por aprobar" : "Cola vacía",
      tab === "pendientes" ? "Ya revisaste todo. Los nuevos aparecerán aquí." : "No hay mensajes por aprobar ni por enviar. Los nuevos aparecen aquí en cuanto estén listos.",
      h("a", { class: "btn", href: "#/seguimientos" }, "Ir a Seguimientos")))); return; }
    const L = b.lead || {}; const g = draftGroup(b); const i = list.indexOf(b);
    const blocked = (b.meta.compliance || "").startsWith("bloq");
    const text = draftText(b); const canal = b.meta.canal || L.canal_preferido;
    const after = () => refresh(i);
    const wa = canal === "whatsapp" && waNumber(L.whatsapp_publico);
    const more = (...items) => h("details", { class: "menu" }, h("summary", { class: "btn ghost" }, "Más"), h("div", { class: "menu-list" }, items,
      L.lead_id ? h("a", { class: "menu-item", href: `#/prospectos/${b.lead_id}` }, "Ver ficha completa (auditoría, notas, historial)") : null));
    let actions;
    if (g === "pendientes") {
      ACT = { a: () => !blocked && approveNow(L, after), c: () => requestChanges(L, after) };
      actions = [h("button", { class: "btn primary", disabled: blocked, title: blocked ? "Cumplimiento lo bloqueó" : "Atajo: A", onclick: ACT.a }, icon("check"), "Aprobar", h("kbd", {}, "A")),
        kbtn("Pedir cambios", "C", ACT.c),
        more(h("button", { class: "menu-item", disabled: blocked, onclick: () => approveAllPending(L.lead_id, (n) => { aprobadosHoy += n || 0; marked.delete(L.lead_id); after(); }) }, "Aprobar todo lo pendiente de este contacto"))];
    } else if (g === "enviar") {
      ACT = { p: () => copyText(text, "Mensaje copiado. Recuerda: lo envía una persona desde su cuenta."), w: wa ? () => copyAndOpenWa(L.whatsapp_publico, b.mensaje || "") : null, e: () => quickSent(L, canal, after) };
      actions = [wa ? kbtn("Abrir en WhatsApp", "W", ACT.w, "primary") : null, kbtn("Copiar", "P", ACT.p, wa ? "" : "primary"),
        kbtn("Ya lo envié", "E", ACT.e, "soft"), more()];
    } else actions = [kbtn("Copiar", "P", ACT.p = () => copyText(text, "Mensaje copiado.")), more()];
    detail.replaceChildren(h("div", { class: "card rv-card" },
      h("div", { class: "rv-head" },
        h("div", { class: "rv-title" }, h("a", { href: `#/prospectos/${b.lead_id}` }, h("h2", {}, L.nombre_negocio || b.lead_id)),
          h("div", { class: "row rv-meta" }, badgeClass(L.clasificacion), L.ciudad ? h("span", { class: "muted" }, L.ciudad) : null,
            h("span", { class: "badge info" }, CANAL[canal] || canal || "—"), contactNameEl(L))),
        h("div", { class: "rv-nav" }, h("span", { class: "faint" }, `${i + 1} de ${list.length}`),
          h("button", { class: "btn ghost icon-btn", "aria-label": "Anterior (K)", title: "Anterior (K)", disabled: i <= 0, onclick: () => move(-1) }, "‹"),
          h("button", { class: "btn ghost icon-btn", "aria-label": "Siguiente (J)", title: "Siguiente (J)", disabled: i >= list.length - 1, onclick: () => move(1) }, "›"))),
      contactChips(L),
      g === "enviar" ? h("div", { class: "notice safe rv-step" }, h("strong", {}, "Aprobado. "), wa ? "Ábrelo en WhatsApp (el texto ya va escrito), envíalo y presiona «Ya lo envié»: pasas solo al siguiente." : "Cópialo, mándalo por " + (CANAL[canal] || "su canal") + " y presiona «Ya lo envié»: pasas solo al siguiente.")
        : blocked ? h("div", { class: "notice bad" }, "Cumplimiento bloqueó este mensaje. Las observaciones están en su ficha. ", h("a", { href: `#/prospectos/${b.lead_id}` }, "Abrir ficha")) : null,
      b.asunto && !/^No aplica/.test(b.asunto) ? h("div", { class: "muted rv-subject" }, h("strong", {}, "Asunto: "), b.asunto) : null,
      h("div", { class: "message" }, b.mensaje || "(sin mensaje)"),
      h("div", { class: "rv-actions" }, actions),
      g === "pendientes" ? h("details", { class: "rv-block", open: true }, h("summary", {}, `Qué encontró la investigación (${(b.evidencias || []).length})`), findingsView(b.evidencias)) : null,
      g === "pendientes" ? checksView(b, L) : null));
  }
  function drawBatch() {
    batch.replaceChildren(...(marked.size ? [h("span", {}, `${marked.size} marcado${marked.size === 1 ? "" : "s"}`),
      h("button", { class: "btn sm primary", onclick: approveMarked }, `Aprobar los ${marked.size} marcados`), h("button", { class: "btn sm ghost", onclick: () => { marked.clear(); draw(); } }, "Quitar marcas")] : []));
    batch.hidden = !marked.size;
  }
  VIEW_KEYDOWN = (e) => {
    const k = e.key.toLowerCase();
    if (k === "j") { e.preventDefault(); move(1); }
    else if (k === "k") { e.preventDefault(); move(-1); }
    else if (ACT[k]) { e.preventDefault(); ACT[k](); }
  };
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Aprobar mensajes"),
      h("p", {}, "Aprobar no envía nada: tú lo mandas desde tu cuenta."), stats), tabs),
    filters,
    h("div", { class: "review" }, h("div", { class: "card flat rv-side" }, batch, listEl, h("div", { class: "rv-keys" },
      h("kbd", {}, "J"), h("kbd", {}, "K"), " moverse · ", h("kbd", {}, "A"), " aprobar · ", h("kbd", {}, "C"), " cambios · ", h("kbd", {}, "W"), " WhatsApp · ", h("kbd", {}, "P"), " copiar · ", h("kbd", {}, "E"), " ya lo envié")), detail));
  draw();
};

// ---------------------------------------------------------------- Hoy: la misión del día (qué hago ahora)
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"], MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const prettyDate = (ymd) => { const d = new Date(`${ymd}T12:00:00Z`); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };
const dayDiff = (ymd) => Math.round((Date.parse(`${ymd}T12:00:00Z`) - Date.parse(`${todayStr()}T12:00:00Z`)) / 864e5);
const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// El servidor agrega « · AAAA-MM-DD» al texto de la próxima acción; aquí se quita para no mostrar (ni guardar) la fecha dos veces.
const plainAction = (s) => String(s || "").replace(/\s*·\s*\d{4}-\d{2}-\d{2}/g, "").trim();
// Fecha en palabras: «hoy», «mañana», «hace 3 días», «el viernes».
// El día de la semana siempre va con su número para que no se confunda con otra semana («el martes 1», «hace 13 días, jue 13»).
const shortDay = (ymd) => { const d = new Date(`${ymd}T12:00:00Z`); return `${DIAS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()}${d.getUTCMonth() !== new Date(`${todayStr()}T12:00:00Z`).getUTCMonth() ? ` ${MESES[d.getUTCMonth()].slice(0, 3)}` : ""}`; };
function relDate(ymd) {
  if (!ymd) return "sin fecha";
  const day = ymd.slice(0, 10); const n = dayDiff(day);
  if (n === 0) return "hoy"; if (n === 1) return "mañana"; if (n === -1) return "ayer";
  if (n < 0) return `hace ${-n} días (${shortDay(day)})`;
  const d = new Date(`${day}T12:00:00Z`);
  if (n < 7) return `el ${DIAS[d.getUTCDay()]} ${d.getUTCDate()}`;
  return prettyDate(day);
}
const dueText = (ymd) => { const n = dayDiff(ymd); return n < 0 ? `venció ${relDate(ymd)}` : n === 0 ? "vence hoy" : `vence ${relDate(ymd)}`; };
const problemOf = (L) => (L.senales_oportunidad || "").split(";").filter(Boolean).slice(0, 2).map((x) => SENAL[x] || x).join(" · ");
const preview = (txt, n = 140) => { const s = (txt || "").replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, "")}…` : s; };

views.hoy = async (v) => {
  const [t, s, d] = await Promise.all([api("/api/today"), api("/api/summary").catch(() => null), api("/api/drafts").catch(() => ({ borradores: [] }))]);
  const reload = () => route();
  const open = (id) => () => (location.hash = `#/prospectos/${id}`);
  const B = (label, onclick, cls = "") => h("button", { class: `btn sm ${cls}`, onclick: (e) => { e.stopPropagation(); onclick(); } }, label);
  const nextStepOf = (x) => (x.estado_pipeline === "contactado" ? fuPlan(x.canal_preferido)[x.enviados || 0] || 0 : null);
  const fuItem = (x) => ({ lead_id: x.lead_id, negocio: x.nombre_negocio, canal: x.canal_preferido, ciudad: x.ciudad, enviados: x.enviados || 0, fecha: x.fecha, vencido: x.vencido, estado: x.estado_pipeline, accion: x.accion });
  const whatText = (x) => { const st = nextStepOf(x); return st === null ? plainAction(x.accion) || "Sin acción" : st ? `Toca: ${stepName(x.canal_preferido, st)} por ${CANAL[x.canal_preferido] || x.canal_preferido}` : "Ya se mandaron todos los seguimientos: ciérralo"; };
  const vencidos = t.acciones.filter((x) => x.vencido); const deHoy = t.acciones.filter((x) => !x.vencido);
  const queue = sendQueue(d.borradores);
  const nEnviar = queue.filter((b) => draftGroup(b) === "enviar").length, nAprobar = queue.length - nEnviar;

  // Meta del día: mensajes enviados hoy (la misma cifra que en Aprobar mensajes, Rendimiento y el menú).
  const goal = s?.objetivo, r = t.racha || { dias: 0, hoy_activo: false };
  const sentToday = goal?.hoy ?? r.enviados_hoy ?? 0; const metaN = goal?.meta || 0;
  const pctN = metaN ? Math.min(100, Math.round((100 * sentToday) / metaN)) : 0; const done = metaN && sentToday >= metaN;
  const mission = h("div", { class: "card mission" },
    h("div", { class: "mission-goal" },
      h("div", { class: "goal-label" }, metaN ? (done ? `Meta cumplida: ${sentToday} de ${metaN} mensajes enviados hoy` : `${sentToday} de ${metaN} mensajes enviados hoy`) : `${sentToday} mensajes enviados hoy`),
      metaN ? h("div", { class: `meter big${done ? " done" : ""}`, role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(metaN), "aria-valuenow": String(sentToday), "aria-label": "Mensajes enviados hoy" }, h("div", { class: "meter-fill", style: `width:${pctN}%` })) : null,
      h("div", { class: "faint" }, done ? "Excelente. Lo que sigue suma para mañana." : metaN ? `Faltan ${metaN - sentToday} para la meta de hoy. Cuentan los mensajes iniciales y los seguimientos.` : "")),
    h("div", { class: "mission-stats" },
      h("div", { class: `streak${r.dias ? " on" : ""}` }, h("strong", {}, r.dias), h("span", {}, r.dias === 1 ? "día seguido" : "días seguidos"),
        h("small", {}, r.hoy_activo ? "Hoy ya cuenta." : r.dias ? "Envía algo hoy para no perderla." : "Envía algo hoy para empezar tu racha."))));

  // Celebraciones: una sola vez cada una (se recuerdan en este navegador).
  const seen = (() => { try { return new Set(JSON.parse(localStorage.getItem("ww-hitos") || "[]")); } catch { return new Set(); } })();
  const markSeen = (k) => { seen.add(k); try { localStorage.setItem("ww-hitos", JSON.stringify([...seen])); } catch {} };
  const H = t.hitos || {};
  const party = [
    H.primera_respuesta && ["primera_respuesta", "¡Primera respuesta de un prospecto!", `${H.primera_respuesta.negocio} te contestó. Respóndele pronto.`, H.primera_respuesta.lead_id],
    H.primera_oportunidad && ["primera_oportunidad", "¡Tu primera oportunidad!", `${H.primera_oportunidad.negocio} ya avanzó a Oportunidad.`, H.primera_oportunidad.lead_id],
    H.primer_ganado && ["primer_ganado", "¡Primer cliente ganado!", `${H.primer_ganado.negocio} es tu primer cliente. Felicidades.`, H.primer_ganado.lead_id],
    done && [`meta-${t.hoy}`, "Meta del día cumplida", `${sentToday} de ${metaN} mensajes enviados hoy.`, null],
  ].filter((x) => x && !seen.has(x[0]));
  const partyEl = party.length ? h("div", { class: "party-list" }, party.map(([k, title, text, id]) => { const el = h("div", { class: "card party", role: "status" },
      h("div", { class: "party-icon", "aria-hidden": "true" }, "★"), h("div", { class: "party-body" }, h("strong", {}, title), h("div", { class: "muted" }, text)),
      h("div", { class: "row" }, id ? h("a", { class: "btn sm", href: `#/prospectos/${id}` }, "Ver prospecto") : null, h("button", { class: "btn sm ghost", onclick: () => { markSeen(k); el.remove(); } }, "Cerrar")));
    return el; })) : null;

  // Un solo siguiente paso: el número uno de la cola de envío (el mismo que abre Aprobar mensajes). Si la cola está vacía, el seguimiento que toca.
  const first = queue[0]; const fu = vencidos[0] || deHoy[0];
  const nextCard = first ? (() => { const L = first.lead || {}; const ready = draftGroup(first) === "enviar";
      return h("div", { class: "card next-step" }, h("div", { class: "next-kicker" }, "Siguiente: haz esto ahora"),
        h("h2", {}, ready ? `Envía el mensaje a ${L.nombre_negocio}` : `Aprueba el mensaje de ${L.nombre_negocio}`),
        h("p", { class: "muted" }, [`Clase ${L.clasificacion}`, CANAL[first.meta.canal || L.canal_preferido], L.ciudad].filter(Boolean).join(" · ")),
        h("div", { class: "row" }, h("a", { class: "btn primary btn-lg", href: `#/mensajes/${first.lead_id}` }, ready ? "Ir a enviarlo" : "Revisar y aprobar"),
          h("span", { class: "faint" }, `Desde ahí: ${ready ? "" : "aprobar → "}${(first.meta.canal || L.canal_preferido) === "whatsapp" ? "abrir WhatsApp" : "copiar"} → «Ya lo envié» → el siguiente aparece solo.`))); })()
    : fu ? h("div", { class: "card next-step" }, h("div", { class: "next-kicker" }, "Siguiente: haz esto ahora"),
        h("h2", {}, `${fu.vencido ? "Seguimiento atrasado" : "Seguimiento de hoy"}: ${fu.nombre_negocio}`), h("p", { class: "muted" }, whatText(fu)),
        h("div", { class: "row" }, h("a", { class: "btn primary btn-lg", href: `#/seguimientos/${fu.lead_id}` }, "Ir al seguimiento")))
    : h("div", { class: "card" }, emptyState("Estás al día", "No hay mensajes por enviar ni seguimientos para hoy.", h("a", { class: "btn primary", href: "#/investigacion" }, "Revisar investigación")));
  const after = h("p", { class: "queue-line" }, h("span", { class: "faint" }, "En cola: "),
    [[nEnviar, "listos para enviar", "#/mensajes"], [nAprobar, "por aprobar", "#/mensajes"], [deHoy.length, "seguimientos para hoy", "#/seguimientos"], [(t.sin_accion || []).length, "sin próxima acción", "#/prospectos?vista=sin_accion"]]
      .filter(([n]) => n).flatMap(([n, l, href], i) => [i ? " · " : "", h("a", { href }, `${n} ${l}`)]));

  const row = (x, sub, acts) => h("div", { class: "q-row", tabindex: "0", role: "link", "aria-label": `Abrir ${x.nombre_negocio || x.lead_id}`, onclick: open(x.lead_id), onkeydown: (e) => e.target === e.currentTarget && e.key === "Enter" && open(x.lead_id)() },
    h("div", { class: "q-main" }, h("strong", {}, x.nombre_negocio || x.lead_id), h("small", {}, sub)), h("div", { class: "q-acts" }, acts));
  const fuActs = (x) => { const st = nextStepOf(x);
    if (st) return [B("Abrir seguimiento", () => (location.hash = `#/seguimientos/${x.lead_id}`))];
    if (st === 0) return [B("Cerrar como perdido", () => fuClose(fuItem(x), reload), "danger")];
    return [B("Reprogramar", () => editNext(x, reload))]; };

  v.append(
    h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Hoy"), h("p", {}, `${prettyDate(t.hoy)} · `, vencidos.length ? h("span", { class: "bad-text" }, `${vencidos.length} vencido${vencidos.length === 1 ? "" : "s"}`) : "nada vencido"))),
    partyEl, mission, nextCard, queue.length || deHoy.length ? after : null,
    (t.sin_pasar || []).length ? h("div", { class: "notice fu-gap" }, h("strong", {}, `${t.sin_pasar.length} contestaron, pero siguen en Primer contacto. `),
      h("button", { class: "btn sm", onclick: () => toReplied(t.sin_pasar, reload) }, `Pasar los ${t.sin_pasar.length} a Respondió`)) : null,
    (t.acciones_sucias || []).length ? h("div", { class: "notice warn fu-gap" }, h("strong", {}, `${t.acciones_sucias.length} prospecto${t.acciones_sucias.length === 1 ? " tiene" : "s tienen"} la fecha repetida en el texto de su próxima acción. `),
      h("button", { class: "btn sm", onclick: async () => { let n = 0;
        for (const x of t.acciones_sucias) { try { await api(`/api/leads/${x.lead_id}/next`, { proxima_accion: x.proxima_accion || "Dar seguimiento", ...(x.proximo_seguimiento ? { proximo_seguimiento: x.proximo_seguimiento } : {}), nota: "Se quitó la fecha repetida del texto de la próxima acción" }); n++; }
          catch (e) { toast(`${x.nombre_negocio}: ${humanize(e.message)}`, "bad"); } }
        toast(`${n} limpiado${n === 1 ? "" : "s"}.`, "ok"); reload(); } }, `Limpiar los ${t.acciones_sucias.length}`)) : null,
    vencidos.length ? h("section", { class: "q-group fu-gap", "aria-label": "Vencidos" }, h("div", { class: "q-head" }, h("span", { class: "q-dot bad" }), h("h2", {}, "Vencidos"), h("span", { class: "q-count" }, vencidos.length)),
      h("div", { class: "card flat q-list" }, vencidos.map((x) => row(x, `${dueText(x.fecha)} · ${whatText(x)}`, fuActs(x))))) : null);
};

// ---------------------------------------------------------------- Seguimientos: a quién escribirle hoy, qué decirle y registrar que ya se envió
// Pasos según policies/contact-cadence.md §1: correo/formulario FU1–FU3; WhatsApp y DM solo FU1 y FU3; teléfono, una segunda llamada.
const FU_NAME = { 1: "Recordatorio", 2: "Pregunta", 3: "Despedida" };
const FU_DAY = { 1: 3, 2: 7, 3: 14 };
const isChat = (c) => ["whatsapp", "instagram_dm", "facebook_messenger"].includes(c);
const fuPlan = (c) => (c === "telefono" ? [1] : isChat(c) ? [1, 3] : [1, 2, 3]);
const stepName = (c, n) => (c === "telefono" ? "Segunda llamada" : FU_NAME[n]);
// Divide follow-up-messages.md por secciones «## » y elige el texto del paso y canal.
function fuSections(text) {
  const out = {}; let key = null;
  for (const line of (text || "").split("\n")) {
    const m = line.match(/^## (.*)/);
    if (m) { key = m[1]; out[key] = []; } else if (key) out[key].push(line);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join("\n").trim()]));
}
function fuText(secs, canal, n) {
  const k = Object.keys(secs).find((x) => (canal === "telefono" ? x.startsWith("Llamadas") : x.startsWith(`FU${n} `)));
  if (!k) return "";
  const body = secs[k]; if (canal === "telefono" || !body.includes("### ")) return body;
  const parts = body.split(/^(?=### )/m); const want = isChat(canal) ? /whatsapp|dm/i : /email|formulario/i;
  const pick = parts.find((p) => /^### /.test(p) && want.test(p.split("\n")[0])) || parts[0];
  const intro = parts[0].startsWith("### ") ? "" : parts[0];
  return `${intro}\n${pick.replace(/^### .*\n/, "")}`.trim();
}

// Texto de seguimiento ya personalizado para un prospecto: las {{variables}} se llenan con sus datos (ficha, evidencia y mensaje inicial).
const IMPACT = { WA_NO_LINK: "Un paciente que escribe por ahí mientras ustedes están en consulta puede terminar agendando en otro lado.", WA_NONE: "Quien prefiere escribir en lugar de llamar puede terminar agendando en otro lado.",
  BOOK_NONE: "Cuando les escriben fuera de horario, esa cita espera hasta el día siguiente.", BOOK_PHONE_ONLY: "Cuando no pueden contestar el teléfono, esa cita se puede ir con otro.",
  WEB_BROKEN: "Quien entra por ese enlace puede pensar que el servicio ya no está disponible.", FORM_BROKEN: "Quien deja sus datos ahí puede quedarse sin respuesta.",
  WEB_NONE: "Quien los busca en Google no encuentra una página donde ver sus servicios y agendar.", WEB_SOCIAL_ONLY: "Quien los busca en Google no encuentra una página donde ver sus servicios y agendar.",
  WEB_NOT_MOBILE: "Casi todos entran desde el celular, y ahí cuesta encontrar cómo agendar.", WEB_NO_CTA: "Quien entra a su página no encuentra a la vista cómo agendar o escribir.",
  WEB_OUTDATED: "Quien compara opciones puede pensar que la información ya no está vigente.", WEB_SLOW: "Si la página tarda en abrir, muchos se salen antes de ver cómo agendar.",
  INFO_INCONSISTENT: "Un paciente puede escribir o llamar al número equivocado.", REV_CONTACT_ISSUES: "Quien lee las reseñas antes de agendar se queda con esa duda.",
  REV_UNANSWERED: "Quien lee las reseñas antes de agendar se queda con esa duda.", GBP_INCOMPLETE: "En Google Maps les falta información que ayuda a decidir.",
  ADS_WEAK_LANDING: "Parte de lo que se invierte en anuncios se puede perder antes de que agenden.", _: "Es el tipo de detalle que hace que alguien agende en otro lado." };
const FALTA_HECHO = "[escribe aquí un hallazgo verificado del dossier]";
const LEAD_CACHE = {};
const leadFull = (id) => (LEAD_CACHE[id] ||= api(`/api/leads/${id}`));
// Solo baja a minúscula palabras comunes al inicio («La tarjeta…» → «la tarjeta…»); los nombres propios («Google Maps») se quedan igual.
const lowerFirst = (s) => (s && /^(El|La|Los|Las|Lo|Su|Sus|Un|Una|Unos|Unas|En|No|Hay|Tiene|Tienen|Al|Del|De|Desde|Ese|Esa|Este|Esta|Sitio|Página|Perfil|Ficha|Anuncio|Botón|Formulario)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
function fuVars(d) {
  const L = d.lead; const ev = (d.evidencia?.evidencias || []).slice().sort((a, b) => (a.confianza === "alta" ? 0 : 1) - (b.confianza === "alta" ? 0 : 1));
  const pick = ev[1] || ev[0];  // el segundo hallazgo: el primero normalmente ya se usó en el mensaje inicial
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: L.zona_horaria || "America/Mexico_City", hour: "numeric", hour12: false })) % 24;
  // Se envía en horario de 9 a 19 (contact-cadence §4): si se copia de noche, saldrá a la mañana siguiente.
  const hola = hour >= 12 && hour < 19 ? "Buenas tardes" : "Buenos días";
  const senal = pick?.senal || String(L.senales_oportunidad || "").split(";").filter(Boolean)[0] || "";
  const draft = (d.borradores || []).find((b) => !(b.meta?.estado || "").startsWith("no_elegible")) || (d.borradores || [])[0];
  return { saludo: `${hola}, ${L.decisor_nombre || `equipo de ${L.nombre_negocio}`}`, nombre_negocio: L.nombre_negocio, ciudad: L.ciudad || "", fecha: prettyDate(todayStr()),
    problema: lowerFirst(SENAL[senal] || "un punto de su página"), hecho_especifico_2: pick ? lowerFirst(String(pick.observacion).trim().replace(/\.$/, "")) : FALTA_HECHO,
    impacto_en_una_frase: IMPACT[senal] || IMPACT._, asunto_inicial: draft?.asunto && !/^No aplica/i.test(draft.asunto) ? draft.asunto : `Diagnóstico para ${L.nombre_negocio}`,
    tema: `el diagnóstico que preparamos para ${L.nombre_negocio}`, tema_inicial: `el diagnóstico de ${L.nombre_negocio}`, _ev: pick };
}
// Plantilla de referencia: se ve como contenido normal y cada {{variable}} como etiqueta («se llena con los datos del prospecto»), no como error.
const TPL_LABEL = { saludo: "saludo", nombre: "nombre", nombre_negocio: "negocio", negocio: "negocio", ciudad: "ciudad", fecha: "fecha", problema: "problema", hecho_especifico_2: "hallazgo",
  impacto_en_una_frase: "impacto", asunto_inicial: "asunto", tema: "tema", tema_inicial: "tema" };
function templateView(text) {
  const box = md(text);
  if (box.innerHTML != null && typeof box.innerHTML === "string")
    box.innerHTML = box.innerHTML.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => `<span class="tpl-var" title="Se llena con los datos del prospecto">${TPL_LABEL[k] || k.replace(/_/g, " ")}</span>`);
  return box;
}
const fillVars = (s, v) => String(s || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (v[k] != null && k[0] !== "_" ? v[k] : m));
// Solo el mensaje de la plantilla (asunto y líneas citadas, o el guion de la llamada), sin títulos ni notas internas.
function fuMessage(raw) {
  const lines = String(raw || "").split("\n");
  const asunto = (lines.find((l) => /^\*\*Asunto:\*\*/.test(l)) || "").replace(/^\*\*Asunto:\*\*\s*/, "").trim();
  let body = lines.filter((l) => /^>/.test(l)).map((l) => l.replace(/^>\s?/, "")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!body) { const call = lines.find((l) => /Segunda llamada/.test(l)); if (call) body = call.replace(/^[-*]\s*\*\*[^*]+\*\*\s*/, "").trim().replace(/^"|"$/g, ""); }
  return { asunto, body };
}
// Editor del seguimiento: texto ya resuelto, editable, con «Copiar» (nunca copia la plantilla con llaves).
function fuComposer(secs, canal, step, d, withCopy = true) {
  const v = fuVars(d); const m = fuMessage(fuText(secs, canal, step));
  const asunto = m.asunto ? h("input", { class: "input fu-subject", value: fillVars(m.asunto, v), "aria-label": "Asunto" }) : null;
  const area = h("textarea", { class: "input fu-area", rows: 8, "aria-label": "Texto del seguimiento" }); area.value = fillVars(m.body, v);
  const warns = [];
  if (v._ev && v._ev.confianza !== "alta") warns.push(h("li", {}, "El hallazgo se leyó automáticamente: confírmalo en ", v._ev.url ? h("a", { href: v._ev.url, target: "_blank", rel: "noopener noreferrer" }, sourceName(v._ev.url)) : "su sitio", " antes de enviarlo."));
  if (!v._ev) warns.push(h("li", {}, "No hay un hallazgo verificado para este paso: escríbelo donde dice «[escribe aquí…]»."));
  if (!d.lead.decisor_nombre) warns.push(h("li", {}, "No sabemos el nombre del contacto; el saludo dice «equipo de…». Si lo sabes, agrégalo en su ficha."));
  const copy = () => { const txt = [asunto ? `Asunto: ${asunto.value}` : "", area.value].filter(Boolean).join("\n\n");
    if (/\{\{|\[escribe aquí/.test(txt)) return toast("Falta completar una parte del texto antes de copiarlo.", "bad");
    copyText(txt, "Mensaje copiado."); };
  const el = h("div", { class: "fu-composer" }, asunto, area, warns.length ? h("ul", { class: "fu-warns" }, warns) : null,
    withCopy ? h("div", { class: "row" }, h("button", { class: "btn sm primary", onclick: copy }, "Copiar"), h("span", { class: "faint" }, "Puedes editar el texto antes de copiarlo."))
      : h("span", { class: "faint" }, "Puedes editar el texto: «Copiar» y «Abrir en WhatsApp» usan lo que escribas aquí."));
  el.getText = () => [asunto ? `Asunto: ${asunto.value}` : "", area.value].filter(Boolean).join("\n\n");
  return el;
}

async function fuClose(a, after) {
  const ok = await modal({ title: `Cerrar ${a.negocio}`, text: "Ya se enviaron todos los seguimientos sin respuesta. Pasa a «Perdido» (sin respuesta) y no se le vuelve a escribir.", confirm: "Cerrar como perdido", danger: true });
  if (!ok) return;
  try { await api(`/api/leads/${a.lead_id}/transition`, { to: "perdido", motivo_perdida: "sin_respuesta", nota: "Cadencia completa sin respuesta" }); toast(`${a.negocio} cerrado.`, "ok"); after(); }
  catch (e) { toast(e.message, "bad"); }
}
// Un prospecto de la lista de seguimientos como «lead» para las acciones compartidas (reprogramar, descartar).
const fuLead = (a) => ({ lead_id: a.lead_id, nombre_negocio: a.negocio, estado_pipeline: a.estado, proxima_accion: a.accion_texto || plainAction(a.accion), proximo_seguimiento: a.fecha });

// Texto del seguimiento ya resuelto (sin llaves) para «Copiar» y «Abrir en WhatsApp» sin abrir nada antes.
function fuResolved(secs, canal, step, d) {
  const v = fuVars(d); const m = fuMessage(fuText(secs, canal, step));
  return { asunto: m.asunto ? fillVars(m.asunto, v) : "", body: fillVars(m.body, v), v };
}
// Datos de un prospecto para armar su seguimiento al instante (vienen con la lista de borradores; si faltan, se piden a la ficha).
function fuCtxFrom(b, a) {
  if (!b?.lead) return null;
  return { lead: { ...b.lead, ...Object.fromEntries(["decisor_nombre", "whatsapp_publico", "telefono_publico", "email_publico", "ciudad"].filter((k) => a?.[k]).map((k) => [k, a[k]])) },
    evidencia: { evidencias: (b.evidencias || []).map((e) => ({ ...e, fecha_verificacion: e.fecha_verificacion || e.fecha })) }, borradores: [b] };
}

function fuCard(a, secs, ctx, reload, focus = false) {
  const plan = fuPlan(a.canal); const isFu = a.estado === "contactado"; const step = isFu ? plan[a.enviados] : null;
  const when = a.vencido ? h("span", { class: "badge bad" }, dueText(a.fecha)) : dayDiff(a.fecha) === 0 ? h("span", { class: "badge info" }, "Para hoy") : h("span", { class: "badge neutral" }, relDate(a.fecha));
  const L = { ...(ctx?.lead || {}), lead_id: a.lead_id, nombre_negocio: a.negocio, ciudad: a.ciudad || ctx?.lead?.ciudad,
    whatsapp_publico: a.whatsapp_publico || ctx?.lead?.whatsapp_publico, telefono_publico: a.telefono_publico || ctx?.lead?.telefono_publico,
    email_publico: a.email_publico || ctx?.lead?.email_publico, decisor_nombre: a.decisor_nombre || ctx?.lead?.decisor_nombre };
  const getCtx = async () => ctx || (ctx = await leadFull(a.lead_id));
  // Texto: listo desde el principio; «Ver texto» solo lo abre para editarlo.
  const panel = h("div", { class: "fu-text" }); panel.hidden = true; let editor = null;
  const textNow = async () => {
    if (editor) return editor.getText();
    const r = fuResolved(secs, a.canal, step, await getCtx());
    return [r.asunto ? `Asunto: ${r.asunto}` : "", r.body].filter(Boolean).join("\n\n");
  };
  const ready = async () => { const t = await textNow(); if (/\{\{|\[escribe aquí/.test(t)) { openPanel(); toast("Falta completar una parte del texto: escríbela en el recuadro y vuelve a intentarlo.", "bad"); return null; } return t; };
  const openPanel = async () => { if (!step) return; panel.hidden = false;
    if (!editor) { try { editor = fuComposer(secs, a.canal, step, await getCtx(), false); panel.replaceChildren(editor); } catch (e) { panel.replaceChildren(h("div", { class: "bad-text" }, `No se pudo preparar el texto: ${humanize(e.message)}`)); } } };
  const wa = isChat(a.canal) && a.canal === "whatsapp" && waNumber(L.whatsapp_publico);
  const act = step ? {
    p: async () => { const t = await ready(); if (t) copyText(t, "Seguimiento copiado."); },
    w: wa ? async () => { const t = await ready(); if (t) copyAndOpenWa(L.whatsapp_publico, t.replace(/^Asunto:.*\n\n/, "")); } : null,
    e: () => quickFuSent(a, step, plan, reload),
  } : {};
  const B = (label, key, onclick, cls = "") => { const b = kbtn(label, key, (e) => { e.stopPropagation(); onclick(e); }, `sm ${cls}`); return b; };
  const acts = [];
  if (step) acts.push(wa ? B("Abrir en WhatsApp", "W", act.w, "primary") : null, B("Copiar", "P", act.p, wa ? "" : "primary"), B("Ya lo envié", "E", act.e, "soft"),
    B("Ver texto", null, (e) => { if (panel.hidden) { openPanel(); e.currentTarget.firstChild.textContent = "Ocultar texto"; } else { panel.hidden = true; e.currentTarget.firstChild.textContent = "Ver texto"; } }, "ghost"));
  else if (isFu) acts.push(B("Cerrar como perdido", null, () => fuClose(a, reload), "danger"));
  const more = h("details", { class: "menu", onclick: (e) => e.stopPropagation() }, h("summary", { class: "btn sm ghost" }, "Más"), h("div", { class: "menu-list" },
    h("button", { class: "menu-item", onclick: () => editNext(fuLead(a), reload) }, "Reprogramar"),
    step ? h("button", { class: "menu-item danger", onclick: () => moveLead(fuLead(a), "perdido", reload) }, "Descartar (perdido)") : null,
    h("a", { class: "menu-item", href: `#/prospectos/${a.lead_id}` }, "Ver ficha completa")));
  if (!step && !isFu) acts.push(B("Reprogramar", null, () => editNext(fuLead(a), reload), "primary"));
  acts.push(more);
  if (focus && step) openPanel();
  const el = h("div", { class: `fu-card${focus ? " fu-focus" : ""}`, id: `fu-${a.lead_id}`, tabindex: "0" },
    h("div", { class: "fu-head" }, h("div", {}, h("a", { class: "fu-name", href: `#/prospectos/${a.lead_id}` }, a.negocio),
      h("div", { class: "row fu-meta" }, badgeClass(a.clasificacion), h("span", { class: "muted" }, [CANAL[a.canal] || a.canal, L.ciudad].filter(Boolean).join(" · ")), contactNameEl(L))), when),
    contactChips(L) || h("span", { class: "faint" }, "Sin teléfono, WhatsApp ni correo publicado."),
    // El paso actual se lee una sola vez: en las etiquetas de la cadencia.
    step ? h("div", { class: "fu-dots", "aria-label": `Toca: ${stepName(a.canal, step)} (paso ${a.enviados + 1} de ${plan.length})` }, plan.map((n, i) => h("span", { class: i < a.enviados ? "done" : i === a.enviados ? "now" : "" }, i === a.enviados ? `Toca: ${stepName(a.canal, n)}` : stepName(a.canal, n))))
      : h("p", { class: "fu-what" }, isFu ? "Ya se mandaron todos los seguimientos y no contestó." : [stateEl(a.estado), ` ${plainAction(a.accion)}`]),
    h("div", { class: "row fu-acts" }, acts), panel);
  el.act = act;
  return el;
}

views.seguimientos = async (v, param) => {
  const [s, dr] = await Promise.all([api("/api/followups"), api("/api/drafts").catch(() => ({ borradores: [] }))]); const reload = () => route();
  const byLead = {}; for (const b of dr.borradores) if (!byLead[b.lead_id] || !(b.meta?.estado || "").startsWith("no_elegible")) byLead[b.lead_id] = b;
  const focusItem = param ? s.proximas.find((a) => a.lead_id === param) : null;
  const secs = fuSections(s.plantillas); const today = todayStr(); const in7 = addDays(today, 7);
  const venc = s.proximas.filter((a) => a.fecha < today).length;
  // Vencidos y de hoy van juntos (los vencidos primero): la vista por defecto es lo que toca hoy.
  const groups = [
    ["hoy", venc ? `Hoy · ${venc} vencido${venc === 1 ? "" : "s"}` : "Hoy", s.proximas.filter((a) => a.fecha <= today)],
    ["semana", "Esta semana", s.proximas.filter((a) => a.fecha > today && a.fecha <= in7)],
    ["despues", "Más adelante", s.proximas.filter((a) => a.fecha > in7)],
  ];
  let tab = ((focusItem && groups.find(([, , l]) => l.includes(focusItem))) || groups.find(([, , l]) => l.length) || groups[0])[0];
  const tabsEl = h("div", { class: "seg", role: "tablist", "aria-label": "Cuándo" }); const listEl = h("div", { class: "fu-list" });
  const nextUp = s.proximas.filter((a) => a.fecha > today).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const nextTxt = nextUp ? `Tu próximo seguimiento es el ${prettyDate(nextUp.fecha)}, con ${nextUp.negocio}.` : "No tienes seguimientos programados: se programan solos cuando marcas un mensaje como enviado.";
  const empty = { hoy: ["Nada para hoy", nextTxt], semana: ["Nada esta semana", nextTxt], despues: ["Nada más adelante", "Todo lo pendiente está en esta semana o antes."] };
  let cards = [], cur = 0;
  const focusCard = (i) => { cur = Math.max(0, Math.min(cards.length - 1, i)); cards.forEach((c, k) => c.classList.toggle("fu-focus", k === cur)); cards[cur]?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); };
  function draw() {
    tabsEl.replaceChildren(...groups.map(([k, l, items]) => h("button", { role: "tab", "aria-selected": String(tab === k), class: `${tab === k ? "active" : ""}${k === "hoy" && venc ? " bad-tab" : ""}`, onclick: () => { tab = k; draw(); } }, `${l} (${items.length})`)));
    const items = groups.find(([k]) => k === tab)[2];
    cards = items.map((a) => fuCard(a, secs, fuCtxFrom(byLead[a.lead_id], a), reload, a === focusItem));
    cards.forEach((c, k) => c.addEventListener?.("focusin", () => { cur = k; cards.forEach((x, j) => x.classList.toggle("fu-focus", j === k)); }));
    listEl.replaceChildren(...(items.length ? cards : [h("div", { class: "card" }, emptyState(...empty[tab]))]));
    cur = Math.max(0, items.indexOf(focusItem));
  }
  VIEW_KEYDOWN = (e) => { const k = e.key.toLowerCase();
    if (k === "j") { e.preventDefault(); focusCard(cur + 1); } else if (k === "k") { e.preventDefault(); focusCard(cur - 1); }
    else if (cards[cur]?.act?.[k]) { e.preventDefault(); cards[cur].act[k](); } };
  let focusNote = null;
  if (param) {
    const name = focusItem?.negocio || (await leadFull(param).catch(() => null))?.lead?.nombre_negocio || param;
    focusNote = h("div", { class: "notice fu-gap" }, focusItem ? [h("strong", {}, `Seguimiento de ${name}. `), "Su texto ya está listo abajo. "]
        : [h("strong", {}, `${name} no tiene seguimiento programado. `), "Prográmalo desde su ficha. "],
      h("a", { class: "btn sm", href: `#/prospectos/${param}` }, `← Volver a ${name}`), " ",
      h("a", { class: "btn sm ghost", href: "#/seguimientos" }, "Ver todos"));
    if (focusItem) setTimeout(() => document.getElementById(`fu-${param}`)?.scrollIntoView?.({ behavior: "smooth", block: "center" }), 80);
  }
  // Referencia (plantillas, cómo funciona, historial, pausas y tareas): plegada, para que la pantalla sirva para enviar.
  const how = h("div", {},
    h("ol", { class: "fu-steps" },
      [["Día 0", "Primer mensaje", "El que ya aprobaste y enviaste."], ["Día 3", "Recordatorio", "Un dato nuevo de su negocio y la misma oferta del diagnóstico."],
        ["Día 7", "Pregunta", "Solo por correo: una pregunta fácil de contestar."], ["Día 14", "Despedida", "Último mensaje, corto. Después ya no se le escribe."]]
        .map(([d, t, x]) => h("li", {}, h("span", { class: "fu-day" }, d), h("strong", {}, t), h("small", {}, x)))),
    h("p", { class: "faint" }, "Por WhatsApp o DM solo se mandan el Recordatorio y la Despedida. Si contesta en cualquier momento, se detiene y pasa a conversación."));
  const tabs = h("div", { class: "tabs" }); const pane = h("div");
  const tabDefs = [["FU1 ", "Recordatorio"], ["FU2 ", "Pregunta"], ["FU3 ", "Despedida"], ["Palabras", "Palabras"], ["Llamadas", "Llamadas"]]
    .map(([p, label]) => [label, Object.keys(secs).find((k) => k.startsWith(p))]).filter(([, k]) => k);
  tabDefs.forEach(([label, k], i) => tabs.append(h("button", { class: i === 0 ? "active" : "", onclick: (e) => { [...tabs.children].forEach((b) => b.classList.toggle("active", b === e.target)); pane.replaceChildren(templateView(secs[k])); } }, label)));
  if (tabDefs.length) pane.append(templateView(secs[tabDefs[0][1]]));
  const open = s.seguimientos.filter((f) => !["enviado", "cancelado"].includes(f.estado));
  draw();

  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Seguimientos"), h("p", {}, "A quién escribirle hoy, con su contacto y el texto listo. ", h("span", { class: "faint" }, "Atajos: J/K moverse · W WhatsApp · P copiar · E ya lo envié")))), focusNote,
    h("div", { class: "fu-tabs" }, tabsEl), listEl,
    open.length ? h("div", { class: "card flat fu-gap" }, h("div", { class: "fu-pad" }, h("h3", {}, `Seguimientos programados a mano (${open.length})`)),
      h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Cuándo", "Prospecto", "Paso", "Canal", ""].map((c) => h("th", {}, c)))),
        h("tbody", {}, open.map((f) => h("tr", {}, h("td", {}, f.vencido ? h("span", { class: "badge bad" }, dueText(f.fecha_programada)) : relDate(f.fecha_programada)), h("td", {}, h("a", { href: `#/prospectos/${f.lead_id}` }, f.negocio)),
          h("td", {}, FU_NAME[f.numero_seguimiento] || `FU${f.numero_seguimiento}`), h("td", {}, CANAL[f.canal] || f.canal),
          h("td", {}, h("div", { class: "row" }, [["enviado", "Ya lo envié"], ["cancelado", "Cancelar"]].map(([est, label]) => h("button", { class: `btn sm${est === "enviado" ? " primary" : ""}`, onclick: async () => {
            if (est === "enviado" && !isWorker() && !who() && !(await askName())) return;
            const ok = await modal({ title: `${label}: ${f.negocio}`, text: est === "enviado" ? "Confirma que una persona ya lo envió fuera del sistema." : "Se cancela este seguimiento programado.", confirm: "Confirmar" });
            if (!ok) return; try { await api(`/api/followups/${f.seguimiento_id}/status`, { estado: est }); toast("Seguimiento actualizado.", "ok"); reload(); } catch (err) { toast(err.message, "bad"); } } }, label)))))))))) : null,
    h("details", { class: "card fu-gap fu-ref" }, h("summary", {}, h("strong", {}, "Cómo funciona y plantillas"), h("span", { class: "faint" }, " · la cadencia y los textos de referencia")), how,
      h("p", { class: "faint" }, "Lo marcado en azul se llena solo con los datos de cada prospecto."), tabs, pane),
    h("details", { class: "card fu-gap fu-ref" }, h("summary", {}, h("strong", {}, "Movimientos, pausas, perdidos y tareas"),
        h("span", { class: "faint" }, ` · ${s.pausados.length} en pausa · ${s.perdidos.length} perdidos y bajas${s.tareas ? ` · ${s.tareas.length} tareas` : ""}`)),
      h("div", { class: "grid cols-3 fu-gap" },
        h("div", {}, h("h3", {}, "Últimos movimientos"), s.historial.length ? h("ul", { class: "timeline" }, s.historial.slice(0, 12).map((i) => h("li", {}, h("div", {}, `${i.negocio}: ${INT_TIPO[i.tipo] || i.tipo}`), h("div", { class: "when" }, `${relDate(i.fecha_hora)} · ${CANAL[i.canal] || i.canal}`)))) : emptyState("Sin movimientos todavía", "Cuando registres un envío o una respuesta, aparece aquí.")),
        h("div", {}, h("h3", {}, `En pausa (${s.pausados.length})`), s.pausados.length ? s.pausados.map((L) => h("div", {}, h("a", { href: `#/prospectos/${L.lead_id}` }, L.nombre_negocio), h("span", { class: "muted" }, ` · retomar ${relDate(L.proximo_seguimiento)}`))) : emptyState("Nadie en pausa", "Si un prospecto te pide que lo busques más adelante, muévelo a «Seguimiento futuro» y aparece aquí con su fecha.")),
        h("div", {}, h("h3", {}, `Perdidos y bajas (${s.perdidos.length})`), s.perdidos.length ? s.perdidos.map((L) => h("div", {}, h("a", { href: `#/prospectos/${L.lead_id}` }, L.nombre_negocio), " ", stateEl(L.estado_pipeline))) : emptyState("Ninguno todavía", "Aquí quedan los que no contestaron después de todos los seguimientos y los que pidieron la baja."))),
      s.tareas ? h("div", { class: "fu-gap" }, h("h3", {}, `Tareas internas (${s.tareas.length})`),
        s.tareas.length ? s.tareas.map((t) => h("div", { class: "row task-row" },
          h("div", {}, h("span", { class: "badge neutral" }, t.tipo), " ", h("strong", {}, t.titulo), h("div", { class: "faint task-detail" }, `${t.detalle} · ${fmtDT(t.creado_en)} · ${t.origen}`)),
          h("div", { class: "row" }, ["hecha", "descartada"].map((est) => h("button", { class: "btn sm", onclick: async () => { try { await api(`/api/tasks/${t.id}/status`, { estado: est }); reload(); } catch (e) { toast(e.message, "bad"); } } }, est === "hecha" ? "Hecha" : "Descartar")))))
          : emptyState("Sin tareas abiertas", "Las tareas que lleguen de tus automatizaciones aparecen aquí.")) : null));
};

// ---------------------------------------------------------------- Rendimiento: dashboard y reportes en una sola pantalla
const EVENTO = { "aprobacion.humana": "Mensaje aprobado", "borrador.guardado": "Borrador guardado", "borrador.listo": "Borrador listo para aprobar", "baja.registrada": "Baja registrada",
  "supresion.agregada": "Agregado a exclusión", "candidato.actualizado": "Candidato actualizado", "candidato.rechazado": "Candidato rechazado", "candidato.subido": "Candidato subido",
  "candidatos.alta": "Candidatos agregados", "config.actualizada": "Configuración actualizada", "documento.actualizado": "Documento actualizado", "exportacion": "Exportación",
  "investigacion.fallida": "Investigación fallida", "investigacion.pendiente": "Investigación pendiente", "lead.actualizado": "Prospecto actualizado", "lead.estado_cambiado": "Cambio de estado",
  "lead.registrado": "Prospecto registrado", "prospeccion.solicitada": "Búsqueda solicitada", "prospecto.nuevo": "Prospecto nuevo", "reporte.diario": "Reporte diario",
  "seguimiento.actualizado": "Seguimiento actualizado", "seguimiento.programado": "Seguimiento programado", "tarea.cerrada": "Tarea cerrada", "respuesta.recibida": "Respuesta recibida",
  "interaccion.registrada": "Interacción registrada", "auth.login": "Inicio de sesión", "auth.fallo": "Intento de acceso fallido" };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
function rateBar(p) { return h("div", { class: "rate" }, h("div", { class: "rate-track" }, h("div", { class: "rate-fill", style: `width:${p || 0}%` })), h("span", {}, p == null ? "—" : `${p}%`)); }
function breakdown(title, g, label = (k) => k) {
  const rows = Object.entries(g).map(([k, x]) => ({ k, total: x.total, ab: (x.A || 0) + (x.B || 0) })).sort((a, b) => b.total - a.total || b.ab - a.ab);
  const row = (r) => h("tr", {}, h("td", { class: "bd-name" }, label(r.k)), h("td", { class: "num" }, r.total), h("td", { class: "num" }, r.ab), h("td", {}, rateBar(pct(r.ab, r.total))));
  const head = h("thead", {}, h("tr", {}, h("th", {}, title), h("th", { class: "num" }, "Total"), h("th", { class: "num" }, "A+B"), h("th", {}, "Calificación")));
  return h("div", { class: "card flat bd" }, rows.length ? h("div", { class: "table-wrap" }, h("table", {}, head, h("tbody", {}, rows.slice(0, 6).map(row))),
      rows.length > 6 ? h("details", { class: "bd-more" }, h("summary", {}, `Ver ${rows.length - 6} más`), h("table", {}, h("tbody", {}, rows.slice(6).map(row)))) : null)
    : emptyState(`Sin datos por ${title.toLowerCase()}`, "Aparecerán cuando haya prospectos registrados."));
}
views.dashboard = async (v) => {
  const [s, r, ls] = await Promise.all([api("/api/summary"), api("/api/reports"), SEARCH_CACHE ? Promise.resolve({ leads: SEARCH_CACHE }) : api("/api/leads").catch(() => ({ leads: [] }))]);
  const k = s.kpis; const names = Object.fromEntries((ls.leads || []).map((L) => [L.lead_id, L.nombre_negocio]));
  // Últimos 7 días contra los 7 anteriores (prospectos registrados por día).
  const today = todayStr(); const dayN = (n) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const sumDays = (from, to) => Object.entries(r.diario || {}).filter(([d]) => d > dayN(to) && d <= dayN(from)).reduce((n, [, x]) => n + x, 0);
  const last7 = sumDays(0, 7), prev7 = sumDays(7, 14), delta = last7 - prev7;
  const goalPct = Math.min(100, pct(s.objetivo.hoy, Math.max(1, s.objetivo.meta)) || 0);
  // Cada cifra explica qué mide y, si tiene lista, se abre en Prospectos con exactamente esos negocios.
  const listHref = (titulo, ids) => `#/prospectos?${new URLSearchParams({ ids: (ids || []).join(","), titulo })}`;
  const tile = (label, value, sub, extra, cls = "", href = null) => h(href ? "a" : "div", { class: `card tile ${cls}${href ? " tile-link" : ""}`, href },
    h("div", { class: "tile-label" }, label), h("div", { class: "tile-value" }, value), extra || null, sub ? h("div", { class: "tile-sub" }, sub) : null, href ? h("div", { class: "tile-more" }, "Ver cuáles →") : null);
  const Ls = s.listas || {};
  // Dónde están hoy los que contestaron (para que «Respondió» no parezca vacío cuando siguen en Primer contacto).
  const repliedWhere = () => { const st = Object.fromEntries((ls.leads || []).map((L) => [L.lead_id, L.estado_pipeline])); const ids = Ls.respondieron || [];
    if (!ids.length) return null; const by = {}; ids.forEach((id) => { const s2 = st[id] || "—"; (by[s2] ||= []).push(id); });
    const stuck = (by.contactado || []).length + (by.pausado || []).length;
    return h("div", { class: "notice replied-where" }, h("strong", {}, `Dónde están hoy los ${ids.length} que contestaron: `),
      Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([s2, xs], i) => [i ? " · " : "", h("a", { href: listHref(`contestaron y están en «${STATE_LABEL[s2] || s2}»`, xs) }, `${xs.length} en ${STATE_LABEL[s2] || s2}`)]),
      stuck ? h("div", {}, `${stuck} contestaron pero siguen en Primer contacto: `, h("a", { href: "#/hoy" }, "pásalos a Respondió desde Hoy"), ".") : null); };
  // Embudo: cada etapa contra la primera (ancho) y contra la anterior (conversión).
  const fun = (r.embudo || []).filter((e) => e.etapa !== "mensaje_borrador"); const top = Math.max(1, fun[0]?.leads || 0);
  const funnel = h("div", { class: "funnel", role: "list" }, h("div", { class: "f-row f-headrow" }, h("span", { class: "f-label" }, "Etapa"), h("span", {}, ""), h("span", { class: "f-n" }, "Llegaron"), h("span", { class: "f-conv" }, "vs. anterior"), h("span", { class: "f-now" }, "Hoy aquí")),
    fun.filter((e, i) => e.leads || !i).map((e) => { const i = fun.indexOf(e); const prev = i ? fun[i - 1].leads : null; const conv = i ? pct(e.leads, prev) : null;
    return h("a", { class: "f-row", role: "listitem", href: e.ids?.length ? listHref(`llegaron a «${STATE_LABEL[e.etapa]}»`, e.ids) : null,
        title: `${e.leads} prospectos llegaron alguna vez a «${STATE_LABEL[e.etapa]}»; ${e.hoy ?? 0} siguen ahí hoy.` }, h("span", { class: "f-label" }, STATE_LABEL[e.etapa] || e.etapa),
      h("div", { class: "f-track" }, h("div", { class: `f-bar ${e.leads ? "" : "zero"}`, style: `width:${Math.max(e.leads ? 2 : 0, (100 * e.leads) / top)}%` })),
      h("span", { class: "f-n" }, e.leads), h("span", { class: "f-conv" }, conv == null ? "" : prev ? `${conv}%` : "—"), h("span", { class: "f-now" }, e.hoy ?? "")); }));
  const maxAct = Math.max(1, ...s.actividad.map((a) => a.eventos));
  const topTxt = (a) => (a.top || []).map(([ev, n]) => `${(EVENTO[ev] || ev.replace(/[._]/g, " ")).toLowerCase()} (${n})`).join(", ") || "sin detalle";
  const peak = s.actividad.reduce((m, a) => (a.eventos > (m?.eventos || 0) ? a : m), null);
  const weeks = Object.entries(r.semanal || {}).slice(-8); const maxW = Math.max(1, ...weeks.map(([, n]) => n));
  const conf = r.calidad_evidencia || {}; const totC = (conf.alta || 0) + (conf.media || 0) + (conf.baja || 0);
  const nf = Object.entries(r.campos_no_encontrados || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  // Mismo código de color que en todo el panel: ámbar = te toca actuar; gris = nada pendiente.
  const attention = [["Mensajes por aprobar", k.pendientes_aprobacion, "#/mensajes", "todo"], ["Aprobados por enviar", s.por_estado.aprobado || 0, "#/prospectos?vista=enviar", "todo"],
    ["Candidatos en revisión", k.en_revision, "#/investigacion", "todo"]];
  v.append(
    h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Rendimiento"), h("p", {}, "Datos en vivo del CRM y de la auditoría.")),
      h("button", { class: "btn", onclick: async () => { try { const x = await api("/api/export", {}); toast(`Exportado: ${x.resultado.exportado}`, "ok"); } catch (e) { toast(e.message, "bad"); } } }, "Exportar CRM")),
    h("div", { class: "tiles" },
      tile("Meta del día", h("span", {}, s.objetivo.hoy, h("small", {}, ` / ${s.objetivo.meta}`)), `Mensajes enviados hoy${s.objetivo_calificados ? ` · calificados (A+B) hoy: ${s.objetivo_calificados.hoy} de ${s.objetivo_calificados.meta}` : ""}`,
        h("div", { class: "meter", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(s.objetivo.meta), "aria-valuenow": String(s.objetivo.hoy), "aria-label": "Mensajes enviados hoy" }, h("div", { class: "meter-fill", style: `width:${goalPct}%` })), "lead"),
      tile("Registrados, últimos 7 días", last7, prev7 || last7 ? h("span", {}, h("span", { class: delta > 0 ? "up" : delta < 0 ? "down" : "" }, delta > 0 ? `↑ ${delta} más` : delta < 0 ? `↓ ${-delta} menos` : "Igual"), " ", `que los 7 días anteriores (${prev7})`) : "Sin registros en las últimas dos semanas"),
      tile("Tasa de respuesta", k.tasa_respuesta != null ? `${k.tasa_respuesta}%` : "—", k.contactados ? `${k.respuestas} de ${k.contactados} prospectos contactados contestaron${(Ls.bajas || []).length ? `; aparte, ${Ls.bajas.length} pidi${Ls.bajas.length === 1 ? "ó" : "eron"} la baja` : ""}` : "Aún no hay contactos registrados",
        null, "", Ls.respondieron?.length ? listHref("contestaron", Ls.respondieron) : null),
      tile("Contactados", k.contactados, "Prospectos a los que ya se les mandó el primer mensaje", null, "", Ls.contactados?.length ? listHref("contactados", Ls.contactados) : null),
      tile("Reuniones y cierres", h("span", {}, k.reuniones, " ", h("small", {}, k.reuniones === 1 ? "reunión" : "reuniones")), `${k.ganados} cliente${k.ganados === 1 ? "" : "s"} cerrado${k.ganados === 1 ? "" : "s"}${k.tasa_conversion != null ? ` · ${k.tasa_conversion}% de los contactados` : ""}`,
        null, "", Ls.reuniones?.length ? listHref("con reunión", Ls.reuniones) : null)),
    h("div", { class: "grid perf-main" },
      h("div", { class: "card" }, h("div", { class: "card-head" }, h("h2", {}, "Conversión por etapa"), h("span", { class: "faint" }, "«Llegaron» cuenta a todos los que pasaron alguna vez por la etapa; «Hoy aquí», a los que siguen en ella. Haz clic en una etapa para ver quiénes son.")),
        fun.length && top ? funnel : emptyState("Sin datos de embudo", "El embudo se llena a medida que los prospectos avanzan."),
        fun.some((e, i) => i && !e.leads) ? h("p", { class: "f-zero" }, h("strong", {}, "Todavía en 0: "), fun.filter((e, i) => i && !e.leads).map((e) => STATE_LABEL[e.etapa] || e.etapa).join(" · "), ". Aparecen arriba en cuanto un prospecto llegue.") : null,
        repliedWhere()),
      h("div", { class: "stack" },
        h("div", { class: "card" }, h("div", { class: "card-head" }, h("h2", {}, "Requiere atención"), h("span", { class: "legend-bar" }, h("span", { class: "state todo" }, "te toca"), h("span", { class: "state final" }, "nada pendiente"))), h("div", { class: "attn" }, attention.map(([label, n, href]) =>
          h("a", { class: `attn-row ${n ? "" : "zero"}`, href }, h("span", { class: `state ${n ? "todo" : "final"}`, "aria-hidden": "true" }), h("span", { class: "attn-label" }, label), h("strong", {}, n || 0))))),
        h("div", { class: "card" }, h("h2", {}, "Dónde están hoy"), h("p", { class: "faint" }, `Los ${k.registrados} prospectos según su etapa actual.`),
          h("div", {}, Object.entries(s.por_estado).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([st, n]) => h("a", { class: "hbar-link", href: `#/prospectos?estado=${st}` }, hbar(STATE_LABEL[st] || st, n, k.registrados))))))),
    h("div", { class: "grid perf-act" },
      h("div", { class: "card" }, h("div", { class: "card-head" }, h("h2", {}, "Actividad, últimos 14 días"),
          h("div", { class: "legend" }, h("span", {}, h("i", { class: "lg ev" }), "Acciones en el CRM"), h("span", {}, h("i", { class: "lg ca" }), "Prospectos calificados registrados"))),
        h("div", { class: "bars", role: "img", "aria-label": `Actividad de 14 días: ${s.actividad.reduce((n, a) => n + a.eventos, 0)} eventos y ${s.actividad.reduce((n, a) => n + a.calificados, 0)} calificados` },
          s.actividad.map((a) => h("div", { class: "bar", title: `${prettyDate(a.dia)}: ${a.eventos} acciones (${topTxt(a)}), ${a.calificados} calificados`, style: `height:${(100 * a.eventos) / maxAct}%` },
            h("span", { style: `height:${a.eventos ? (100 * a.calificados) / a.eventos : 0}%` })))),
        h("div", { class: "bars-x" }, s.actividad.map((a) => h("span", {}, a.dia.slice(8)))),
        peak && peak.eventos ? h("p", { class: "faint peak-note" }, h("strong", {}, `Día con más actividad: ${prettyDate(peak.dia)}`), ` — ${peak.eventos} acciones, sobre todo ${topTxt(peak)}${peak.calificados ? `; ${peak.calificados} calificados registrados` : ""}. Pasa el cursor por cada barra para ver su detalle.`) : null),
      h("div", { class: "card" }, h("h2", {}, "Prospectos registrados por semana"), weeks.length ? weeks.map(([w, n]) => hbar(w.replace(/^\d{4}-S/, "Semana "), n, maxW)) : emptyState("Sin registros", "Aún no hay prospectos registrados."))),
    h("div", { class: "section-head" }, h("h2", {}, "Dónde prospectar"), h("span", { class: "faint" }, "Qué nichos, ciudades y fuentes dan más prospectos A y B")),
    h("div", { class: "grid cols-3" }, breakdown("Nicho", r.por_nicho, (x) => NICHO[x] || x), breakdown("Ciudad", r.por_ciudad), breakdown("Fuente", r.por_fuente, (x) => ({ sitio_web: "Su sitio web", doctoralia: "Doctoralia", seccion_amarilla: "Sección Amarilla", instagram: "Instagram", facebook: "Facebook",
      google_maps: "Google Maps", denue: "DENUE (INEGI)", osm: "OpenStreetMap", meta_ads: "Anuncios de Meta", manual: "Alta manual", csv: "Importación CSV" }[x] || x))),
    h("div", { class: "grid cols-2 perf-bottom" },
      h("div", { class: "card" }, h("h2", {}, "Calidad de investigación"),
        totC ? [h("div", { class: "stackbar", role: "img", "aria-label": `Evidencias: ${conf.alta || 0} alta, ${conf.media || 0} media, ${conf.baja || 0} baja` },
            ["alta", "media", "baja"].map((c) => conf[c] ? h("span", { class: `sb-${c}`, style: `width:${(100 * conf[c]) / totC}%` }) : null)),
          h("div", { class: "legend" }, [["alta", "vistos en navegador"], ["media", "leídos automáticamente"], ["baja", "solo en buscador"]].map(([c, l]) => h("span", {}, h("i", { class: `lg sb-${c}` }), `${conf[c] || 0} ${l}`)))]
          : h("p", { class: "muted" }, "Sin evidencias estructuradas registradas todavía."),
        nf.length ? [h("h3", { style: "margin-top:16px" }, "Datos que más seguido no se encuentran publicados"), nf.map(([c, n]) => hbar(CAMPO[c] || c, n, Math.max(...nf.map((x) => x[1]))))] : null,
        h("p", { class: "faint", style: "font-size:12px;margin:12px 0 0" }, [r.revision ? `Revisión: ${r.revision.pendientes} pendientes · ${r.revision.rechazados} rechazados.` : "", r.tiempo_investigacion || ""].filter(Boolean).join(" "))),
      h("div", { class: "card" }, h("h2", {}, "Actividad reciente"),
        s.recientes.length ? h("ul", { class: "timeline" }, s.recientes.slice(0, 8).map((e) => h("li", {}, h("div", {}, h("strong", {}, EVENTO[e.evento] || e.evento.replace(/[._]/g, " ")),
          e.entidad ? [" · ", names[e.entidad] ? h("a", { href: `#/prospectos/${e.entidad}` }, names[e.entidad]) : h("span", { class: "muted" }, e.entidad)] : null),
          h("div", { class: "when" }, `${fmtDT(e.ts)} · ${e.actor}`)))) : emptyState("Sin eventos todavía", "Cada acción en el CRM queda registrada aquí."))));
};
// «Reportes» quedó dentro de Rendimiento; la ruta vieja sigue funcionando.
views.reportes = async (v, p, q) => { replaceHash("#/dashboard"); return views.dashboard(v, p, q); };

// Qué funciona y qué falta, en palabras, con la forma de arreglar cada cosa (los secretos los carga una persona, nunca el CRM).
const INTEG_HELP = [
  [/^CRM/, "El CRM", "Guarda prospectos, mensajes y seguimientos.", null],
  [/DENUE/, "Directorio DENUE (INEGI)", "Sirve para buscar negocios nuevos desde «Buscar negocios».",
    "1. Saca el token gratis en el sitio de INEGI (sección DENUE, «API»).\n2. En la app Terminal corre:\ncd ~/Desktop/web-wizards-sales/cloudflare && npx wrangler secret put DENUE_TOKEN\n3. Pega el token cuando te lo pida. No lo pegues en el chat ni en archivos."],
  [/Motor research/, "Motor de investigación local", "Apagado a propósito: la red está desactivada salvo autorización.", null, "off"],
  [/Investigador/, "Investigador del Mac", "Revisa los sitios de los negocios que encuentra «Buscar negocios».",
    "1. En la app Terminal: cd ~/Desktop/web-wizards-sales/cloudflare && npx wrangler secret put WORKER_TOKEN\n2. Deja corriendo en el Mac: cd ~/Desktop/web-wizards-sales && bin/ww investigator"],
  [/n8n|Eventos para n8n/, "Automatizaciones (n8n)", "Opcional: avisos y tareas automáticas. No envía mensajes.", "Es opcional. Si lo quieres, pídeselo a Claude en la terminal y te guía paso a paso."],
  [/Cloudflare Access/, "Doble candado de acceso (Cloudflare Access)", "Opcional, recomendado: pide un código extra para entrar al CRM.", "Los pasos están en docs/DESPLIEGUE.md. Pídele a Claude que te acompañe."],
  [/Google Places/, "Google Places", "De pago. Daría reseñas y fichas de Google automáticamente.", "Tiene costo: solo se conecta si tú lo autorizas expresamente."],
  [/WhatsApp|email saliente/, "Envío automático de WhatsApp y correo", "Apagado a propósito: los mensajes los mandas tú desde tu cuenta.", null, "off"],
  [/subagente/, "Investigación con Claude", "Claude investiga negocios desde la terminal.", null],
  [/Playwright/, "Navegador para capturas", "Lo usa Claude para confirmar hallazgos y tomar capturas.", null, "opt"],
];
function integStatus(i) {
  const help = INTEG_HELP.find(([re]) => re.test(i.nombre)) || [null, i.nombre, i.requiere || "", null];
  const tone = /^activo|habilitado|verificado/.test(i.estado) ? "ok" : help[4] ? help[4] : /prohibido/.test(i.estado) ? "off"
    : /opcional|recomendado|n8n|Access|Places/i.test(help[1] + help[2]) ? "opt" : "bad";
  const label = { ok: "Funciona", off: "Apagado a propósito", opt: "Opcional, sin conectar", bad: "Falta conectar" }[tone];
  return { name: help[1], what: help[2], fix: help[3], tone, label, raw: i };
}
views.configuracion = async (v) => {
  const c = await api("/api/config"); const cfg = c.config; const reload = () => route();
  const save = async (patch) => { try { await api("/api/config", patch); toast("Guardado.", "ok"); reload(); } catch (e) { toast(e.message, "bad"); } };
  const st = c.integraciones.map(integStatus).filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i).sort((a, b) => ["bad", "ok", "opt", "off"].indexOf(a.tone) - ["bad", "ok", "opt", "off"].indexOf(b.tone));
  const missing = st.filter((x) => x.tone === "bad").length;
  const howTo = (x) => modal({ title: `Cómo conectar: ${x.name}`, text: x.fix, confirm: "Entendido" });
  const status = h("div", { class: "card cfg-status" },
    h("div", { class: "card-head" }, h("h2", {}, "Qué funciona y qué falta"), h("span", { class: `badge ${missing ? "warn" : "ok"}` }, missing ? `Faltan ${missing}` : "Todo lo necesario funciona")),
    h("ul", { class: "cfg-list" }, st.map((x) => h("li", { class: `chk ${x.tone === "ok" ? "ok" : x.tone === "bad" ? "bad" : "todo"}` },
      h("span", { class: "chk-i" }, x.tone === "ok" ? "✓" : x.tone === "bad" ? "✕" : "–"),
      h("div", { class: "cfg-item" }, h("div", {}, h("strong", {}, x.name), h("span", { class: "faint" }, ` · ${x.label}`)), h("small", { class: "muted" }, x.what)),
      x.fix && x.tone !== "ok" ? h("button", { class: `btn sm ${x.tone === "bad" ? "primary" : ""}`, onclick: () => howTo(x) }, "Cómo arreglarlo") : null))));
  const policyTabs = h("div", { class: "tabs" }); const policyPane = h("div");
  const names = { "opt-out": "Bajas", consent: "Consentimiento", "contact-cadence": "Cadencias y límites" };
  Object.keys(c.politicas).forEach((k, i) => policyTabs.append(h("button", { class: i === 0 ? "active" : "", onclick: (e) => { [...policyTabs.children].forEach((b) => b.classList.toggle("active", b === e.target)); policyPane.replaceChildren(md(c.politicas[k])); } }, names[k] || k)));
  policyPane.append(md(c.politicas["opt-out"]));
  const cl = c.puntuacion.clasificacion;
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Configuración"), h("p", {}, "Tus metas y lo que está conectado. Las reglas y políticas solo se leen aquí; se cambian con Claude y tu aprobación."))),
    status,
    h("h2", { class: "section-title" }, "Metas y mercado"),
    h("div", { class: "grid cols-3" },
      h("div", { class: "card" }, h("h3", {}, "Metas diarias"),
        h("p", { class: "faint" }, "Meta del día: mensajes enviados (iniciales y seguimientos). Es la que ves en Hoy, Aprobar mensajes, Rendimiento y el menú."),
        h("div", { class: "row" }, h("input", { class: "input", type: "number", min: 1, max: 500, value: cfg.objetivo_diario_envios || cfg.objetivo_diario_calificados, id: "goal-env", style: "width:110px", "aria-label": "Mensajes por día" }),
          h("button", { class: "btn primary", onclick: () => save({ objetivo_diario_envios: +$("#goal-env").value }) }, "Guardar")),
        h("p", { class: "faint fu-gap" }, "Prospectos calificados (A o B) por día que se buscan en la investigación."),
        h("div", { class: "row" }, h("input", { class: "input", type: "number", min: 1, max: 500, value: cfg.objetivo_diario_calificados, id: "goal", style: "width:110px", "aria-label": "Calificados por día" }),
          h("button", { class: "btn", onclick: () => save({ objetivo_diario_calificados: +$("#goal").value }) }, "Guardar"))),
      h("div", { class: "card" }, h("h3", {}, "Nichos"), h("p", { class: "faint" }, "En qué tipo de negocios buscar, por prioridad."), cfg.nichos.map((n, i) => h("label", { class: "check", style: "margin:6px 0" }, h("input", { type: "checkbox", checked: n.activo, onchange: (e) => { cfg.nichos[i].activo = e.target.checked; save({ nichos: cfg.nichos }); } }),
        h("span", {}, h("strong", {}, `${n.prioridad}. ${n.nombre}`), h("br"), h("span", { class: "faint", style: "font-size:12px" }, n.motivo))))),
      h("div", { class: "card" }, h("h3", {}, "Ciudades"), h("p", { class: "faint" }, "Dónde buscar."), cfg.ciudades.map((n, i) => h("label", { class: "check", style: "margin:6px 0" }, h("input", { type: "checkbox", checked: n.activa, onchange: (e) => { cfg.ciudades[i].activa = e.target.checked; save({ ciudades: cfg.ciudades }); } }), `${n.nombre}, ${n.estado_mx}`)),
        h("button", { class: "btn sm", style: "margin-top:8px", onclick: async () => { const r = await modal({ title: "Añadir ciudad", fields: [{ name: "nombre", label: "Ciudad", required: true }, { name: "estado", label: "Estado", required: true }], confirm: "Añadir" });
          if (r) save({ ciudades: [...cfg.ciudades, { nombre: r.nombre, estado_mx: r.estado, activa: true }] }); } }, "+ Añadir ciudad"))),
    h("h2", { class: "section-title" }, "Cómo se califica un prospecto"),
    h("div", { class: "card" },
      h("p", {}, h("strong", {}, "Clase A: "), `${cl.A.total_min} puntos o más, con al menos ${cl.A.senales_min} problemas detectados y un contacto verificado. `,
        h("strong", {}, "Clase B: "), `${cl.B.total_min} puntos o más y al menos ${cl.B.senales_min} problema detectado. `,
        h("strong", {}, "Clase C: "), `de ${cl.descartado_si_total_menor_a} a ${cl.B.total_min - 1} puntos (o sin los problemas mínimos de B): se guarda como referencia, pero no lleva mensaje. `,
        h("span", { class: "muted" }, `Con menos de ${cl.descartado_si_total_menor_a} puntos se descarta.`)),
      h("details", {}, h("summary", {}, "Cuántos puntos da cada problema"),
        h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Problema"), h("th", {}, "Puntos"))),
          h("tbody", {}, Object.entries(c.puntuacion.senales).sort((a, b) => b[1] - a[1]).map(([k, n]) => h("tr", {}, h("td", {}, SENAL[k] || k), h("td", { class: "num" }, n)))))))),
    h("h2", { class: "section-title" }, "Reglas y textos de referencia"),
    h("details", { class: "card" }, h("summary", {}, h("strong", {}, "Días sin contacto"), h("span", { class: "faint" }, " · además de todos los domingos")),
      c.dias_inhabiles.map((d) => h("div", { class: "row", style: "font-size:13px;margin:4px 0" }, h("span", {}, prettyDate(d.fecha)), h("span", { class: "muted" }, d.motivo)))),
    h("details", { class: "card fu-gap" }, h("summary", {}, h("strong", {}, "Envíos y respuestas automáticas"), h("span", { class: "faint" }, ` · ${c.reglas_aprobacion.filter((r) => r.estado === "activa").length ? "hay reglas activas" : "todas apagadas: tú apruebas y envías cada mensaje"}`)),
      c.reglas_aprobacion.map((r) => h("div", { class: "row", style: "margin:6px 0" }, h("span", { class: `badge ${r.estado === "activa" ? "ok" : "neutral"}` }, r.estado === "activa" ? "Encendida" : "Apagada"), h("span", { class: "muted", style: "font-size:13px" }, r.accion)))),
    h("details", { class: "card fu-gap" }, h("summary", {}, h("strong", {}, "Políticas (texto legal)"), h("span", { class: "faint" }, " · bajas, consentimiento y cadencias")), policyTabs, policyPane),
    h("details", { class: "card fu-gap" }, h("summary", {}, h("strong", {}, "Detalles técnicos"), h("span", { class: "faint" }, " · integraciones y variables de entorno")),
      c.integraciones.map((i) => h("div", { style: "margin:8px 0" }, h("div", { class: "row" }, h("span", { class: "badge neutral" }, i.estado), h("strong", { style: "font-size:13px" }, i.nombre)), i.requiere ? h("div", { class: "faint", style: "font-size:12px" }, i.requiere) : null)),
      c.variables_entorno ? [h("h3", { style: "margin-top:14px" }, "Variables de entorno"), Object.entries(c.variables_entorno).map(([k, on]) => h("div", { class: "row mono" }, h("span", { class: `badge ${on ? "ok" : "neutral"}` }, on ? "definida" : "vacía"), k))] : null,
      c.automatizaciones ? h("p", { class: "faint", style: "font-size:12px" }, `Envíos automáticos: ${c.automatizaciones.envios_automaticos}. n8n: ${c.automatizaciones.n8n}.`) : null));
};

views.prospeccion = async (v) => {
  const p = await api("/api/prospecting"); const reload = () => route();
  const NICHOS = [["dentista", "Clínica dental"], ["clinica", "Consultorio médico"], ["estetica_spa", "Estética / spa"], ["veterinaria", "Veterinaria"]];
  // Qué fuentes funcionan de verdad. El investigador cuenta como vivo si tomó un trabajo en las últimas 2 horas.
  const vivo = p.investigador_visto && Date.now() - Date.parse(p.investigador_visto) < 2 * 3600e3;
  const src = {
    denue: p.denue ? { ok: true, txt: "DENUE (INEGI): conectado." }
      : { ok: false, txt: "DENUE (INEGI): sin conectar. Falta la clave gratuita de INEGI para buscar en su directorio.", fix: INTEG_HELP.find(([re]) => re.test("DENUE"))[3] },
    osm: !p.investigador ? { ok: false, txt: "OpenStreetMap: sin conectar. Falta encender el investigador del Mac.", fix: INTEG_HELP.find(([re]) => re.test("Investigador"))[3] }
      : vivo ? { ok: true, txt: "OpenStreetMap: conectado; el investigador del Mac está trabajando." }
      : { ok: true, warn: true, txt: `OpenStreetMap: conectado, pero el investigador del Mac no ha trabajado ${p.investigador_visto ? `desde ${relDate(p.investigador_visto)}` : "nunca"}.`, fix: "Abre la app Terminal y corre:\ncd ~/Desktop/web-wizards-sales && bin/ww investigator\n\nDéjala abierta: el investigador sigue solo donde se quedó." },
  };
  const usable = ["denue", "osm"].filter((k) => src[k].ok);
  const status = h("div", { class: "card src-status" }, h("h3", {}, "¿Qué fuentes funcionan?"),
    h("ul", {}, Object.values(src).map((s) => h("li", { class: `chk ${s.ok && !s.warn ? "ok" : s.ok ? "warn" : "bad"}` }, h("span", { class: "chk-i" }, s.ok && !s.warn ? "✓" : s.ok ? "!" : "✕"),
      h("div", { class: "cfg-item" }, s.txt), s.fix ? h("button", { class: `btn sm ${s.ok ? "" : "primary"}`, onclick: () => modal({ title: "Cómo arreglarlo", text: s.fix, confirm: "Entendido" }) }, "Cómo arreglarlo") : null))),
    !usable.length ? h("div", { class: "notice warn" }, h("strong", {}, "Por ahora no se puede buscar desde aquí: "), "no hay ninguna fuente conectada. Mientras tanto, pídele a Claude en la terminal, por ejemplo: «busca 10 dentistas en Puebla». Así se han conseguido todos tus prospectos hasta hoy.") : null);
  const form = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault(); const f = e.target;
    const clases = ["A", "B", "C"].filter((c) => f[`c${c}`].checked);
    const fuentes = usable.filter((s) => f[`f_${s}`]?.checked);
    if (!fuentes.length) return toast("Elige al menos una fuente conectada.", "bad");
    const ok = await modal({ title: "Iniciar búsqueda", text: `Se buscarán negocios en ${fuentes.map((x) => (x === "denue" ? "DENUE" : "OpenStreetMap")).join(" y ")}, se quitan duplicados y bajas, y el investigador revisa los sitios. Todo queda en Investigación para que tú lo revises: nada se registra ni se envía solo.`, confirm: "Iniciar" });
    if (!ok) return;
    try { const r = await api("/api/prospecting", { nicho: f.nicho.value, estado_mx: f.estado.value, municipio: f.municipio.value, cantidad: +f.cantidad.value,
      criterios: { clases, puntaje_min: +f.min.value, solo_con_sitio: f.sitio.checked }, fuentes });
      toast(`Búsqueda #${r.resultado.id} iniciada.`, "ok"); reload(); } catch (err) { toast(err.message, "bad"); }
  } },
    h("h2", {}, "Nueva búsqueda"),
    h("div", { class: "grid cols-3" },
      h("label", {}, "Nicho", h("select", { class: "input", name: "nicho", style: "width:100%" }, NICHOS.map(([v2, l]) => h("option", { value: v2 }, l)))),
      h("label", {}, "Estado", h("input", { class: "input", name: "estado", value: "Puebla", required: true, style: "width:100%" })),
      h("label", {}, "Municipio o ciudad", h("input", { class: "input", name: "municipio", value: "Puebla", style: "width:100%" }))),
    h("div", { class: "grid cols-3", style: "margin-top:10px" },
      h("label", {}, "¿Cuántos calificados quieres?", h("input", { class: "input", name: "cantidad", type: "number", min: 1, max: 200, value: 30, style: "width:100%" })),
      h("label", {}, "Puntaje mínimo", h("input", { class: "input", name: "min", type: "number", min: 0, max: 100, value: 50, style: "width:100%" })),
      h("div", {}, h("div", { class: "muted", style: "font-size:12px" }, "Clases aceptadas"), ["A", "B", "C"].map((c) => h("label", { class: "check", style: "display:inline-flex;margin-right:10px" }, h("input", { type: "checkbox", name: `c${c}`, checked: c !== "C" }), c)))),
    h("div", { class: "row", style: "margin-top:10px" },
      h("label", { class: `check ${src.denue.ok ? "" : "off"}` }, h("input", { type: "checkbox", name: "f_denue", checked: src.denue.ok, disabled: !src.denue.ok }), src.denue.ok ? "DENUE (INEGI)" : "DENUE (sin conectar)"),
      h("label", { class: `check ${src.osm.ok ? "" : "off"}` }, h("input", { type: "checkbox", name: "f_osm", checked: src.osm.ok, disabled: !src.osm.ok }), src.osm.ok ? "OpenStreetMap" : "OpenStreetMap (sin conectar)"),
      h("label", { class: "check" }, h("input", { type: "checkbox", name: "sitio" }), "Solo negocios con sitio web")),
    h("div", { class: "row", style: "margin-top:14px;justify-content:flex-end" },
      h("button", { class: "btn primary", type: "submit", disabled: !usable.length, title: usable.length ? "" : "No hay fuentes conectadas" }, usable.length ? "Iniciar búsqueda" : "Sin fuentes conectadas")));
  // Estado real de cada búsqueda.
  const reqState = (r) => {
    const pend = (r.trabajos.pendiente || 0) + (r.trabajos.en_proceso || 0);
    const usedDenue = (r.fuentes || []).includes("denue"), usedOsm = (r.fuentes || []).includes("osm");
    if (r.estado === "completada") return ["ok", "Terminada"];
    if (r.estado === "fallida" || /error|fall/i.test(r.mensaje || "")) return ["bad", "Falló", humanize(r.mensaje || ""), "Revisa qué falta arriba en «¿Qué fuentes funcionan?» y lanza una búsqueda nueva."];
    if (pend && !p.investigador) return ["bad", "Detenida", `Tiene ${pend} negocio(s) esperando revisión, pero el investigador del Mac no está conectado (falta WORKER_TOKEN).`, src.osm.fix];
    if (pend && !vivo) return ["bad", "Detenida", `Tiene ${pend} negocio(s) esperando revisión y el investigador del Mac no está corriendo.`, "Abre la app Terminal y corre:\ncd ~/Desktop/web-wizards-sales && bin/ww investigator\n\nContinúa sola donde se quedó."];
    if (!r.encontrados && daysSince(r.creado_en) >= 1) return ["bad", "Sin resultados", usedDenue && !p.denue ? "Se pidió buscar en DENUE, pero DENUE no tiene token, así que no devolvió nada." : usedOsm && !p.investigador ? "OpenStreetMap necesita el investigador del Mac, que no está conectado." : "Las fuentes no encontraron negocios con esos filtros.",
      usedDenue && !p.denue ? src.denue.fix : "Prueba otra ciudad o nicho, o pídele a Claude en la terminal: «busca 10 dentistas en Puebla»."];
    return ["info", "Buscando"];
  };
  const fuenteTxt = (fs) => (fs || []).map((x) => (x === "denue" ? "DENUE" : x === "osm" ? "OpenStreetMap" : x)).join(" y ") || "sin fuente";
  v.append(h("div", { class: "page-head" }, h("div", {}, h("h1", {}, "Buscar negocios"), h("p", {}, "Busca negocios nuevos en directorios públicos. Lo que encuentre queda en Investigación para que lo revises."))),
    status, usable.length ? form : null,
    h("h2", { style: "margin-top:24px" }, "Búsquedas"),
    p.solicitudes.length ? h("div", { class: "stack" }, p.solicitudes.map((r) => { const [tone, label] = reqState(r); const pct = Math.min(100, Math.round((100 * (r.calificados || 0)) / Math.max(1, r.cantidad || 1)));
      const [, , why, fix] = reqState(r);
      return h("div", { class: "card req" },
        h("div", { class: "row", style: "justify-content:space-between" }, h("div", {}, h("strong", {}, `${NICHOS.find((n) => n[0] === r.nicho)?.[1] || r.nicho} en ${r.municipio || r.estado_mx}`), " ", h("span", { class: `badge ${tone}` }, label)),
          h("span", { class: "faint" }, `Iniciada ${relDate(r.creado_en)} por ${r.creado_por}`)),
        h("p", { class: "faint", style: "margin:6px 0" }, `Qué se buscó: hasta ${r.cantidad} calificados, puntaje mínimo ${r.criterios?.puntaje_min ?? "—"}, clases ${(r.criterios?.clases || []).join(", ") || "—"}, en ${fuenteTxt(r.fuentes)}.`),
        h("div", { class: "meter", role: "progressbar", "aria-valuenow": String(pct), "aria-valuemin": "0", "aria-valuemax": "100", "aria-label": "Avance" }, h("div", { class: "meter-fill", style: `width:${pct}%` })),
        h("p", { style: "margin:8px 0 0" }, `${r.encontrados || 0} encontrados · ${r.duplicados || 0} ya estaban · ${r.investigados || 0} revisados · ${r.calificados || 0} calificados de ${r.cantidad} · ${r.en_revision || 0} esperando tu revisión`),
        why ? h("div", { class: "notice bad", style: "margin-top:8px" }, h("strong", {}, "Por qué: "), why, fix ? h("div", { class: "fix-row" }, h("button", { class: "btn sm", onclick: () => modal({ title: "Cómo retomarla", text: fix, confirm: "Entendido" }) }, "Cómo arreglarlo")) : null)
          : r.mensaje ? h("p", { class: "faint", style: "margin:6px 0 0;font-size:13px" }, humanize(r.mensaje)) : null); }))
      : h("div", { class: "card empty" }, "Todavía no hay búsquedas."));
};

// ---------------------------------------------------------------- router
const LOADING = { hoy: "Cargando tu día…", prospeccion: "Cargando tus búsquedas…", dashboard: "Cargando tus números…", prospectos: "Cargando tus prospectos…", pipeline: "Cargando el pipeline…",
  investigacion: "Cargando los candidatos…", mensajes: "Cargando tus mensajes…", seguimientos: "Cargando tus seguimientos…", reportes: "Cargando tus números…", configuracion: "Cargando la configuración…" };
// Numeración tipo sistema en la barra superior («01 / HOY»), en el orden del menú.
const VIEW_N = { hoy: "01", mensajes: "02", seguimientos: "03", prospectos: "04", pipeline: "05", investigacion: "06", prospeccion: "07", dashboard: "08", reportes: "08", configuracion: "09" };
const TITLES = { hoy: "Hoy", prospeccion: "Buscar negocios", dashboard: "Rendimiento", prospectos: "Prospectos", pipeline: "Pipeline", investigacion: "Investigación", mensajes: "Aprobar mensajes", seguimientos: "Seguimientos", reportes: "Rendimiento", configuracion: "Configuración" };
let LAST_ROUTE = "", VIEW_KEYDOWN = null;  // atajos de la vista activa; se limpian al cambiar de pantalla
function setMenu(open) {
  $("#sidebar").classList.toggle("open", open); $("#scrim").hidden = !open;
  $("#menu-btn").setAttribute("aria-expanded", String(open));
}
async function route() {
  const [pathPart, qs = ""] = location.hash.replace(/^#\/?/, "#/").split("?");
  const [, name = "hoy", param] = (pathPart.match(/^#\/([^/]*)\/?(.*)$/) || []);
  const key = views[name] ? name : "hoy";
  const navKey = key === "reportes" ? "dashboard" : key;
  document.querySelectorAll("#nav a").forEach((a) => { const on = a.dataset.route === navKey; a.classList.toggle("active", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  $("#page-title").textContent = TITLES[key]; $("#page-title").dataset.n = VIEW_N[key] || ""; document.title = `${TITLES[key]} · Web Wizards Sales OS`; setMenu(false);
  const changed = location.hash !== LAST_ROUTE; LAST_ROUTE = location.hash; VIEW_KEYDOWN = null; ON_RESIZE = null;
  const v = $("#view"); const label = param && key === "prospectos" ? "Cargando la ficha…" : LOADING[key]; const sk = skeleton(label); v.replaceChildren(sk);
  // Si tarda más de lo normal, lo dice (y ofrece reintentar) en vez de quedarse en el esqueleto.
  const slow = setTimeout(() => { const l = sk.querySelector(".sk-label"); if (l && sk.parentNode) { l.textContent = `${label.replace(/…$/, "")} está tardando más de lo normal. Sigue cargando…`; l.classList.add("sk-slow");
    l.append(" ", h("button", { class: "btn sm", onclick: route }, "Reintentar")); } }, 6000);
  try {
    const box = h("div"); const add = box.append.bind(box);
    box.append = (...kids) => add(...kids.flat(Infinity).filter((x) => x != null && x !== false));  // nunca "null" en pantalla
    await views[key](box, param ? decodeURIComponent(param) : null, new URLSearchParams(qs)); v.replaceChildren(box);
    // Al cambiar de pantalla, el foco va al título (lectores de pantalla y teclado); en recargas de la misma vista no se mueve.
    if (changed) { const h1 = v.querySelector("h1"); if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); } window.scrollTo(0, 0); }
  }
  catch (e) { v.replaceChildren(h("div", { class: "card" }, h("h2", {}, "No se pudo cargar esta sección"), h("p", { class: "muted" }, e.message), h("button", { class: "btn", onclick: route }, "Reintentar"))); }
  finally { clearTimeout(slow); }
  refreshCounts();
}

// ---------------------------------------------------------------- búsqueda global ( / o Ctrl/⌘ K )
let SEARCH_CACHE = null, SEARCH_AT = 0;
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
async function openSearch() {
  if ($("#palette")) return;
  const opener = document.activeElement;
  const input = h("input", { class: "palette-input", id: "palette-q", type: "search", placeholder: "Nombre, ciudad, teléfono, WhatsApp, correo o ID…", autocomplete: "off",
    role: "combobox", "aria-expanded": "true", "aria-controls": "palette-list", "aria-label": "Buscar prospecto" });
  const list = h("ul", { class: "palette-list", id: "palette-list", role: "listbox", "aria-label": "Resultados" });
  const status = h("div", { class: "palette-foot" }, "Cargando prospectos…");
  const back = h("div", { class: "modal-back palette-back", id: "palette", onclick: (e) => e.target === back && close() },
    h("div", { class: "palette", role: "dialog", "aria-modal": "true", "aria-label": "Buscar prospecto" },
      h("div", { class: "palette-head" }, icon("search"), input, h("kbd", {}, "Esc")), list, status));
  let items = [], sel = 0;
  function close() { back.remove(); document.removeEventListener("keydown", onKey, true); if (opener?.focus) opener.focus(); }
  function go(i) { const it = items[i]; if (!it) return; close(); location.hash = it.href; }
  function paint() {
    list.replaceChildren(...items.map((it, i) => h("li", { role: "option", id: `pal-${i}`, "aria-selected": String(i === sel), class: i === sel ? "on" : "",
      onmousemove: () => { if (sel !== i) { sel = i; paint(); } }, onclick: () => go(i) },
      it.badge || h("span", { class: "pal-ico" }, icon(it.icon || "arrow")), h("span", { class: "pal-main" }, h("strong", {}, it.title), it.sub ? h("small", {}, it.sub) : null),
      it.right ? h("span", { class: "pal-right" }, it.right) : null)));
    input.setAttribute("aria-activedescendant", items[sel] ? `pal-${sel}` : "");
    list.querySelector(".on")?.scrollIntoView?.({ block: "nearest" });
  }
  function search() {
    const q = norm(input.value.trim()); const leads = SEARCH_CACHE || [];
    const pages = Object.entries(TITLES).filter(([k]) => k !== "prospeccion" || isWorker()).filter(([, t]) => !q || norm(t).includes(q))
      .map(([k, t]) => ({ title: `Ir a ${t}`, href: `#/${k}`, icon: "arrow", sub: null }));
    const hits = !q ? [] : leads.filter((L) => norm([L.nombre_negocio, L.ciudad, L.lead_id, L.telefono_publico, L.whatsapp_publico, L.email_publico, L.sitio_web].join(" ")).includes(q)
      || (q.replace(/\D/g, "").length >= 4 && [L.telefono_publico, L.whatsapp_publico].join(" ").replace(/\D/g, "").includes(q.replace(/\D/g, ""))));
    items = [...hits.slice(0, 8).map((L) => ({ title: L.nombre_negocio, sub: [L.ciudad, NICHO[L.nicho] || L.nicho].filter(Boolean).join(" · "), href: `#/prospectos/${L.lead_id}`,
      badge: badgeClass(L.clasificacion), right: STATE_LABEL[L.estado_pipeline] || L.estado_pipeline })), ...pages.slice(0, q ? 3 : 10)];
    sel = 0; paint();
    status.textContent = !SEARCH_CACHE ? "Cargando prospectos…" : q ? (hits.length ? `${hits.length} prospecto(s) · Enter para abrir` : "Ningún prospecto coincide.") : `${leads.length} prospectos · escribe para buscar · ↑↓ para moverte`;
  }
  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); paint(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === "Enter" && document.activeElement === input) { e.preventDefault(); go(sel); }
  }
  input.addEventListener("input", search); document.addEventListener("keydown", onKey, true);
  document.body.append(back); input.focus(); search();
  if (!SEARCH_CACHE || Date.now() - SEARCH_AT > 60000) {
    try { SEARCH_CACHE = (await api("/api/leads")).leads; SEARCH_AT = Date.now(); } catch (e) { status.textContent = `No se pudo cargar: ${e.message}`; return; }
    if ($("#palette")) search();
  }
}
function typingInField(e) { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }
async function refreshCounts() {
  try {
    const s = await api("/api/summary");
    $("#c-leads").textContent = s.kpis.registrados; $("#c-review").textContent = s.kpis.en_revision || ""; $("#c-drafts").textContent = s.kpis.pendientes_aprobacion || "";
    const t = await api("/api/today"); const n = t.acciones.length + t.seguimientos.length + t.por_enviar.length + t.sin_accion.length; $("#c-today").textContent = n || "";
    const g = s.objetivo, box = $("#nav-goal");
    if (g && box) { box.hidden = false; $("#nav-goal-n").textContent = `${g.hoy} / ${g.meta}`; $("#nav-goal-label") && ($("#nav-goal-label").textContent = "Enviados hoy"); $("#nav-goal-bar").style.width = `${Math.min(100, (100 * g.hoy) / Math.max(1, g.meta))}%`;
      const d = t.racha?.dias || 0; $("#nav-goal-streak").textContent = d ? `Racha: ${d} día${d === 1 ? "" : "s"} seguido${d === 1 ? "" : "s"}` : "Empieza tu racha hoy"; }
  } catch {}
}
let LISTENERS = false;
async function init() {
  const r = await fetch("/api/session");
  if (r.status === 401) return renderLogin();
  SESSION = await r.json();
  const p = await api("/api/pipeline"); FINALS = p.finales;
  if (p.con_seguimiento) NEEDS_DATE = new Set(p.con_seguimiento);  // la fuente es el esquema (x-estados-con-seguimiento)
  const demo = SESSION.entorno === "demo";
  $("#env-badge").textContent = demo ? "DEMO" : "CRM real"; $("#env-badge").className = `badge ${demo ? "warn" : "ok"}`;
  if (demo) $("#banner").replaceChildren(h("div", { class: "banner demo" }, "MODO DEMOSTRACIÓN · datos ficticios en demo/ · no son prospectos reales"));
  if (isWorker()) {
    $("#who-name").textContent = SESSION.nombre; $("#who-btn").setAttribute("disabled", ""); $("#who-btn").title = "Usuario de la sesión";
    $("#logout-btn").removeAttribute("hidden"); $("#nav-prospeccion").removeAttribute("hidden");
  } else setWho(who());
  if (!LISTENERS) {
    LISTENERS = true;
    $("#who-btn").addEventListener("click", () => !isWorker() && askName());
    $("#logout-btn").addEventListener("click", async () => { try { await api("/api/logout", {}); } catch {} location.hash = ""; renderLogin("Sesión cerrada."); });
    $("#menu-btn").addEventListener("click", () => setMenu(!$("#sidebar").classList.contains("open")));
    $("#scrim").addEventListener("click", () => setMenu(false));
    $("#search-btn").addEventListener("click", openSearch);
    document.addEventListener("keydown", (e) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); }
      else if (e.key === "/" && !typingInField(e) && !$(".modal-back")) { e.preventDefault(); openSearch(); }
      else if (e.key === "Escape" && $("#sidebar").classList.contains("open")) setMenu(false);
      else if (VIEW_KEYDOWN && !e.metaKey && !e.ctrlKey && !e.altKey && !typingInField(e) && !$(".modal-back")) VIEW_KEYDOWN(e);
    });
    window.addEventListener("hashchange", route);
    window.addEventListener("resize", () => ON_RESIZE?.());
  }
  route();
}
init().catch((e) => { $("#view").replaceChildren(h("div", { class: "card" }, h("h2", {}, "No se pudo conectar con el servidor local"), h("p", { class: "muted" }, `${e.message}. Inicia el sistema con: python3 app/server.py`))); });
