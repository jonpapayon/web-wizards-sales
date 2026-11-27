# Plantillas de seguimiento (v5, aprobadas por la persona responsable el 2026-11-26)

> Usadas por `follow-up`. Sustituyen a las plantillas anteriores y a la guía v2 en seguimientos; tono alineado con `guia-estilo-v4.md`.
> Antes de redactar: confirmar que no hay baja, supresión ni respuesta nueva. Cada seguimiento aporta un hecho nuevo verificado del dossier y requiere aprobación mientras las reglas no estén activas.
> Cadencia y número de mensajes: `policies/contact-cadence.md` (sin cambios). Frases de baja: `policies/opt-out.md` §5.
> El diagnóstico se entrega **solo cuando el lead lo pide** (`diagnostico-visual.md`, `R-entrega_diagnostico`); los seguimientos lo ofrecen, no lo mandan.
> Base: guía v4 + investigación de voz del cliente del 2026-11-26 (testimonios y foros de dueños de negocios con citas).

## Qué cambió frente a las plantillas anteriores

| Antes | Ahora | Por qué |
|---|---|---|
| «Le escribo de nuevo brevemente», «si no es buen momento, sin problema» | Se va directo al punto, sin disculparse | v4: tono seguro, nada sumiso |
| Pide una llamada de 10 minutos | Vuelve a ofrecer el diagnóstico ya hecho; la llamada se propone hasta que lo reciben | v4 §6 y `R-entrega_diagnostico` |
| «Suele ser un ajuste sencillo que facilita…» (abstracto) | El impacto dicho como lo vive el dueño: el paciente que escribe mientras atienden y agenda en otro lado | Investigación §1 y §2 |
| Lenguaje de proveedor | Palabras de ellos: «mensajes sin contestar», «mientras atiende a un paciente», «fuera de horario», «agendar» | Investigación §2 |

## FU1 (D+3): un hecho nuevo y la misma oferta

### FU1-whatsapp / FU1-dm (manual)
> {{saludo}}, además de lo que le comenté, vi que {{hecho_especifico_2}}.
>
> {{impacto_en_una_frase}}
>
> Lo incluimos en el diagnóstico de {{nombre_negocio}}. ¿A quién se lo comparto?
>
> Si prefiere no recibir mensajes, dígamelo y no vuelvo a escribir.

Ejemplos de `{{impacto_en_una_frase}}` (elegir el que corresponda a una señal verificada; nunca afirmar que les pasa, solo que puede pasar):
- WhatsApp o botón roto: «Un paciente que escribe por ahí mientras ustedes están en consulta puede terminar agendando en otro lado.»
- Citas solo por teléfono o mensaje: «Cuando les escriben fuera de horario, esa cita espera hasta el día siguiente.»
- Página con error: «Quien entra por ese enlace puede pensar que el servicio ya no está disponible.»

### FU1-email (mismo hilo)
**Asunto:** RE: {{asunto_inicial}}
> {{saludo}}:
>
> Además de lo que le mencioné, vi que {{hecho_especifico_2}}. {{impacto_en_una_frase}}
>
> Ese punto también va en el diagnóstico que preparamos para {{nombre_negocio}}. ¿Se lo envío a este correo o a otra persona del equipo?
>
> Jonathan, de Web Wizards
>
> Si prefiere no recibir más correos, responda 'baja' y no volveremos a escribirle.

## FU2 (D+7, solo email y formulario): una pregunta fácil de contestar

**Asunto:** Una pregunta sobre {{nombre_negocio}}
> {{saludo}}:
>
> Una pregunta concreta: cuando les escriben por WhatsApp mientras atienden a un paciente o fuera de horario, ¿quién contesta esos mensajes?
>
> Lo pregunto porque una de las recomendaciones del diagnóstico va justo sobre eso. Si le sirve, se lo envío.
>
> Jonathan, de Web Wizards
>
> Si prefiere no recibir más correos, responda 'baja' y no volveremos a escribirle.

Si la señal del lead no tiene que ver con mensajes o citas, cambiar la pregunta por una sobre su señal principal (por ejemplo, «¿Saben que el enlace de cirugías de su página abre un error?»).

## FU3 (D+14): cierre corto (último mensaje; la promesa se cumple)

### FU3-whatsapp / FU3-dm
> {{saludo}}, le escribo por última vez sobre esto. Si más adelante quiere el diagnóstico de {{nombre_negocio}}, me escribe por aquí y se lo mando. ¡Éxito con la clínica!

### FU3-email
**Asunto:** Cierro el tema
> {{saludo}}:
>
> Este es mi último correo sobre el diagnóstico de {{nombre_negocio}}. Si más adelante le sirve, responda a este mensaje y se lo envío.
>
> Jonathan, de Web Wizards

## Palabras

| Usar | Evitar |
|---|---|
| mensajes sin contestar, se les escapan pacientes | bot, chatbot, IA, automatizar su negocio |
| mientras atiende a un paciente, fuera de horario | 24/7, embudo, leads, conversión |
| agendar, confirmar citas, que agenden sin llamar | gestionar la agenda, follow-up |
| no llegan a su cita | no-show, tasa de ausentismo |

Sin cifras de estudios en los mensajes (casi todas son de EE.UU.); sirven solo para la videollamada.

Prohibido, como hoy: «¿Vio mi mensaje?» como único contenido, presionar («no ha respondido», «última oportunidad»), precios y cualquier mensaje después de una baja.

## Llamadas (canal teléfono; solo una persona)
- **Segunda llamada:** "Buenos días, soy Jonathan, de Web Wizards; llamé hace unos días por {{tema}}. ¿Tiene un minuto? Si no le interesa, lo anoto y no volvemos a llamar."
- Después de la segunda llamada sin contacto, `perdido`.

## Mensaje en la fecha pedida por el lead (`pausado`)
> {{saludo}}, como acordamos, le escribo hoy sobre {{tema_inicial}}. ¿Sigue siendo buen momento para platicarlo?

Tras el FU3 sin respuesta, el lead se cierra como `perdido` y no se le vuelve a escribir (`policies/contact-cadence.md` §1).
