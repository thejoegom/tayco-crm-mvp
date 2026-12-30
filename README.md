# Tayco CRM · MVP

> **Simple por fuera, ordenado por dentro.** CRM inmobiliario con IA para Grupo Tayco / Nodo.
> Implementación del plan de acción y primera arquitectura: normalización, permisos por rol, PWA mobile-first para vendedores, dashboards de marketing/ventas/dirección, conectores listos (modo demo → llave/OAuth) y seguridad desde el día 1.

---

## 1. Accesos demo

**URL de la app (Railway, demo en vivo):** https://tayco-crm-production.up.railway.app
**Repositorio GitHub:** https://github.com/thejoegom/tayco-crm-mvp

| Rol | Nombre | Correo | Contraseña | Qué probar |
|---|---|---|---|---|
| **Administrador** | Xavier Portas · Nodo | `admin@tayco.mx` | `Tayco2026!` | Todo: Configuración → Integraciones, Usuarios, Guardias, auditoría, 2FA en el perfil |
| **Marketing** | Mariana Ruiz de Chávez | `marketing@tayco.mx` | `Tayco2026!` | Dashboards → Marketing, Campañas, etiquetas de IA, exportar Excel |
| **Gerencia** | Gaby Ceballos | `gerencia@tayco.mx` | `Tayco2026!` | Dashboard Ventas, Equipo → Guardias y ruleta (editar turnos), reasignar leads |
| **Dirección** | Dirección Tayco | `direccion@tayco.mx` | `Tayco2026!` | Dashboard Dirección (salud del negocio, tendencia 12 meses, top 5) |
| **Vendedor** | Jorge Luis León | `vendedor@tayco.mx` | `Tayco2026!` | **Mi día** en celular, Lead 360, conversaciones, etiquetas, etapa, resumen IA |

- En la pantalla de login hay **botones de acceso rápido** por rol (un toque) y un desplegable con los correos para probar manualmente.
- También existen usuarios adicionales de vendedores (`leticia@`, `martha@`, `lilianne@`, `rebeca@`, `victor@`) y gerencia/marketing (`alberto@`, `alejandro@`), todos con `Tayco2026!`.
- **2FA (TOTP):** cualquier usuario puede activarlo desde su perfil (avatar arriba a la derecha → *Activar 2FA*): muestra QR + secreto y pide el código de 6 dígitos. Al activarlo, el login pide el código después de la contraseña. Se puede desactivar con el mismo código.
- **Demo mode:** `DEMO_MODE=true` habilita los accesos rápidos. En producción real: `DEMO_MODE=false` y cambia/elimina las cuentas demo.

---

## 2. Qué incluye el MVP (Fase 1)

