import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDraft } from "../../cloudflare/src/views.js";

const doc = { path: "data/outreach/WW-X-inicial.md", lead_id: "WW-X", version: 1, content: [
  "---", "lead_id: WW-X", "---", "", "## Mensaje", "Hola, soy Jonathan.", "", "Preparamos un diagnóstico. ¿Quién podría recibirlo?", "",
  "<!-- 12 palabras. Cierre v4-A. -->", "", "## Diagnóstico a enviar si acepta", "> Tres oportunidades", "",
  "## Dictamen de cumplimiento (v4)", "- Resultado: aprobado" ].join("\n") };

test("borrador: las notas <!-- --> no se copian al mensaje", () => {
  const d = parseDraft(doc);
  assert.equal(d.mensaje, "Hola, soy Jonathan.\n\nPreparamos un diagnóstico. ¿Quién podría recibirlo?");
});

test("borrador: acepta «Diagnóstico a enviar» y «Dictamen de cumplimiento»", () => {
  const d = parseDraft(doc);
  assert.equal(d.auditoria, "> Tres oportunidades");
  assert.equal(d.cumplimiento, "- Resultado: aprobado");
});
