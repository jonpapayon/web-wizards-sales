# Plantillas de mensaje inicial

> Usadas por `personalized-outreach`. Son **estructuras**, no textos para copiar. Cada `{{variable}}` debe salir del dossier con evidencia. Si una variable no tiene dato verificado, se reescribe la frase sin ella; nunca se rellena.
> Todo mensaje inicial requiere aprobación humana y lo envía una persona. Canales permitidos y modo de envío: `policies/consent.md` §2.

## Variables

| Variable | Origen |
|---|---|
| `{{saludo}}` | "Dra./Dr. {{apellido}}" solo si `decisor_nombre` documentado; si no, "Hola, equipo de {{nombre_negocio}}" |
| `{{hecho_especifico}}` | Observación de la señal de mayor peso (sección 6 del dossier) |
| `{{impacto_cliente}}` | Consecuencia para el paciente/cliente, redactada en neutro, sin cifras inventadas |
| `{{propuesta}}` | Servicio `servicio_recomendado[0]` en lenguaje simple |
| `{{remitente}}` | Identidad del remitente. Por defecto: "Jonathan, de Web Wizards" (aprobado el 2026-11-13; antes "el equipo comercial de Web Wizards"). Estilo vigente: `guia-estilo-v4.md` (consultivo, diagnóstico gratuito). Nunca afirmar experiencia o clientes previos que no estén demostrados. |
| `{{diagnostico}}` | Entregable ya preparado (dossier §10.6), p. ej. "tres recomendaciones específicas para su clínica" |

## Estructura común (guía v4)
1. Saludo + identificación breve: «soy Jonathan, de Web Wizards» (1 línea).
2. Observación concreta de la investigación (1 línea).
3. Posible impacto comercial para sus pacientes/clientes (1 línea, sin cifras).
4. El diagnóstico gratuito como entregable ya preparado (1 línea). No se describe el servicio.
5. Una llamada a la acción clara (variante v4-A o v4-B).

Sin frase de baja ni fórmulas de cautela en el primer contacto (`policies/opt-out.md` §5).

Formato: un párrafo por bloque y una línea en blanco entre ellos (`guia-estilo-v4.md`, «Formato visual»).

---

## Clínicas y consultorios

### INI-clinica-email
**Asunto:** {{nombre_negocio}}: citas desde el celular  ·  alternativa: Una idea para {{nombre_negocio}}

> {{saludo}}:
>
> Soy {{remitente}}.
>
> Revisando su presencia en línea noté que {{hecho_especifico}}. Para un paciente que busca consulta desde el celular, eso {{impacto_cliente}}.
>
> Preparamos {{diagnostico}} para {{nombre_negocio}}.
>
> ¿Se las envío a este correo o a otra persona del equipo?
>
> Saludos,
> {{remitente}} · Web Wizards

### INI-clinica-whatsapp (envío manual)
> {{saludo}}, soy {{remitente}}.
>
> Vi que {{hecho_especifico}}.
>
> Para un paciente que busca consulta, eso {{impacto_cliente}}.
>
> Preparamos {{diagnostico}}. ¿Quién de su equipo podría recibirlo?

## Dentistas

### INI-dentista-email
**Asunto:** Agenda en línea para {{nombre_negocio}}  ·  alternativa: Sobre su página de {{subnicho}}

> {{saludo}}:
>
> Soy {{remitente}}.
>
> Vi que {{hecho_especifico}}. Quien busca {{servicio_publicado_del_negocio}} suele comparar varias clínicas desde el celular, y eso {{impacto_cliente}}.
>
> Preparamos {{diagnostico}} para {{nombre_negocio}}.
>
> ¿Se las envío a este correo o a otra persona del equipo?
>
> {{remitente}} · Web Wizards

### INI-dentista-whatsapp (envío manual)
> {{saludo}}, soy {{remitente}}.
>
> Vi que {{hecho_especifico}}.
>
> Quien busca {{servicio_publicado_del_negocio}} compara varias clínicas antes de escribir, y eso {{impacto_cliente}}.
>
> Preparamos {{diagnostico}}. ¿A qué correo puedo enviarlas?

## Estéticas y spas

### INI-estetica-email
**Asunto:** Reservas en línea para {{nombre_negocio}}

> {{saludo}}:
>
> Soy {{remitente}}.
>
> Vi que {{hecho_especifico}}. Muchas clientas descubren el lugar en Instagram y quieren reservar en el momento; {{impacto_cliente}}.
>
> Preparamos {{diagnostico}} para {{nombre_negocio}}.
>
> ¿Se las envío a este correo o a otra persona del equipo?
>
> {{remitente}} · Web Wizards

### INI-estetica-dm (Instagram/Facebook de la cuenta del negocio)
> Equipo de {{nombre_negocio}}, soy {{remitente}}.
>
> Vi {{detalle_publico_concreto}} en su perfil y noté que {{hecho_especifico}}.
>
> Muchas clientas quieren reservar en el momento en que los descubren.
>
> Preparamos {{diagnostico}}. ¿Quién podría recibirlo?

## Veterinarias

### INI-veterinaria-email
**Asunto:** {{nombre_negocio}}: citas y urgencias más fáciles

> {{saludo}}:
>
> Soy {{remitente}}.
>
> Vi que {{hecho_especifico}}. Cuando alguien busca veterinario con prisa, {{impacto_cliente}}.
>
> Preparamos {{diagnostico}} para {{nombre_negocio}}.
>
> ¿Se las envío a este correo o a otra persona del equipo?
>
> {{remitente}} · Web Wizards

### INI-veterinaria-whatsapp (envío manual)
> {{saludo}}, soy {{remitente}}.
>
> Vi que {{hecho_especifico}}.
>
> Cuando alguien busca veterinario con prisa, {{impacto_cliente}}.
>
> Preparamos {{diagnostico}}. ¿Quién está a cargo de la atención de citas?

---

## Otros canales (todos los nichos)

### INI-formulario
Mismo contenido que el email, sin asunto, 60–100 palabras, firmando con nombre, "Web Wizards" y un medio de respuesta real de Web Wizards.

### INI-llamada (guion ≤45 s, solo por humano, en horario y tras revisar REPEP cuando aplique)
1. "Buenos días, ¿hablo con {{nombre_negocio}}? Soy {{remitente}}, de Web Wizards."
2. "Le llamo porque vi que {{hecho_especifico}}. Preparamos {{diagnostico}} para {{nombre_negocio}}."
3. "¿A qué correo o WhatsApp se lo envío?" (sin frase de baja; si dice que no le interesa, se registra la baja)
4. Registrar resultado y, si aplica, permiso explícito para enviar información (`consentimiento_whatsapp = si_explicito` solo si aceptó recibir WhatsApp).

---

## Ejemplos de `{{hecho_especifico}}` bien y mal redactados

| ✅ Bien (hecho verificable, neutro) | ❌ Mal |
|---|---|
| "su ficha de Google enlaza a Facebook en lugar de un sitio propio" | "no tienen página, se ven poco profesionales" |
| "en celular el menú de su sitio se sale de la pantalla" | "su sitio es horrible" |
| "en Google indican que las citas son solo por teléfono" | "pierden muchísimos pacientes" |
| "varias reseñas recientes comentan que es difícil comunicarse" | "Juan Pérez se quejó de que no contestan" |
| "su página muestra 2017 en el pie y no incluye {{servicio_publicado}}" | "su información está mal" |

## Frases de baja
El mensaje inicial no lleva frase de baja. En seguimientos se usan las frases canónicas de `policies/opt-out.md` §5, sin variaciones.