| Módulo | Ruta | Qué hace |
|---|---|---|
| **Mi día** | `#/mi-dia` | Guardia activa, KPIs, leads nuevos, pendientes sin tocar +4 h, citas próximas, “Sin asignar”. Acciones Llamar / WhatsApp / Atender en 3 toques. Optimizado para celular (barra inferior de 5 destinos). |
| **Leads** | `#/leads` | Lista normalizada con búsqueda, filtros en chips (nuevos, sin tocar, abiertos, etapa, canal, etiqueta, vendedor), **Ver archivados**, chip **Regresó** para leads repetidos, export Excel/CSV (solo roles con permiso) y tarjetas mobile. El origen es **un icono de canal**; la campaña vive en tooltip y en “Más datos”. |
| **Lead 360** | `#/leads/:id` | Ficha única: cabecera con estado y acciones, riel de etapas, etiquetas confirmadas + sugeridas por IA, cronología, conversación WhatsApp embebida (texto + archivos de Biblioteca), notas, citas, reasignación, resumen IA y “Más datos” colapsable. |
| **Pipeline** | `#/pipeline` | Kanban por etapa (Prospecto → Contactado → Visita → Cotización → Ganado / Perdido) con la misma data de Leads. Por columna: valor, % de probabilidad y **estancadas**; encabezado con **Pronóstico** (valor × probabilidad); tarjetas con días en etapa, “sin tocar” y Score IA; filtros Todas / Estancadas / Sin tocar. Arrastrar y soltar en escritorio; carrusel con snap en móvil. |
| **Conversaciones** | `#/conversaciones` | Bandeja de chats por lead con autor (Lead / IA / Asesor), hora, plantillas rápidas, adjuntar archivos de Biblioteca y ventana 24 h. |
| **Biblioteca** | `#/biblioteca` | Archivos aprobados para compartir (brochure, mapa, precios, fotos), contador de envíos y alta para admin/marketing. |
| **Dashboards** | `#/dashboards` | **Marketing** (Mariana, Xavier, Alejandro): KPIs, captación 12 meses, origen por canal, embudo, CPL por canal/campaña, etiquetas como dimensión (vivir/invertir, presupuesto), campañas activas, export CSV/PDF. **Ventas** (gerencia): pipeline, desempeño por vendedor, actividades, motivos de pérdida. **Dirección**: salud, tendencia 12 meses, top 5. **IA & Seguimiento**: conversaciones, brochure, etiquetas aceptadas, costo estimado y presupuesto. |
| **Campañas** | `#/campanas` | Alta/edición de campañas con canal, desarrollo, presupuesto mensual y estado + **Gastos fijos de marketing** (agencia, CRM, community manager…): se suman a la pauta para calcular la inversión total y el CPL real. |
| **Desarrollos** | `#/desarrollos` | Catálogo de proyectos + biblioteca + campañas. Mapa de disponibilidad de lotes queda como Fase 2 con su lugar reservado. |
| **Automatizaciones** | `#/automatizaciones` | Secuencia T0 / +10 min / +24 h, reglas de asignación (guardia titular), corte al responder, umbral de auto-etiqueta IA, alerta “sin tocar”. |
| **Equipo** | `#/equipo` | Usuarios (alta, rol, activar/desactivar), **Guardias y ruleta** editables en cuadrícula semanal (clic rota: vacío → 00:00–14:29 → 14:30–23:59 → Todo el día), grupos de asignación, configuración de duplicados. |
| **Configuración** | `#/configuracion` | Dos pestañas: **General** (nombre, descripción, contacto, logo y colores de marca aplicados en vivo) e **Integraciones** (hub de 11 conectores con modo demo, llaves cifradas, prueba de conexión real, OAuth y bitácora de auditoría). |
| **PWA instalable** | — | `manifest.webmanifest`, service worker con caché del shell y assets (nunca `/api/`), iconos 192/512/maskable/apple, botón “Instalar app” en sidebar y menú móvil, indicador “Sin conexión · datos en caché”. |
| **Mi rendimiento** | `#/mi-rendimiento` | Vista personal del vendedor: sus leads por etapa, ganados, valor del pipeline y alertas. |

**Roles y permisos** (aplicados en backend con middleware y en la UI con rutas guardadas):

- **Vendedor:** solo su cartera; crea/edita sus leads, etiquetas, notas, mensajes, citas; no exporta la base ni ve dashboards globales ni configuración.
- **Marketing:** dashboards Marketing/Ventas/Dirección/IA, campañas CRUD, lectura/export de leads, etiquetas; no edita conversaciones ni configuración técnica.
- **Gerencia:** dashboards, leads (lectura, reasignar, mover etapas), edita guardias y usuarios del equipo (no configuración técnica).
- **Dirección:** lectura de todo + export + dashboards.
- **Admin:** todo + usuarios + integraciones + auditoría.

---

## 3. Integraciones / puertos de conexión listos

Todo funciona en **modo demo** sin llaves. Al guardar credenciales en *Configuración → Integraciones* se cifran con **AES-256-GCM** y se enmascaran (`••••••••`); la API nunca devuelve el secreto. Cada tarjeta tiene **Probar conexión** (llamada real al API si hay credenciales) y, donde aplica, **Conectar con OAuth**.

