# Accesos demo — Tayco CRM

**URL:** https://tayco-crm-production.up.railway.app

| Rol | Nombre | Correo | Contraseña | Primer lugar a probar |
|---|---|---|---|---|
| Administrador | Xavier Portas · Nodo | admin@tayco.mx | `Tayco2026!` | Configuración → Integraciones (11 conectores) y Equipo → Guardias |
| Marketing | Mariana Ruiz de Chávez | marketing@tayco.mx | `Tayco2026!` | Dashboards → Marketing (KPIs, CPL, etiquetas, export) y Campañas |
| Gerencia | Gaby Ceballos | gerencia@tayco.mx | `Tayco2026!` | Dashboards → Ventas y Equipo → Guardias y ruleta |
| Dirección | Dirección Tayco | direccion@tayco.mx | `Tayco2026!` | Dashboards → Dirección |
| Vendedor | Jorge Luis León | vendedor@tayco.mx | `Tayco2026!` | Mi día en el celular, Lead 360, Conversaciones, resumen IA |

- En el login hay botones de **acceso rápido por rol** (un toque) y un desplegable para probar manualmente con correo y contraseña.
- Todos los usuarios pueden activar **2FA (TOTP)** desde el avatar de arriba a la derecha → *Activar 2FA* (QR + secreto + código de 6 dígitos).
- Otros vendedores de prueba: `leticia@tayco.mx`, `martha@tayco.mx`, `lilianne@tayco.mx`, `rebeca@tayco.mx`, `victor@tayco.mx`; marketing `alejandro@tayco.mx`; gerencia `alberto@tayco.mx`. Misma contraseña `Tayco2026!`.
- **Integraciones:** todas funcionan en modo demo sin llaves. Para conectar en vivo: Configuración → Integraciones → pegar llaves (se cifran con AES-256-GCM) o configurar variables de entorno listadas en `.env.example`. OAuth disponible para Google (login + Ads), Meta/Instagram y TikTok cuando las variables de app estén definidas.
- **Webhooks listos:** `https://tayco-crm-production.up.railway.app/api/webhooks/whatsapp`, `/api/webhooks/meta/lead`, `/api/webhooks/leads` (header `x-api-key`), `/api/webhooks/twilio/voice`.
- **Google OAuth:** el botón “Continuar con Google” ya está en el login; se activa al definir `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI=https://tayco-crm-production.up.railway.app/api/oauth/google_oauth/callback`.

**Seguridad activa:** scrypt, cookie httpOnly + SameSite, CSRF por sesión, bloqueo tras 5 intentos, rate limiting, 2FA TOTP, RBAC en backend, cifrado AES-256-GCM de credenciales, Helmet/CSP/HSTS, bitácora de auditoría.

**PWA:** la app es instalable (manifest + service worker). En escritorio o Android usa “Instalar app” en el menú lateral / “Más”; en iPhone: Compartir → Agregar a pantalla de inicio. Si se corta la conexión aparece el indicador “Sin conexión · datos en caché”.

**Nuevo en esta versión:** Pipeline con pronóstico, % de probabilidad y alertas de estancadas; Leads con archivados y chip “Regresó”; Campañas con Gastos fijos de marketing que se suman al CPL; Configuración con pestañas General (marca/contacto) e Integraciones; Conversaciones con conteo de mensajes y chip IA activa.
