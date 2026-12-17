# Tareas — Spec 014: Filtro de Mes y Año en el Panel de Administración

Basado en: `specs/014-filtro-mes-ano-admin/spec.md` (`Estado: aprobada`) y `specs/014-filtro-mes-ano-admin/plan.md`.
Regla de ejecución: **una sola tarea cada vez**, **tests primero (en rojo)**, luego código mínimo hasta ponerlos en verde.

---

- [x] **T1. Tipos de período y funciones puras con zona horaria `America/Santiago` (tests primero).** RF-2, RF-3, RF-4, RF-5, RF-10, RNF-4, RNF-5, CL-1, CL-2, CL-4, CL-5, CL-6, CL-7
  - Archivos: `src/lib/__tests__/admin-quotes-logic.test.ts`, `src/lib/admin-types.ts`, `src/lib/admin-quotes-logic.ts`.
  - Alcance: agregar `PeriodFilter`, `MonthOption` y campos opcionales `year`/`month` en `QuoteFilters`; implementar `getChileYearMonth`, `getCurrentChileYear`, `getAvailableYears`, `resolvePeriodSelection`, `isPeriodFilterActive`, `formatPeriodLabel`, `filterQuotesByPeriod`, `parseExportPeriodParams` (tratando vacíos como ausentes y rechazando `month` sin `year` o fuera de rango), `formatQuotesCsvFilename` y `formatCsvExportAuditAction` (preservando el mensaje histórico exacto); extender `filterQuotes` y `hasActiveQuoteFilters`.
  - Hecho cuando: todos los tests unitarios nuevos y existentes en `src/lib/__tests__/admin-quotes-logic.test.ts` pasan en verde (incluyendo bordes UTC vs `America/Santiago`, `createdAt` inválido y parámetros de exportación inválidos).

- [x] **T2. Validación server-side de `year` y `month`, nombre de archivo y auditoría en `GET /api/admin/cotizaciones/export` (tests primero).** RF-5, RF-10, RF-11, RNF-4, RNF-5, CL-3, CL-4, CL-7, CL-8
  - Archivos: `src/app/api/admin/__tests__/admin-routes.test.ts`, `src/app/api/admin/cotizaciones/export/route.ts`.
  - Alcance: validar `year` y `month` con `parseExportPeriodParams` (respondiendo `400` ante valores inválidos o `month` sin `year`, y tratando `""` como ausente), filtrar cotizaciones combinando período en `America/Santiago` + filtros de tabla, responder `409` con `0` filas, descargar CSV con nombre descriptivo por período y registrar auditoría con `formatCsvExportAuditAction`.
  - Hecho cuando: todos los tests de `src/app/api/admin/__tests__/admin-routes.test.ts` pasan en verde, cubriendo `200` por mes/año, año completo, histórico, intersección con filtros, `400` por parámetros inválidos y `409` por período vacío.

- [x] **T3. Componente `AdminPeriodFilterBar` y estilos Platino & Aqua Splash accesibles y responsivos (tests primero).** RF-1, RF-3, RF-4, RF-8, RNF-1, RNF-2, RNF-3, CL-1, CL-2
  - Archivos: `src/components/__tests__/AdminPeriodFilterBar.test.tsx`, `src/components/AdminPeriodFilterBar.tsx`, `src/components/admin-panel.css`.
  - Alcance: crear `<AdminPeriodFilterBar />` con `<section aria-label="Filtro por período">`, `<label>` explícitos para `Año` y `Mes`, insignia de período activo con `tabular-num` y botón `"Ver todo el histórico"` visible solo cuando hay período activo; añadir estilos `.pnl-period-bar*` en `src/components/admin-panel.css` usando únicamente Platino & Aqua Splash, `Host Grotesk`, `min-height: 44px`, cero `text-transform: uppercase` y layout responsivo sin desborde desde `360 px`.
  - Hecho cuando: `src/components/__tests__/AdminPeriodFilterBar.test.tsx` y `src/lib/__tests__/palette-audit.test.ts` pasan en verde y no existe ningún `text-transform: uppercase` en los estilos nuevos.

- [x] **T4. Sincronización del selector en `AdminPanelApp`, estados vacíos por período en `AdminDashboardView` y `AdminLeadsView`, y exportación CSV (tests primero).** RF-1, RF-2, RF-4, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RNF-1, RNF-2, RNF-5, CL-1, CL-2, CL-3, CL-8
  - Archivos: `src/components/__tests__/AdminPanelApp.test.tsx`, `src/components/AdminPanelApp.tsx`, `src/components/AdminDashboardView.tsx`, `src/components/AdminLeadsView.tsx`.
  - Alcance: gestionar `periodFilter` en `AdminPanelApp` (iniciando en histórico completo y conservándolo en memoria al pasar por `Control de plataforma`), mostrar `<AdminPeriodFilterBar />` solo en `Resumen y estadísticas` y `Base de cotizaciones`, actualizar el contador lateral con `periodQuotes.length`, pasar `year`/`month` en `buildExportUrl` desde ambas vistas comerciales, diferenciar base histórica vacía vs período vacío en `AdminDashboardView` y `AdminLeadsView`, mostrar denominador explícito `"Mostrando X de Y cotizaciones en <período>"` y habilitar `"Limpiar filtros"` también con período activo para restablecer tabla + período.
  - Hecho cuando: todos los tests nuevos y existentes en `src/components/__tests__/AdminPanelApp.test.tsx` pasan en verde cubriendo sincronización, selección directa de mes, retorno a `"Todos los años"`, conservación al navegar a vistas de `Super Admin`, edición de estado sin perder período, estados vacíos y exportación CSV.

- [x] **T5. Validación integral de suite de tests, tipos y build de producción.** RNF-1, RNF-2, RNF-3, RNF-4, RNF-5
  - Alcance: ejecutar `npm test`, `npm run typecheck` y `npm run build` verificando cero errores, cero regresiones en Spec 009 y cumplimiento completo de `palette-audit.test.ts`.
  - Hecho cuando: `npm test`, `npm run typecheck` y `npm run build` terminan con código de salida `0`.
