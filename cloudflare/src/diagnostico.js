// Diagnóstico visual para el cliente (templates/outreach/diagnostico-visual.md).
// El agente sube un JSON estructurado (copia del dossier §10) y sus capturas; el Worker lo valida y lo convierte en una página
// imprimible. La página solo la ve una persona con sesión, que la descarga en PDF y la envía ella misma. El CRM no envía nada.
import { CRMError } from "./rules.js";

export const diagPath = (id) => `data/outreach/diagnosticos/${id}/diagnostico.json`;
export const capturePath = (id, archivo) => `data/outreach/diagnosticos/${id}/${archivo}`;
export const CAPTURE_NAME = /^[a-z0-9][a-z0-9-]{0,58}\.(png|jpe?g|webp)$/;
export const MAX_CAPTURE = 1_000_000;  // caracteres del data URI (~730 KB de imagen)

const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Lo que solo decide una persona: precios, descuentos, garantías (CLAUDE.md, matriz de autonomía). Y sin emojis (guía v4).
const FORBIDDEN = [
  [/\$\s?\d|\bMXN\b|\bpesos\b/i, "precios"], [/\bdescuento|\bpromoci[oó]n|\bgratis por/i, "descuentos o promociones"],
  [/\bgarantiza|\bgarant[ií]a de\b|\bresultados asegurados/i, "garantías de resultados"], [/\p{Extended_Pictographic}/u, "emojis"],
];

function text(v, campo, max, { required = true } = {}) {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : null;
  if (s === null) throw new CRMError(`${campo}: debe ser texto.`);
  if (required && !s) throw new CRMError(`${campo}: es obligatorio.`);
  if (s.length > max) throw new CRMError(`${campo}: máximo ${max} caracteres.`);
  for (const [re, what] of FORBIDDEN) if (re.test(s)) throw new CRMError(`${campo}: el diagnóstico no lleva ${what}; eso lo maneja una persona en la llamada.`);
  return s;
}
function list(v, campo, min, max) {
  if (!Array.isArray(v) || v.length < min || v.length > max) throw new CRMError(`${campo}: se esperan de ${min} a ${max} elementos.`);
  return v;
}

export function validateDiagnosis(raw) {
  const d = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new CRMError("El diagnóstico debe ser un objeto JSON.");
  const fecha = text(d.fecha, "fecha", 10);
  if (!DATE.test(fecha)) throw new CRMError("fecha: formato AAAA-MM-DD.");
  const out = {
    negocio: text(d.negocio, "negocio", 120),
    titulo: text(d.titulo, "titulo", 160, { required: false }),
    intro: text(d.intro, "intro", 400, { required: false }),
    fecha,
    fortalezas: list(d.fortalezas, "fortalezas", 1, 4).map((f, i) => text(f, `fortalezas[${i}]`, 300)),
    hallazgos: list(d.hallazgos, "hallazgos", 1, 3).map((x, i) => {
      const p = `hallazgos[${i}]`;
      if (!x || typeof x !== "object") throw new CRMError(`${p}: debe ser un objeto.`);
      if (!["hecho", "pregunta"].includes(x.tipo)) throw new CRMError(`${p}.tipo: «hecho» (con evidencia) o «pregunta» (hipótesis).`);
      const h = { tipo: x.tipo, titulo: text(x.titulo, `${p}.titulo`, 140), texto: text(x.texto, `${p}.texto`, 700), impacto: text(x.impacto, `${p}.impacto`, 300, { required: false }) };
      if (h.tipo === "pregunta" && !/\?/.test(h.titulo + h.texto)) throw new CRMError(`${p}: una hipótesis se redacta como pregunta.`);
      if (x.captura != null) {
        const c = x.captura;
        if (typeof c !== "object") throw new CRMError(`${p}.captura: debe ser un objeto.`);
        const archivo = text(c.archivo, `${p}.captura.archivo`, 64);
        if (!CAPTURE_NAME.test(archivo)) throw new CRMError(`${p}.captura.archivo: nombre inválido (minúsculas, guiones, .png/.jpg/.webp).`);
        const revisado = text(c.revisado, `${p}.captura.revisado`, 10);
        if (!DATE.test(revisado)) throw new CRMError(`${p}.captura.revisado: formato AAAA-MM-DD.`);
        h.captura = { archivo, revisado, alt: text(c.alt, `${p}.captura.alt`, 300), titulo: text(c.titulo, `${p}.captura.titulo`, 120, { required: false }),
          texto: text(c.texto, `${p}.captura.texto`, 400, { required: false }), fuente: text(c.fuente, `${p}.captura.fuente`, 200) };
      } else if (h.tipo === "hecho" && i === 0) throw new CRMError(`${p}: el hallazgo principal lleva captura (es lo que convence).`);
      return h;
    }),
  };
  const ll = d.llamada;
  if (!ll || typeof ll !== "object") throw new CRMError("llamada: es obligatoria (el objetivo es la videollamada).");
  out.llamada = { intro: text(ll.intro, "llamada.intro", 300, { required: false }), puntos: list(ll.puntos, "llamada.puntos", 1, 3).map((x, i) => text(x, `llamada.puntos[${i}]`, 200)),
    horarios: text(ll.horarios, "llamada.horarios", 300), firma: text(ll.firma, "llamada.firma", 100) };
  out.pendientes = d.pendientes == null ? [] : list(d.pendientes, "pendientes", 0, 10).map((x, i) => String(x ?? "").trim().slice(0, 300) || (() => { throw new CRMError(`pendientes[${i}]: vacío.`); })());
  out.fuente_dossier = String(d.fuente_dossier ?? "").trim().slice(0, 200);
  return out;
}

