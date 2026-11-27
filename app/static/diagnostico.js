// Diagnóstico visual: «Descargar PDF» abre el diálogo de impresión (Guardar como PDF). Archivo aparte por la CSP (script-src 'self').
document.addEventListener("DOMContentLoaded", () => {
  const b = document.getElementById("print");
  if (b) b.addEventListener("click", () => window.print());
});
