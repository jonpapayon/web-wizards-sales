# Dossier de investigación — {{nombre_negocio}}

> Plantilla de `lead-research`. Guardar como `data/research/<slug>.md`; al registrarse se renombra a `data/research/<lead_id>.md`.
> Regla: todo dato lleva fuente. Lo no encontrado se escribe `no_encontrado`. Nada se deduce.

| Campo | Valor |
|---|---|
| lead_id | {{lead_id o "pendiente"}} |
| slug | {{slug}} |
| Investigado por | {{agente/persona}} |
| Fecha de investigación | {{AAAA-MM-DD}} |
| Fuente de descubrimiento | {{fuente}} — {{fuente_url}} |
| Enriquece a | {{lead_id existente o "—"}} |

---

## 1. Identidad del negocio

| Dato | Valor | Fuente (URL) | Fecha |
|---|---|---|---|
| Nombre publicado | | | |
| Nicho / subnicho | | | |
| Dirección comercial | | | |
| Ciudad / estado | | | |
| Zona horaria | | — | — |
| Sucursales | | | |
| Google Maps | | | |
| Sitio web | | | |
| Instagram | | | |
| Facebook | | | |
| Otras fuentes | | | |

## 2. Canales de contacto empresariales

| Canal | Valor literal publicado | Normalizado | Fuente (URL) | Fecha | Verificado |
|---|---|---|---|---|---|
| Teléfono | | +52 | | | sí/no |
| WhatsApp (publicado como tal) | | +52 | | | sí/no |
| Email (publicado) | | — | | | sí/no |
| Formulario web | | — | | | visible/no |
| DM Instagram/Facebook | | — | | | sí/no |

## 3. Decisor (solo si el negocio lo publica)

| Nombre | Cargo | Fuente (URL) | Fecha |
|---|---|---|---|
| | | | |

## 4. Servicios publicados

| Servicio | Fuente (URL) |
|---|---|
| | |

## 5. Reputación

- Reseñas en Google: {{num}} · Calificación: {{x.x}} · Fecha de consulta: {{AAAA-MM-DD}}
- Reseñas con respuesta del negocio (últimas 20): {{n}}/20
- Citas relevantes (≤20 palabras, sin nombre del autor):
  - "{{cita}}" — {{mes/año}}

## 6. Señales de oportunidad

| Código | Observación concreta | URL | Fecha | Método | Puntos |
|---|---|---|---|---|---|
| | | | | | |

**Señales no verificadas** (no suman): {{lista y motivo}}

## 7. Presencia digital — notas técnicas

- HTTPS: sí/no · Responsive (375 px): sí/no · Copyright: {{año}} · CTA cita/WhatsApp: sí/no
- Agenda en línea: {{dónde / no}} · Click-to-chat WhatsApp: sí/no
- Rendimiento: {{valor}} medido con {{herramienta}} (o "no medido")
- Anuncios activos (Meta Ad Library): sí/no — {{URL}}
- Señales de crecimiento: {{texto + URL}}

## 8. Datos no encontrados vs. no disponibles

**No encontrado** = se consultaron las fuentes accesibles y el dato no aparece publicado (ej. el negocio no publica correo). Va en `campos_no_encontrados` del JSON.

| Campo | Fuentes revisadas |
|---|---|
| {{campo}} | {{URLs}} |

**No disponible** = no se pudo consultar la fuente que lo tendría (bloqueo, error, herramienta no disponible, contenido que requiere iniciar sesión). No implica que el dato no exista. Se anota aquí y en `notas` del CRM.

| Campo / fuente | Motivo (error, bloqueo, herramienta) |
|---|---|
| {{campo}} | {{motivo}} |

## 9. Descalificadores revisados

- [ ] Cerrado / sin actividad 12 meses
- [ ] Cadena corporativa (≥5 sucursales)
- [ ] Fuera de nicho / fuera de México
- [ ] En supresión
- [ ] Ya es cliente / socio / competidor

## 10. Auditoría comercial

> Procedimiento: `.claude/skills/lead-research/SKILL.md`, Paso 5 (Auditoría). Debe ser breve: se lee en 2 minutos.
> Regla de oro: la falta de información pública **no prueba** que falte un proceso interno. Una observación así es HIPÓTESIS o NO VERIFICABLE, nunca HECHO.