| Proveedor | Tipo | Variables de entorno | Webhook / callback |
|---|---|---|---|
| **WhatsApp Cloud API** | keys + Embedded Signup | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | `GET/POST /api/webhooks/whatsapp` |
| **Meta Lead Ads · Facebook** | OAuth | `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_PAGE_ACCESS_TOKEN` | `GET/POST /api/webhooks/meta/lead` |
| **Instagram Messaging** | OAuth | `META_APP_ID`, `META_APP_SECRET`, `INSTAGRAM_BUSINESS_ID` | vía webhook Meta |
| **Google OAuth · Login** | OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | `/api/oauth/google_oauth/callback` |
| **Google Ads** | OAuth | `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_REFRESH_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID` | `/api/oauth/google_ads/callback` |
| **Twilio · Voz y SMS** | keys | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | `POST /api/webhooks/twilio/voice` (TwiML) |
| **Asistente IA · OpenRouter** | keys | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_PREMIUM_MODEL` | — |
| **Correo transaccional (Resend / SMTP)** | keys | `RESEND_API_KEY`, `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | — |
| **TikTok Lead Generation** | OAuth | `TIKTOK_APP_ID`, `TIKTOK_APP_SECRET`, `TIKTOK_ACCESS_TOKEN`, `TIKTOK_ADVERTISER_ID` | `/api/oauth/tiktok/callback` |
| **Portales inmobiliarios** | keys/webhook | `PORTAL_API_KEY`, `PORTAL_WEBHOOK_SECRET` | `POST /api/webhooks/leads` |
| **API Hub · Webhooks y API keys** | keys | `API_HUB_KEY`, `WEBHOOK_OUTBOUND_URL` | `POST /api/webhooks/leads` con header `x-api-key` |

- **OAuth:** los botones de OAuth redirigen al proveedor cuando las variables de la app están definidas; si faltan, la propia UI dice exactamente cuáles. El callback intercambia el código, guarda el token cifrado y etiqueta la cuenta conectada.
- **Webhook de ejemplo (API Hub):**
  ```bash
  curl -X POST https://TU-APP/api/webhooks/leads \
    -H "Content-Type: application/json" -H "x-api-key: $API_HUB_KEY" \
    -d '{"name":"Ana Prueba","phone":"55 1234 5678","channel":"facebook","source":"Formulario FB","message":"Hola, quiero informes"}'
  ```
  El lead se normaliza (teléfono E.164, email minúsculas), se deduplica por teléfono/correo, se asigna a la guardia activa y aparece en **Mi día** del vendedor con su notificación.
- **Documentación viva:** `GET /api/docs`.
- **Google Login:** ya existe el botón “Continuar con Google” en el login y el flujo `/api/auth/google/start` + callback. Sin `GOOGLE_CLIENT_ID/SECRET` avisa con un mensaje claro; al agregarlas funciona y solo permite correos ya dados de alta en el CRM.

---

## 4. Seguridad implementada

- **Contraseñas:** hash `scrypt` (N=16384, r=8, p=1) con salt único por usuario. Nunca en texto plano.
- **Sesiones:** cookie `httpOnly`, `SameSite=Lax`, `Secure` en producción, 7 días, hash SHA-256 del token en base de datos; se revocan al desactivar usuario o cerrar sesión.
- **CSRF:** token por sesión que el frontend envía en `x-csrf-token` en todo POST/PUT/PATCH/DELETE (excepto login y webhooks).
- **Fuerza bruta:** límite de intentos por IP (`express-rate-limit`) + bloqueo de cuenta 15 min tras 5 intentos fallidos.
- **2FA:** TOTP RFC 6238 (implementación propia con `node:crypto`, sin dependencias), QR + secreto, ventana ±30 s, código obligatorio en login si está activo; activar/desactivar desde el perfil.
- **Cifrado en reposo:** credenciales de integraciones y secretos TOTP con AES-256-GCM (clave derivada de `ENCRYPTION_KEY`/`SESSION_SECRET`).
- **Cabeceras:** Helmet con CSP estricta (`script-src 'self'`, sin objetos, sin frames), HSTS en producción, `Referrer-Policy`, `X-Content-Type-Options`, etc.
- **Validación:** Zod en entradas críticas (login, alta de lead, usuarios) + normalización de teléfono/email + deduplicación por restricciones de negocio.
- **RBAC:** middleware `requireRole` y alcance por dueño en leads; el vendedor no puede leer ni exportar leads de otros ni ver dashboards/config.
- **Auditoría:** tabla `audit_log` para login, cambios de lead, export, integraciones, guardias, usuarios, OAuth y pruebas de conexión.
- **Webhooks:** verificación de `hub.verify_token` (GET) y opción de API key para API Hub; Twilio responde TwiML.
- **Privacidad de logs:** los errores no imprimen secretos; las respuestas de integraciones siempre enmascaran campos `secret: true`.
- **Producción:** usa `ENCRYPTION_KEY`, `SESSION_SECRET` y `COOKIE_SECURE=true`; pon `DEMO_MODE=false` para desactivar accesos rápidos.
- **Pendiente recomendado antes de datos reales:** rotar contraseñas demo, activar 2FA obligatorio para admin/gerencia, política de contraseñas (ya exige 8+ al crear), verificación de firma `X-Hub-Signature-256` de Meta (hook preparado con `WHATSAPP_APP_SECRET`), pentest externo y backups de BD.

