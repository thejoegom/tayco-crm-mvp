# MEMORY — crm-tayco

## Estado
- Frontend React 18 + Vite + CSS propio (`src/styles.css`). Backend Express + `node:sqlite` (`server/`).

## Ronda 1 — UI/UX responsive (aplicado y verificado)
- `.page-wrap` anima solo opacity (sin fill-mode) → modales fixed centrados tras scroll.
- Sidebar colapsado con botón expandir 38x38; en <=980 `.collapse-btn` oculto; drawer cierra con overlay/Escape. Scroll reset en cambio de ruta (`Shell`).
- Chat móvil en 2 grupos; touch targets 44/46 px; KPIs con wrap; tabs Dashboards/Equipo cortos; tablas sticky primera columna; Pipeline carrusel 82vw + snap; login slideshow grid + dots 44; modales con scroll interno y footer wrap.

## Ronda 2 — Lógica CRM + PWA (aplicado y verificado)
- `enrich()` agrega `stageDays` (días desde último `stage_change` o `created_at`), `returnedCount`/`returnedAt` (eventos `duplicate`), `archived`.
- Pipeline: probabilidad por etapa (2/10/25/50/100/0), Pronóstico ponderado, `⚠ N estancadas` por columna, chips `En etapa`, `Sin tocar`, `Score IA`, valor o "Monto por definir", filtros Todas/Estancadas/Sin tocar.
  - Regla estancada: abierta && `staleHours >= 24` && (`lastContactAt === null` || `stageDays >= 3`). Sin tocar: abierta sin contacto y `staleHours >= 4`.
- Leads: `archived=1` filtra `l.archived = 1` (si no, `= 0`); toggle "Ver archivados"; chip "Regresó"; LeadDetail: Archivar/Restaurar (admin/gerencia) + copiar ID (toast "ID copiado").
- Gastos fijos: `GET/PUT /api/marketing-costs` (settings `marketing_fixed_costs`); `dashboardMarketing` suma fijos a `investment` y `cpl` (devuelve `fixedCosts`, `mediaSpend`); Campañas tiene tarjeta editable (gerencia solo lectura) y KPI "Inversión total del mes"; CPL por canal/campaña sigue solo con pauta.
- Conversaciones: `msgCount` + chip "IA activa" (`iaActive` en `/api/conversations`).
- Configuración: `/api/settings/general` (GET/PUT admin) → keys `brand_*` en settings y `brand` de `/api/meta`; `Integraciones.jsx` ahora es "Configuración" con tabs General (form + preview) e Integraciones; `Shell` aplica `--teal`/`--amber` y muestra `brand.name`/logo.
- Seed: citas en horario laboral (visita mañana 11:00, llamada hoy 17:00 o mañana 10:00, visita pasado mañana 13:00), sin duplicar a Eduardo.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (network-first navegación, cache-first assets, nunca `/api/`, limpia cachés viejas), `index.html` meta/links, registro SW en `main.jsx` solo PROD; Helmet CSP `workerSrc`/`manifestSrc`; Shell: botón "Instalar app" (`beforeinstallprompt`/iOS toast) y chip offline en topbar.
- Touch móvil: `.chip button` 44x44, dots login 44x44, filas demo credenciales 44, tabs `min-width/min-height:44px`.

## Verificación
- `npm run build` OK. API nueva probada (admin/vendedor/gerencia) y seed en DB en memoria. Playwright: overflow 0 a 320/360/430, SW registrado, modal centrado, sidebar 252→78→252.

## Pendiente / nota
- Proceso externo en puerto 8787 puede tener código servidor viejo: reiniciar `npm start` para tomar los endpoints nuevos. No hay commit.
