# Diagnóstico visual (todo lead A o B; se entrega tras `acepta_diagnostico`)

Versión visual de `R-entrega_diagnostico` (`response-playbook.md`). Objetivo: que el lead acepte una videollamada de 15 minutos.
**Cuándo se arma:** para cada lead A o B, en el mismo lote en que se redacta su primer mensaje (`workflows/daily-pipeline.md`, paso 5b), para que esté listo si el lead dice que sí. Ningún A o B pasa a `pendiente_aprobacion` sin diagnóstico visual subido o sin un motivo anotado en el reporte del día.
Ejemplos de referencia: `data/outreach/diagnosticos/WW-20261111-014/` (captura vertical de celular) y `data/outreach/diagnosticos/WW-20261111-017/` (captura horizontal).

## Cómo se arma y se sube
1. **Auditoría en navegador** (`lead-research`, Paso 6): la sesión principal confirma cada hallazgo en Playwright (solo lectura) y toma la captura del hallazgo principal. Si el sitio cambió desde la investigación, manda lo que se ve hoy.
2. **JSON:** copiar el dossier §10 a `data/outreach/diagnosticos/<lead_id>/diagnostico.json` (mismo formato que los ejemplos) y poner las capturas en esa carpeta.
3. **Subir:** `python3 scripts/ww_remote.py diagnostico <lead_id> data/outreach/diagnosticos/<lead_id>/diagnostico.json`. Sube también las capturas que existan; las que falten se reportan en `capturas_faltantes` y la página muestra «Falta subir la captura».
4. **Validación del Worker** (`cloudflare/src/diagnostico.js`): de 1 a 4 fortalezas, de 1 a 3 hallazgos, el principal con captura si es HECHO, las hipótesis como pregunta, y sin precios, descuentos, promociones, garantías ni emojis.
5. **Dashboard:** la ficha del lead muestra «Ver diagnóstico». La página tiene «Descargar PDF» y arriba la lista «Antes de enviar» (`pendientes`), que no sale en el PDF.

## Capturas
- **Qué capturar:** el hallazgo principal (HECHO, confianza alta), visto como lo ve el cliente: celular a 390 px para sitios y enlaces; vista de escritorio solo si el elemento no existe en celular.
- **Fuentes que se capturan sin sesión:** el sitio del negocio, el destino de un enlace o botón (abrir el `wa.me`, el dominio caído o el perfil eliminado), Google Maps y Doctoralia.
- **Anuncios de Meta:** desde el 2026-11-25 la Biblioteca de anuncios pide iniciar sesión. No se evade. Si el hallazgo principal está en un anuncio, la captura queda pendiente: la toma una persona con su sesión, la guarda con el nombre indicado en `pendientes` y el agente vuelve a correr el comando de subida. Al elegir el hallazgo principal, preferir uno que se pueda capturar sin sesión cuando tenga una prioridad parecida.
- **Recorte:** captura del elemento (`target` en Playwright) o de la pantalla y recorte con `sips --cropToHeightWidth <alto> <ancho> --cropOffset 1 1` (desde la esquina superior izquierda). Quitar avisos de cookies si tapan lo importante.
- **Nombres de archivo:** minúsculas y guiones, sin palabras bloqueadas (por ejemplo, no «promociones-…»): el Worker valida también el nombre.
- Los clics y formularios están bloqueados: si algo solo aparece al hacer clic, se lee el destino del enlace en el snapshot y se abre directamente.

## Estructura (dos hojas carta como máximo)
1. Encabezado: «Preparado por Web Wizards · Jonathan», mes y año.
2. Título: «Cómo llega un paciente nuevo a {{nombre_negocio}}» (o cliente, clienta o familia, según el nicho) y una línea que aclare que todo es público y comprobable.
3. Lo que ya hacen bien: de 2 a 4 puntos del §10.2. Una identidad PROBABLE se escribe como «parece ser la suya». La calificación de Google, si es buena, va aquí.
4. Hasta tres oportunidades (§10.4), cada una con:
   - Etiqueta «Lo vimos» (HECHO con evidencia del §10.3) o «Una pregunta» (HIPÓTESIS, redactada como pregunta).
   - Título corto, explicación de 2 o 3 oraciones e impacto posible en lenguaje del cliente, sin cifras.
   - Captura propia del hallazgo principal, con fuente y fecha de revisión.
5. Siguiente paso: qué se verá en la llamada (un punto por oportunidad, sin el «cómo») y la firma. **Sin fechas de ejemplo:** el cierre pregunta «¿Qué día de esta semana le acomoda? Si me comparte dos horarios, le confirmo el que mejor le quede.»
6. Pie: información pública, sin acceso a sistemas privados.

## Reglas
- Sin precios, descuentos, plazos ni resultados prometidos; sin experiencia ni clientes previos no demostrados.
- Sin emojis ni palabras de presión (`guia-estilo-v4.md`).
- Sin logos ni marca del negocio: el documento es de Web Wizards.
- `pendientes` lista lo que una persona debe confirmar antes de enviar: lo leído hace más de un día (sobre todo anuncios), las identidades PROBABLES, las capturas que falten y, si el lead ya está contactado, «envía esto solo si aceptó el diagnóstico».
- Un diagnóstico solo con preguntas (sin ningún HECHO) se sube, pero se marca como débil en `pendientes` y en el reporte.
- Se envía como PDF («Descargar PDF» → «Guardar como PDF», tamaño Carta) junto con un mensaje corto en el mismo canal (`response-playbook.md`, R-entrega_diagnostico), y se registra como interacción saliente `seguimiento` con el resumen «Diagnóstico enviado».
- Si se cambia `app/static/diagnostico.css`, revisar el PDF impreso, no solo la pantalla (con `page.pdf` de Playwright y `printBackground: false`), con una captura vertical y una horizontal.