---

## 5. Arquitectura

```
crm-tayco/
├─ server/
│  ├─ index.js          API Express + RBAC + auth + dashboards + webhooks + OAuth
│  ├─ db.js / schema.js SQLite (node:sqlite, sin dependencias nativas) + auto-seed
│  ├─ seed.js           Datos demo realistas de Tayco (506 leads, 12 meses, 12 usuarios)
│  ├─ security.js       scrypt, AES-256-GCM, TOTP, tokens
│  └─ integrations.js   Catálogo de conectores, pruebas reales, envío WA/email/IA, OAuth
├─ src/
│  ├─ main.jsx / App.jsx / auth.jsx / api.js
│  ├─ components/       Shell (sidebar, topbar, búsqueda global, notificaciones, perfil/2FA), UI, NewLeadModal
│  ├─ pages/            Login, MiDía, Leads, LeadDetail, Pipeline, Conversaciones, Biblioteca, Dashboards, Campañas, Desarrollos, Automatizaciones, Equipo, Integraciones, MiRendimiento
│  └─ styles.css        Sistema de diseño (tokens, animaciones, responsive, mobile-first)
├─ dist/                Build de Vite servido por Express
├─ data/crm.db          SQLite local (se crea y siembra solo al primer arranque)
├─ .env.example         Todas las variables de entorno
└─ railway.json         Config de despliegue
```

- **Backend:** Node 22+ (probado en 24), Express, SQLite nativo (`node:sqlite`), Zod, Helmet, rate-limit, qrcode. Cero servicios externos obligatorios.
- **Frontend:** React 18 + Vite, React Router (HashRouter para funcionar en cualquier hosting estático), Recharts, lucide-react, CSS propio.
- **Modelo normalizado:** `leads` (identidad + etapa + dueño) + `lead_tags` N:M + `events` append-only (cronología) + `messages` + `campaigns`/`campaign_budgets` + `channels` con `icon_key` + `stages` + `guardias` + `integrations` + `audit_log`.
- **IA:** OpenRouter real cuando hay API key; en demo responde localmente sin costo. El resumen IA del lead se guarda en la ficha y en la cronología.
- **Email transaccional:** adaptador listo (Resend por API o SMTP vía nodemailer dinámico). Sin llave queda en modo demo.

---

## 6. Correr localmente

Requisitos: Node.js ≥ 22.5 (usa `node:sqlite`) y npm.

```bash
npm install
cp .env.example .env        # opcional: edita llaves/secretos
npm run build               # compila el frontend a dist/
npm start                   # http://localhost:8787  (sirve API + frontend)
# desarrollo con hot reload:
npm run dev                 # API 8787 + Vite 5173 (proxy /api)
# reiniciar base demo:
npm run seed
```

- La base demo se crea automáticamente en `data/crm.db` si no hay usuarios.
- Para persistencia en producción monta un volumen y define `DB_PATH=/data/crm.db` (o migra a Postgres en Fase 2).

---

## 7. Despliegue