export function validateCapture(archivo, content) {
  if (!CAPTURE_NAME.test(String(archivo || ""))) throw new CRMError("archivo: nombre inválido (minúsculas, guiones, .png/.jpg/.webp).");
  const s = String(content || "");
  const m = s.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!m) throw new CRMError("La captura debe ser un data URI base64 de PNG, JPEG o WebP.");
  if (s.length > MAX_CAPTURE) throw new CRMError(`Captura demasiado grande (máximo ${MAX_CAPTURE} caracteres); usa JPEG o una resolución menor.`);
  return s;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const fechaLarga = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} de ${MESES[m - 1]} de ${y}`; };
const mesAnio = (iso) => { const [y, m] = iso.split("-").map(Number); return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} ${y}`; };

// captures: { archivo: dataURI }. Sin estilos ni scripts en línea (CSP): /diagnostico.css y /diagnostico.js vienen de app/static.
export function renderDiagnosis(L, d, captures = {}) {
  const finding = (x, i) => {
    const cap = x.captura ? (captures[x.captura.archivo]
      ? `<figure class="evidence"><img src="${esc(captures[x.captura.archivo])}" alt="${esc(x.captura.alt)}">
          <figcaption>${x.captura.titulo ? `<strong>${esc(x.captura.titulo)}</strong> ` : ""}${esc(x.captura.texto)}<br><span class="src">${esc(x.captura.fuente)} · revisado el ${esc(fechaLarga(x.captura.revisado))}</span></figcaption></figure>`
      : `<p class="missing no-print">Falta subir la captura «${esc(x.captura.archivo)}».</p>`) : "";
    return `<div class="finding"><div class="num">${i + 1}</div><div>
      <span class="tag ${x.tipo === "hecho" ? "fact" : "q"}">${x.tipo === "hecho" ? "Lo vimos" : "Una pregunta"}</span>
      <h3>${esc(x.titulo)}</h3><p>${esc(x.texto)}</p>${cap}${x.impacto ? `<p class="impact">${esc(x.impacto)}</p>` : ""}</div></div>`;
  };
  const faltan = d.hallazgos.filter((x) => x.captura && !captures[x.captura.archivo]).length;
  return `<!doctype html>
<html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Diagnóstico digital · ${esc(d.negocio)}</title><link rel="stylesheet" href="/diagnostico.css"><script src="/diagnostico.js" defer></script></head>
<body><div class="toolbar no-print"><span><b>Vista interna</b> · ${esc(L.lead_id)} · ${esc(L.nombre_negocio)}</span><button type="button" id="print">Descargar PDF</button></div>
${d.pendientes.length || faltan ? `<div class="checklist no-print"><b>Antes de enviar (no aparece en el PDF):</b><ul>${d.pendientes.map((p) => `<li>${esc(p)}</li>`).join("")}${faltan ? `<li>Faltan ${faltan} captura(s) por subir.</li>` : ""}</ul></div>` : ""}
<main class="page">
  <header><div class="from">Preparado por <b>Web Wizards</b><br>${esc(d.llamada.firma.replace(/,?\s*de Web Wizards$/i, ""))}</div><div class="date">Diagnóstico digital<br>${esc(mesAnio(d.fecha))}</div></header>
  <h1>${esc(d.titulo || `Cómo llega un paciente nuevo a ${d.negocio}`)}</h1>
  <p class="lead">${esc(d.intro || "Revisamos de forma pública el camino que sigue una persona interesada hasta que intenta agendar. Todo lo que aparece aquí se puede comprobar en un minuto.")}</p>
  <section class="good"><h2>Lo que ya hacen bien</h2><ul>${d.fortalezas.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></section>
  <section><h2>${["", "Una oportunidad", "Dos oportunidades", "Tres oportunidades"][d.hallazgos.length]}</h2>${d.hallazgos.map(finding).join("")}</section>
  <section class="cta"><h2>Siguiente paso</h2>
    <p>${esc(d.llamada.intro || "Para cada punto hay una forma concreta de resolverlo. En una videollamada de 15 minutos le muestro cómo quedaría en su caso:")}</p>
    <ul>${d.llamada.puntos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    <p class="slots">${esc(d.llamada.horarios)}</p><p>${esc(d.llamada.firma)}</p></section>
  <footer>Diagnóstico elaborado con información pública revisada en ${esc(MESES[Number(d.fecha.slice(5, 7)) - 1])} de ${esc(d.fecha.slice(0, 4))}. No accedimos a ningún sistema ni a información privada del negocio.</footer>
</main></body></html>`;
}