### 10.1 Resumen del negocio
{{2–3 líneas: qué vende, dónde, a quién y cómo capta clientes hoy, por ejemplo «anuncio activo en Meta que lleva a WhatsApp»}}

### 10.2 Lo que ya hace bien
- {{HECHO positivo con evidencia, p. ej. «invierte en anuncios desde feb-2026 (URL)», «4.8 en Google con 120 reseñas (URL)», «publica su WhatsApp con enlace directo (URL)»}}

### 10.3 Hallazgos
| # | Área | Hallazgo | Tipo | Evidencia (URL · fecha · método) | Confianza |
|---|---|---|---|---|---|
| 1 | {{captación / conversión / automatización / seguimiento / retención / reputación}} | {{observación concreta}} | {{HECHO / HIPÓTESIS / NO VERIFICABLE}} | {{URL · AAAA-MM-DD · navegador, WebFetch o lectura del anuncio}} | {{alta / media / baja}} |

- **HECHO:** lo observé directamente y cualquiera puede comprobarlo con la URL. Ejemplo: «el enlace del anuncio lleva a un dominio estacionado».
- **HIPÓTESIS:** oportunidad plausible que requiere confirmación con el negocio. Ejemplo: «si todas las citas llegan por chat, es probable que alguien las agende a mano».
- **NO VERIFICABLE:** no hay información suficiente. Ejemplo: «tiempo de respuesta por WhatsApp».

### 10.4 Oportunidades priorizadas (máximo 3)
Puntaje = Impacto (1–3) + Confianza (HECHO alta = 3, HECHO media = 2, HIPÓTESIS = 1) + Relevancia para Web Wizards (1–3) + Facilidad (1–3). Gana el mayor; en empate, gana la que toca ingresos o conversión antes que un detalle técnico.

| Prioridad | Oportunidad | Hallazgos | Impacto | Confianza | Relevancia | Facilidad | Total |
|---|---|---|---|---|---|---|---|
| 1 | | #{{n}} | | | | | |

Por cada oportunidad:
- **Recomendación concreta:** {{qué haría el negocio, en una frase}}
- **Solución de Web Wizards:** {{servicio del catálogo: citas_whatsapp, web_conversion, seguimiento_comercial, reputacion, automatizacion, …}}
- **Qué falta confirmar:** {{solo si es HIPÓTESIS}}

### 10.5 Competencia (opcional, solo con evidencia)
{{1–2 competidores de la misma ciudad y nicho con lo que hacen distinto (URL); si no hay datos suficientes: «no evaluada»}}

### 10.6 Versión para compartir (se envía solo si el negocio acepta la auditoría)
> Formato fijo, listo para pegar en `R-entrega_diagnostico` (`templates/outreach/response-playbook.md`). Lenguaje del cliente, sin puntajes internos, sin jerga, sin precios ni nombres de servicio. Solo HECHOS; las HIPÓTESIS van como pregunta.

- **Lo que ya hacen bien:** {{fortaleza, de §10.2}}
- **1. {{título corto de la prioridad 1}}**
  - Vimos: {{HECHO de §10.3}} ({{URL}})
  - Por qué importa: {{consecuencia para sus pacientes/clientes, sin cifras}}
  - Recomendación: {{qué haría el negocio}}
- **2. {{título corto de la prioridad 2}}**
  - Vimos: {{HECHO}} ({{URL}})
  - Recomendación: {{qué haría el negocio}}
- **3. Una pregunta:** {{HIPÓTESIS como pregunta, p. ej. «¿cómo agendan hoy a quien escribe de noche?»}}

### 10.7 Gancho para el primer contacto
- Observación concreta (HECHO, comprobable en 10 segundos): {{hecho}}
- Reconocimiento positivo (HECHO, si lo hay): {{hecho}}
- Oportunidad que anuncia la auditoría: {{prioridad 1, en una frase}}

## 11. Calificación

> La llena `lead-qualification` con `templates/qualification-scorecard.md`.

## 12. Observaciones del calificador / revisor

-

## 13. Historial

- {{AAAA-MM-DD}} — creado por {{agente}}
