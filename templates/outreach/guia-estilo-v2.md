# Guía de estilo v2: mensajes asertivos (desde 2026-11-13)

> **Sustituida para el primer contacto por `guia-estilo-v3.md`** (auditoría gratuita, 2026-11-13). Se conserva para seguimientos.

**Por qué existe:** de los 8 mensajes iniciales enviados el 2026-11-11 (estilo v1), solo uno tuvo respuesta. El estilo v1 empezaba hablando de nosotros («Le escribe el equipo comercial…»), prometía «ayudar» de forma vaga y cerraba pidiendo permiso («¿Le comparto 3 ideas?»). La v2 busca causar impresión en la primera línea y pedir una acción concreta.

**Lo que no cambia:** las reglas de `personalized-outreach/SKILL.md`, de `policies/` y de cumplimiento:
- Solo hechos verificados.
- Sin precios, plazos, descuentos ni resultados prometidos.
- Sin datos de salud ni promesas del anuncio.
- Nunca decir «no tiene sitio» si la evidencia es de confianza media.
- Sin afirmar clientes ni experiencia previa.
- Frase de baja canónica del canal (`policies/opt-out.md` §5).
- Envío manual por una persona.

## Estructura (WhatsApp/DM: 35–55 palabras con la frase de baja; email: 60–90)

1. **Gancho con su hecho, dirigido a ellos, en la primera frase.** Se nombra al negocio o al decisor documentado y se dice lo que vimos.
   - «Dr. Magaña, su anuncio manda pacientes de 3 sedes a un solo WhatsApp.»
2. **Pregunta que incomoda, apoyada en ese hecho.** Es una pregunta, no una afirmación sobre su operación.
   - «¿Quién contesta los mensajes que llegan a las 11 de la noche?»
   - «¿Cuántos se quedan sin cita mientras esperan respuesta?»
3. **Identificación breve:** «Soy Jonathan, de Web Wizards.»
4. **Lo que hacemos, en primera persona y concreto** (no «podemos ayudar»).
   - «Le armamos un WhatsApp que agenda solo: el paciente elige sede y hora, y le llega recordatorio.»
   - Es una descripción del servicio. Nunca se promete un resultado («más pacientes», «el doble de citas») ni un plazo.
5. **Cierre según la variante de prueba** (ver abajo).
6. **Frase de baja canónica.** Va al final y no se modifica.

**Prohibido en v2:**
- «Le escribe el equipo comercial», «buen día» de relleno, «por aquí», «Podemos ayudar a», «¿Le comparto 3 ideas?».
- Más de una pregunta antes del cierre.
- Emojis.

## Prueba A/B (se registra en el encabezado del borrador como `prueba: v2-A` o `prueba: v2-B`)

| Variante | Cierre | Ejemplo |
|---|---|---|
| **v2-A** | Cita concreta con dos opciones | «¿Lo vemos 10 minutos el jueves o el viernes?» |
| **v2-B** | Respuesta mínima | «Si le interesa, respóndame "sí" y se lo explico en 3 mensajes.» |

- **Asignación:** se alterna por orden del lote: filas impares, v2-A; filas pares, v2-B. Así ninguna variante se concentra en un nicho.
- **Medición:** respuestas por variante a los 5 días hábiles del envío (`interactions` de tipo `respuesta_lead`). Se decide la ganadora con al menos 15 envíos por variante.
- **En email:** el cierre v2-A propone dos horarios y el v2-B pide responder «sí».

## Ejemplos completos

**WhatsApp, v2-A (Dr. Magaña):**
> Dr. Magaña, su anuncio manda pacientes de 3 sedes a un solo WhatsApp. ¿Quién les contesta fuera de horario? Soy Jonathan, de Web Wizards. Le armamos un chat que agenda solo: cada familia elige sede y hora, y le llega recordatorio. ¿Lo vemos 10 minutos el jueves o el viernes? Si prefiere no recibir mensajes, dígamelo y no vuelvo a escribir.

**WhatsApp, v2-B (Lumidental):**
> Equipo de Lumidental: su anuncio muestra «+4739 personas han escrito». ¿Quién contesta a las 11 de la noche? Soy Jonathan, de Web Wizards. Hacemos que cada mensaje reciba respuesta y aparte su valoración en el mismo chat. Si le interesa, respóndame "sí" y se lo explico en 3 mensajes. Si prefiere no recibir mensajes, dígamelo y no vuelvo a escribir.

## Al reescribir un borrador existente

- Se reescriben solo «## Mensaje» y, si existe, «## Asunto».
- La sección «## Variante B (opcional, otro gancho)» se sustituye por: «Variante del otro cierre (por si se cambia la asignación)».
- La tabla de trazabilidad se actualiza: cada afirmación nueva lleva su fila y su evidencia.
- La «Verificación previa al envío» y las notas para quien aprueba se conservan.
- En el encabezado: `prueba: v2-A|v2-B`, `estilo: v2`, `compliance: pendiente`.
- Se agrega una línea al «## Historial»: «2026-11-13: reescrito a estilo v2 (asertivo), firma Jonathan, prueba v2-X».
