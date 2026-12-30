# Correo para colaboradores — Tayco CRM (borrador listo)

**Para:** jorge@webi.mx, axel@webi.mx
**Asunto:** Tayco CRM MVP en vivo — accesos por rol y enlace

Hola Jorge y Axel,

Ya está listo el MVP de Tayco CRM para probarlo en vivo:
**https://tayco-crm-production.up.railway.app**

Entren con el botón rápido de su rol o con correo/contraseña. Todos usan la contraseña temporal **Tayco2026!** (cámbienla o activen 2FA desde el avatar → Mi cuenta → Activar 2FA).

| Rol | Nombre | Correo | Qué probar |
|---|---|---|---|
| Administrador | Xavier Portas | admin@tayco.mx | Configuración → Integraciones, Usuarios, Guardias, auditoría |
| Marketing | Mariana Ruiz | marketing@tayco.mx | Dashboards → Marketing, Campañas, etiquetas IA, export |
| Gerencia | Gaby Ceballos | gerencia@tayco.mx | Dashboard Ventas, Guardias y ruleta, reasignar leads |
| Dirección | Dirección Tayco | direccion@tayco.mx | Dashboard Dirección (salud, tendencia, top 5) |
| Vendedor | Jorge Luis León | vendedor@tayco.mx | Mi día móvil, Lead 360, conversaciones, resumen IA |

**Lo que incluye:**
- Mobile-first para vendedores (Mi día, acciones en 3 toques, PWA instalable) y dashboards para marketing, gerencia y dirección.
- Normalización y deduplicación por teléfono/correo, etiquetas como dimensión y canal como un solo icono.
- 11 puertos de integración listos (WhatsApp Cloud API, Meta Lead Ads/IG, Google OAuth/Ads, Twilio, OpenRouter IA, Resend/SMTP, TikTok, portales, API Hub). Sin llaves funcionan en modo demo; al pegar la llave o hacer OAuth quedan conectados y cifrados con AES-256-GCM.
- Seguridad: scrypt, CSRF, cookie httpOnly, bloqueo por intentos, 2FA TOTP, RBAC, CORS/CSP/Helmet, cifrado de secretos y bitácora de auditoría.
- Webhooks: `/api/webhooks/whatsapp`, `/api/webhooks/meta/lead`, `/api/webhooks/leads` (API key), `/api/webhooks/twilio/voice`.

**Repositorio:** https://github.com/webi88/tayco-crm (pendiente replicar en la cuenta `thejoegom` cuando se autorice GitHub en el equipo; el código y el deploy ya están completos).

Cualquier llave o variable de entorno se agrega en Railway → Variables o desde Configuración → Integraciones. La guía completa está en el README del repo.

Saludos,
Nodo
