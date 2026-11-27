# Guía de respuestas

> Usada por `follow-up` para clasificar respuestas entrantes y proponer contestaciones.
> **Paso 0, siempre:** comprobar si la respuesta es una baja según `policies/opt-out.md` §1. Si lo es, se aplica esa política y esta guía no se usa.
> Las respuestas marcadas **ESCALAR** las decide una persona. Las demás quedan como borrador mientras la regla de `workflows/approval-rules.md` no esté activa.

## Clasificación (solo para respuestas que no son baja)

| Intención | Señales típicas | Estado resultante | ¿Escalar? |
|---|---|---|---|
| `acepta_diagnostico` | Responde a la pregunta del primer contacto: "sí, mándelo", "a mí", "a este número", "a este correo", "a ver", "envíelo" | `en_conversacion` | No: se entrega el diagnóstico con R-entrega_diagnostico |
| `interesado` | "me interesa", "cuéntame", "¿cuándo podemos hablar?" (ya recibió el diagnóstico o pide hablar directamente) | `en_conversacion` | **Sí**, para agendar |
| `pide_precio` | "¿cuánto cuesta?", "precio", "cotización" | `en_conversacion` | **Sí** |
| `pregunta_info` | "¿qué hacen?", "¿tienen ejemplos?", "¿cómo funciona?" | `en_conversacion` | Solo si no hay respuesta base abajo |
| `pausa_con_fecha` | "escríbanme en enero", "después del 15 de diciembre" (con fecha concreta) | `pausado` con esa fecha | No |
| `quien_eres` | "¿quién eres?", "¿de dónde sacaste mi número?" | `en_conversacion` | No (respuesta de transparencia) |
| `deriva_a_otro` | "escríbale a la doctora a ...", "mande correo a ..." | `en_conversacion` | Sí, si implica un dato personal nuevo |
| `ambigua` / `fuera_de_alcance` | Emojis sueltos, temas no relacionados | sin cambio | **Sí** |

Un "sí" a la pregunta del primer contacto es `acepta_diagnostico`, no `interesado`: primero se cumple lo prometido y después se propone hablar. Si señala a otra persona con un dato personal nuevo, es `deriva_a_otro`.

"Ahora no" sin fecha, "ya tenemos proveedor" y cualquier rechazo son bajas (`policies/opt-out.md` §1).

## Respuestas base

### R-quien_eres
> Claro. Soy {{remitente}}, de Web Wizards, una empresa mexicana de desarrollo web y automatización. Encontré el contacto de {{nombre_negocio}} publicado en {{fuente_publica}} y le escribí porque {{hecho_especifico}}. Si prefiere que no le contactemos, lo respetamos de inmediato.

### R-pregunta_info
> Con gusto. En Web Wizards hacemos tres cosas: sitios web para negocios, automatización (como agenda y recordatorios) e integración de WhatsApp para responder y agendar. Para {{nombre_negocio}} lo más útil sería {{propuesta}}. ¿Le parece una llamada de 10 minutos para mostrarle un ejemplo?

### R-entrega_diagnostico (borrador; una persona lo revisa y lo envía)
**Primero, el diagnóstico visual:** si el lead tiene «Ver diagnóstico» en el CRM, se revisa su lista «Antes de enviar», se descarga el PDF y se envía con un mensaje corto en el mismo canal:
> ¡Gracias, {{nombre_contacto_o_saludo}}! Le comparto el diagnóstico de {{nombre_negocio}}. Son tres puntos concretos, con capturas de lo que vimos. Si le parece, al final le propongo una llamada de 15 minutos.

Si no tiene diagnóstico visual, se usa el texto de abajo, armado con el §10.6 del dossier, que ya viene en este formato. Se entrega en el mismo canal y sin pedir nada antes de mostrarlo.

**WhatsApp** (un solo mensaje, ≤ 900 caracteres, sin enlaces salvo la evidencia indispensable):
> ¡Gracias, {{nombre_contacto_o_saludo}}! Aquí va el diagnóstico de {{nombre_negocio}}:
>
> ✅ *Lo que ya hacen bien:* {{fortaleza}}
>
> *1. {{titulo_oportunidad_1}}*
> Vimos: {{hecho_1}}
> Por qué importa: {{impacto_1}}
> Recomendación: {{recomendacion_1}}
>
> *2. {{titulo_oportunidad_2}}*
> Vimos: {{hecho_2}}
> Recomendación: {{recomendacion_2}}
>
> *3. Una pregunta:* {{hipotesis_como_pregunta}}
>
> Si le sirve, en 10 minutos le muestro cómo se vería la #1 en {{nombre_negocio}}. ¿Le acomoda esta semana?

**Email:** asunto «Diagnóstico de {{nombre_negocio}}»; el mismo cuerpo, con la evidencia de cada punto como enlace al final de su línea.

Reglas:
- Máximo 3 puntos. Cada «Vimos» es un HECHO con evidencia del dossier §10.3; las HIPÓTESIS solo van como pregunta.
- «Por qué importa» describe la consecuencia para sus pacientes o clientes, sin cifras ni promesas de resultados.
- La recomendación dice qué haría el negocio, no qué vendemos: sin precios, plazos ni nombres de servicio.
- Una sola pregunta al final. Si responde que sí, se usa R-interesado (escalar para agendar).
- Una persona confirma en el navegador cada evidencia de confianza media o baja antes de enviar.
- Al enviarlo se registra como interacción saliente de tipo `seguimiento` con el resumen «Diagnóstico enviado» (`guia-estilo-v4.md` §6).

### R-interesado (borrador; una persona confirma horarios reales)
> ¡Gracias por responder! ¿Le acomoda una llamada de 10–15 minutos el {{opcion_1}} o el {{opcion_2}}? Si prefiere otro horario, dígame cuál.

### R-pide_precio (borrador; nunca incluir cifras)
> Gracias por su interés. El costo depende de lo que necesite {{nombre_negocio}} (por ejemplo, {{alcance_posible}}). Para darle una cotización precisa, ¿le parece una llamada breve de 10 minutos? Así le envío una propuesta clara.

### R-pausa_con_fecha
> Perfecto, gracias por avisar. Le escribo el {{fecha_acordada}}. Si antes cambia de opinión y prefiere que no, dígamelo y no le escribo.

### R-acuse_escalamiento
> Gracias por su mensaje. Una persona de nuestro equipo le responde a la brevedad.

La confirmación de baja está en `policies/opt-out.md` §3.

## Lo que el agente nunca responde sin una persona
Precios, descuentos, plazos de entrega, garantías, referencias de clientes, información contractual, compromisos de resultados y datos técnicos no documentados.
