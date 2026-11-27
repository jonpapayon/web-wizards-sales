# Guía de estilo v4: primer contacto consultivo con diagnóstico gratuito (desde 2026-11-14)

**Sustituye** a la v3 (`guia-estilo-v3.md`) en el primer contacto. Los seguimientos usan `follow-up-messages.md` (v5, 2026-11-26). Aprobada por la persona responsable el 2026-11-14.

## 1. Posicionamiento

Web Wizards habla como una **consultora de crecimiento digital, optimización comercial y automatización de procesos**. El mensaje transmite conocimiento, iniciativa y criterio comercial.

No debe parecer:
- Una agencia desesperada por conseguir clientes.
- Un vendedor de páginas web.
- Un proveedor que pide permiso para ofrecer sus servicios.
- Un mensaje masivo genérico.

## 2. Tono

Profesional, seguro, directo, consultivo, natural y respetuoso, **sin ser sumiso**.

**Prohibido** (cautela innecesaria):
- «Si no es mucha molestia…», «Disculpe que le escriba…», «Si gusta…».
- «¿Me permitiría compartirle algunas ideas?».
- **Frases de baja o de rechazo preventivas** («Si prefiere, no vuelvo a escribirle»). En el primer contacto no van (ver `policies/opt-out.md` §5). Si el prospecto pide no recibir más mensajes, se respeta de inmediato y se registra la baja.

## 3. Estructura (en este orden)

1. **Identificación breve:** «Soy Jonathan, de Web Wizards.»
2. **Observación concreta** de la investigación: un HECHO de §10.7 del dossier que el dueño puede comprobar en 10 segundos.
3. **Posible impacto comercial**, en una frase y en lenguaje del cliente (citas, pacientes, consultas). Sin cifras ni pérdidas económicas.
4. **El diagnóstico gratuito como entregable ya preparado** (dossier §10.6): «Preparamos un diagnóstico con tres recomendaciones específicas para su clínica.»
5. **Llamada a la acción clara**: una sola pregunta que lleve a recibir el diagnóstico.

Longitud: WhatsApp/DM 40–70 palabras; email 70–120 palabras más un asunto de 7 palabras o menos; formulario 60–100 palabras.

### Formato visual (todos los canales)

- Un párrafo por bloque, con una **línea en blanco** entre párrafos:
  1. Saludo e identificación.
  2. Observación.
  3. Oportunidad comercial (impacto).
  4. Diagnóstico y llamada a la acción.
- Oraciones cortas y naturales. Nada de bloques largos.
- Las oraciones de un mismo párrafo van seguidas, no una por línea.
- El formato no cambia el copy: mismo texto, tono e intención.

## 4. Vender el diagnóstico, no el servicio

- En el primer contacto **no** se venden sitios web, automatizaciones, CRM ni agentes de IA, ni se describe lo que hacemos.
- Se presenta **una** oportunidad específica (prioridad 1 de §10.4) y se ofrece el diagnóstico con recomendaciones personalizadas. El diagnóstico es el puente hacia la conversación comercial.

## 5. Calidad de los argumentos

- Solo hallazgos reales del dossier, con fila en la tabla de trazabilidad.
- Explicar la consecuencia comercial del hallazgo, sin exagerarla.
- No inventar deficiencias ni presentar una HIPÓTESIS como HECHO. Nunca decir que el negocio «no tiene» algo que no está verificado.
- **Si el negocio ya resolvió algo, reconocerlo** («Ya reciben citas por WhatsApp desde su anuncio…») y apuntar a lo que sigue.
- Sin precios, plazos, descuentos ni resultados prometidos. Sin datos de salud.

## 6. Llamadas a la acción

Preferir:
- «Me gustaría compartirles el diagnóstico que preparamos para su negocio. ¿Quién podría recibirlo?»
- «Preparamos tres recomendaciones específicas para su clínica. ¿A qué correo puedo enviarlas?»
- «Tenemos identificada un área de oportunidad en su proceso de captación. ¿Quién está a cargo de esa área?»

Evitar preguntas genéricas («¿Le interesa mejorar su negocio?»), proponer llamada o reunión en el primer mensaje y hacer más de una pregunta.

### Prueba A/B (encabezado del borrador: `prueba: v4-A` o `prueba: v4-B`; se alterna por fila del lote)

| Variante | Cierre | Ejemplo |
|---|---|---|
| **v4-A** | Pide el destinatario | «¿Quién podría recibirlo?» / «¿Quién está a cargo de esa área?» |
| **v4-B** | Pide el correo | «¿A qué correo puedo enviarlas?» |

En email, v4-B se reescribe como «¿Se las envío a este correo o a otra persona del equipo?».

Medición: respuestas por variante a los 5 días hábiles, con un mínimo de 15 envíos por variante. Cuando el lead acepta, el diagnóstico se entrega con `R-entrega_diagnostico` (`response-playbook.md`). Cuando una persona envía el diagnóstico, se registra como interacción saliente de tipo `seguimiento` con el resumen «Diagnóstico enviado».

## 7. Restricción principal

No sacrificar precisión ni naturalidad por sonar persuasivo. Cada mensaje debe notar que se escribió para ese negocio y dar una razón concreta para hablar. El objetivo es **atención y aceptación del diagnóstico**, no cerrar una venta.

**También prohibido:** emojis, palabras de presión («urgente», «está perdiendo»), halagos vacíos, afirmar experiencia o clientes previos no demostrados.

## Ejemplos (WhatsApp)

**v4-A (Dr. Magaña):**
> Dr. Magaña, soy Jonathan, de Web Wizards.
>
> Vi que su anuncio lleva las citas de sus 3 sedes a un solo WhatsApp.
>
> Con ese volumen, la rapidez para responder y repartir cada mensaje a la sede correcta define cuántos terminan en consulta.
>
> Preparamos un diagnóstico con tres recomendaciones para ese proceso. ¿Quién de su equipo podría recibirlo?

**v4-B (GS Dental Care):**
> Equipo de GS Dental Care, soy Jonathan, de Web Wizards.
>
> El botón «Más información» de su anuncio de implantes lleva a gsdental.com, que hoy no muestra su clínica.
>
> Quien da clic busca confirmar que es un lugar confiable antes de escribir.
>
> Preparamos tres recomendaciones específicas para que ese anuncio rinda más. ¿A qué correo puedo enviarlas?

## Formato del borrador

El de `personalized-outreach/SKILL.md`, con:
- Encabezado: `estilo: v4`, `prueba: v4-A|v4-B`.
- Sección **«## Auditoría a enviar si acepta»** (el CRM lee ese título; dentro va el diagnóstico), con una copia de §10.6 del dossier.
- La tabla de trazabilidad cubre el mensaje y el diagnóstico.
