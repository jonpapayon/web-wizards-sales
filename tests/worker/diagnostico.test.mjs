// Diagnóstico visual: validación, render seguro y rutas (agente sube; solo una persona con sesión ve la página).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setup, loginAs, bearer, REPO } from "./helpers.mjs";
import { validateDiagnosis, validateCapture, renderDiagnosis } from "../../cloudflare/src/diagnostico.js";

const EJEMPLO = JSON.parse(readFileSync(join(REPO, "data/outreach/diagnosticos/WW-20261113-576/diagnostico.json"), "utf8"));
const clone = () => structuredClone(EJEMPLO);
// Imagen mínima generada al vuelo (un base64 literal dispara la búsqueda de secretos de tests/test_security.py).
const PNG = "data:image/png;base64," + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString("base64");

test("diagnóstico: el ejemplo real de GS Dental Care es válido", () => {
  const d = validateDiagnosis(EJEMPLO);
  assert.equal(d.hallazgos.length, 3);
  assert.equal(d.hallazgos[0].captura.archivo, "destino-anuncio.png");
});

test("diagnóstico: rechaza precios, descuentos, garantías y emojis", () => {
  for (const [campo, valor] of [["fortalezas", ["Desde $1,500 al mes."]], ["fortalezas", ["10% de descuento este mes."]],
    ["fortalezas", ["Le garantizamos más pacientes."]], ["fortalezas", ["Muy buen anuncio 🚀"]]]) {
    const d = clone(); d[campo] = valor;
    assert.throws(() => validateDiagnosis(d), /no lleva/, JSON.stringify(valor));
  }
});

test("diagnóstico: una hipótesis va como pregunta y el hallazgo principal lleva captura", () => {
  let d = clone(); d.hallazgos[1].titulo = "Atienden WhatsApp a mano"; d.hallazgos[1].texto = "Lo hacen a mano.";
  assert.throws(() => validateDiagnosis(d), /pregunta/);
  d = clone(); delete d.hallazgos[0].captura;
  assert.throws(() => validateDiagnosis(d), /captura/);
  d = clone(); d.hallazgos.push(d.hallazgos[2]);
  assert.throws(() => validateDiagnosis(d), /de 1 a 3/);
  d = clone(); delete d.llamada;
  assert.throws(() => validateDiagnosis(d), /videollamada/);
});

test("diagnóstico: el render escapa HTML y no lleva estilos ni scripts en línea (CSP)", () => {
  const d = validateDiagnosis({ ...clone(), negocio: "<script>alert(1)</script>" });
  const html = renderDiagnosis({ lead_id: "WW-X", nombre_negocio: "X" }, d, { "destino-anuncio.png": PNG });
  assert.ok(!html.includes("<script>alert"), "escapado");
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!/<style|style=|<script>(?!<)/.test(html.replace('<script src="/diagnostico.js" defer></script>', "")), "sin estilos ni scripts en línea");
  assert.ok(html.includes(PNG), "la captura va como data URI (img-src data:)");
  assert.ok(html.includes("no-print") && html.includes("Cambiar los horarios"), "los pendientes se ven en pantalla, no en el PDF");
});

test("captura: solo data URI de imagen y nombre seguro", () => {
  assert.equal(validateCapture("a.png", PNG), PNG);
  assert.throws(() => validateCapture("../x.png", PNG), /nombre/);
  assert.throws(() => validateCapture("a.png", "data:text/html;base64,PGI+"), /data URI/);
  assert.throws(() => validateCapture("a.png", "data:image/png;base64," + "A".repeat(1_000_001)), /grande/);
});

test("rutas: el agente sube diagnóstico y captura; la persona ve la página; el agente y sin sesión no", async () => {
  const AG = "tok-agente-0123456789abcdef";
  const { call, env } = await setup({ seed: "demo", extraVars: { AGENT_TOKEN: AG } });
  const leadId = (await env.DB.prepare("SELECT lead_id FROM leads WHERE opt_out='false' ORDER BY lead_id LIMIT 1").first()).lead_id;
  const ag = bearer(call, AG);
  const r1 = await ag.post(`/api/agent/leads/${leadId}/diagnostico`, { diagnostico: EJEMPLO });
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.deepEqual(r1.body.resultado.capturas, ["destino-anuncio.png"]);
  const bad = clone(); bad.fortalezas = ["Precio especial: $999"];
  assert.equal((await ag.post(`/api/agent/leads/${leadId}/diagnostico`, { diagnostico: bad })).status, 422);
  // la captura real (~60 KB) supera el límite general de 64 KB en base64: la ruta de capturas acepta más
  const png = "data:image/png;base64," + readFileSync(join(REPO, "data/outreach/diagnosticos/WW-20261113-576/destino-anuncio.png")).toString("base64");
  const r2 = await ag.post(`/api/agent/leads/${leadId}/captura`, { archivo: "destino-anuncio.png", content: png });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.notEqual((await ag.get(`/api/leads/${leadId}/diagnostico`)).status, 200, "el agente no abre la página de la persona");
  assert.equal((await call(`/api/leads/${leadId}/diagnostico`)).status, 401, "sin sesión no hay página");

  const s = await loginAs(call);
  const det = await s.get(`/api/leads/${leadId}`);
  assert.equal(det.body.diagnostico.version, 1);
  const page = await s.get(det.body.diagnostico.url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  assert.match(page.headers.get("content-security-policy"), /img-src 'self' data:/);
  assert.ok(page.body.includes("Tres oportunidades") && page.body.includes(png.slice(0, 200)));
  const ev = (await env.DB.prepare("SELECT evento FROM audit_log WHERE entidad=? AND evento LIKE 'diagn%'").bind(leadId).all()).results.map((e) => e.evento);
  assert.deepEqual(ev, ["diagnostico.guardado", "diagnostico.visto"]);
  const otro = (await env.DB.prepare("SELECT lead_id FROM leads WHERE lead_id<>? ORDER BY lead_id LIMIT 1").bind(leadId).first()).lead_id;
  assert.equal((await s.get(`/api/leads/${otro}/diagnostico`)).status, 404);
  assert.equal((await s.get(`/api/leads/${otro}`)).body.diagnostico, null);
});