- **Railway:** `railway init -n tayco-crm` + `railway up` (o conecta el repo de GitHub). `railway.json` define build `npm run build`, start `npm run start` y healthcheck `/api/health`. Luego `railway domain` para el dominio público.
- **Variables recomendadas en producción:** `NODE_ENV=production`, `APP_URL=https://tu-dominio`, `SESSION_SECRET` y `ENCRYPTION_KEY` aleatorios de 64+ caracteres, `COOKIE_SECURE=true`, `DEMO_MODE=false` (o `true` si es demo pública). Las llaves de integraciones pueden ir como variables de entorno o guardarse desde el panel admin.
- **GitHub Pages / hosting estático:** el frontend usa HashRouter y puede servirse estático, pero la API (auth, webhooks, cifrado, IA) requiere el servidor Node.

---

## 8. Verificación realizada

- Pruebas E2E con Playwright (Chromium headless): login demo por rol (admin, marketing, gerencia, dirección, vendedor), navegación por todos los módulos, cambio de etapa, envío de mensaje, resumen IA, guardado y prueba de integración, modal 2FA con QR, alta de lead; viewport escritorio 1440×900 y móvil 390×844 (iPhone-like), sin errores de consola de la app.
- Pruebas de API: health, login, RBAC (vendedor 403 en dashboards/export; marketing 403 guardando integraciones), guardado cifrado y prueba real de Twilio con credenciales inválidas (responde error controlado de Twilio), métricas de los 4 dashboards, gastos fijos, configuración general, archivados y `stageDays`/`returnedCount`.
- Auditoría responsiva automatizada con Playwright en **12 viewports** (320×568, 360×640, 375×667, 390×844, 412×915, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080): 0 overflow horizontal, 0 controles táctiles <44 px, modales centrados en viewport tras scroll, sidebar 252↔78 px, header de chat móvil en una línea.
- PWA verificada: service worker activo, manifest con iconos y shortcuts, chip offline funcional.
- **Lógica pulida a partir del CRM anterior (solo lectura):** alertas de estancamiento y pronóstico en Pipeline, archivados y leads que regresan, gastos fijos de marketing sumados al CPL, configuración general/marca, citas en horario laboral y conteo de mensajes/IA activa en Conversaciones. La sesión de inspección fue de solo lectura y no se modificó nada en el sistema anterior.

---

## 9. Fase 2 (backlog ya priorizado en el plan)

Agenda + sincronización con Google Calendar · campañas masivas/mailing · cotizaciones PDF · mapa de disponibilidad de lotes · Mi Tarjeta Virtual · CallForce/llamadas con grabación · chat “preguntar a los datos” · constructor visual de workflows · API Hub extendido · X-Mail · Redes Sociales · planes de créditos IA con cobro.

## 10. Notas del MVP

- El diseño visual y los textos siguen el PDF **Plan de Acción y Primera Arquitectura** (paleta petróleo/teal/ámbar, tipografía Segoe UI, componentes y flujos).
- Los datos (leads, presupuestos, conversaciones) son **demo ilustrativa** generados por `server/seed.js`; las tarifas de IA y mensajería son supuestos a validar.
- En Railway la base SQLite vive en el sistema de archivos efímero del servicio: si se redespliega, se vuelve a sembrar la demo. Para conservar cambios, monta un volumen y define `DB_PATH=/data/crm.db` (o migra a Postgres en Fase 2).
- Créditos: Nodo · Grupo Tayco · 30 dic 2026.

---

## 11. Enlace y despliegue

| Recurso | URL |
|---|---|
| **App demo en vivo** | https://tayco-crm-production.up.railway.app |
| **Healthcheck** | https://tayco-crm-production.up.railway.app/api/health |
| **Proyecto Railway** | https://railway.com/project/47df2191-88ed-42b5-9cb1-089c54bc156e |
| **Repositorio GitHub** | https://github.com/thejoegom/tayco-crm-mvp |

Variables configuradas en Railway: `NODE_ENV=production`, `DEMO_MODE=true`, `COOKIE_SECURE=true`, `SESSION_SECRET` y `ENCRYPTION_KEY` aleatorios de 64 caracteres, `APP_URL=https://tayco-crm-production.up.railway.app`. Para conectar integraciones en vivo agrega las llaves de la sección 3 en Railway → Variables (o desde Configuración → Integraciones en la app).
