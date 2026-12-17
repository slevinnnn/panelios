# Plan Técnico — Spec 014: Filtro de Mes y Año en el Panel de Administración

Basado en: `specs/014-filtro-mes-ano-admin/spec.md` (`Estado: aprobada`).
Stack del proyecto: Next.js 15 (App Router, runtime Node.js), React 19, TypeScript 5.7, CSS modular (`src/components/admin-panel.css`, identidad **Platino & Aqua Splash**, tipografía `Host Grotesk`), `lucide-react`, Vitest + Testing Library + jsdom.

---

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/admin-types.ts` *(extensión retrocompatible)* | Agrega `PeriodFilter` (`{ year: number \| "all"; month: number \| "all" }`), `MonthOption` (`{ value: number; label: string }`), y extiende `QuoteFilters` con `year?: number \| "all"` y `month?: number \| "all"`. | RF-1, RF-3, RF-4, RF-6, RNF-5 |
| `src/lib/admin-quotes-logic.ts` *(extensión retrocompatible)* | Agrega funciones puras de período en zona horaria `America/Santiago` con `now: Date` inyectable: `ADMIN_TIMEZONE`, `SPANISH_MONTH_OPTIONS`, `INITIAL_PERIOD_FILTER`, `getChileYearMonthFromDate`, `getChileYearMonth`, `getCurrentChileYear`, `getAvailableYears`, `resolvePeriodSelection`, `isPeriodFilterActive`, `formatPeriodLabel`, `filterQuotesByPeriod`, `parseExportPeriodParams`, `formatQuotesCsvFilename` y `formatCsvExportAuditAction`. Extiende `filterQuotes` y `hasActiveQuoteFilters` de forma retrocompatible para aceptar `year` y `month`. | RF-2, RF-3, RF-4, RF-5, RF-8, RF-10, RNF-4, RNF-5, CL-1, CL-2, CL-4, CL-5, CL-6, CL-7 |
| `src/app/api/admin/cotizaciones/export/route.ts` *(actualizado)* | Lee `year` y `month` desde query params, los valida con `parseExportPeriodParams` (tratando `""` como ausente y rechazando `400` ante valores inválidos o `month` sin `year`), filtra las cotizaciones combinando período + filtros de tabla, genera el nombre de archivo con `formatQuotesCsvFilename` y registra en auditoría con `formatCsvExportAuditAction`. | RF-5, RF-10, RF-11, RNF-4, RNF-5, CL-3, CL-4, CL-7 |
| `src/components/AdminPeriodFilterBar.tsx` *(nuevo)* | Barra semántica accesible (`<section aria-label="Filtro por período">`) con selectores etiquetados `Año` (`Todos los años` + años disponibles) y `Mes` (`Todos los meses` + `Enero`..`Diciembre`), insignia visible del período activo (`Histórico completo`, `Año 2026`, `Abril 2026`) y botón `"Ver todo el histórico"` visible solo cuando hay período activo (`>= 44 px`). | RF-1, RF-3, RF-4, RF-8, RNF-1, RNF-2, RNF-3, CL-1, CL-2 |
| `src/components/AdminPanelApp.tsx` *(actualizado)* | Mantiene el estado `periodFilter` inicializado en `INITIAL_PERIOD_FILTER` (conservado en memoria al navegar a/desde `Control de plataforma`). Calcula `availableYears` y `periodQuotes`, renderiza `<AdminPeriodFilterBar />` exclusivamente en vistas comerciales (`dashboard` y `leads`), actualiza el contador lateral de `Base de cotizaciones` con `periodQuotes.length`, envía `year`/`month` en `buildExportUrl` desde ambas vistas comerciales y provee `onResetAllFilters` a `AdminLeadsView`. | RF-1, RF-2, RF-4, RF-6, RF-7, RF-8, RF-10, RF-11, CL-1, CL-2, CL-8 |
| `src/components/AdminDashboardView.tsx` *(actualizado, retrocompatible)* | Recibe props opcionales `periodLabel?: string \| null` y `totalHistoricalCount?: number`. Cuando `stats.totalQuotes === 0`, diferencia entre base histórica vacía (`"Aún no hay cotizaciones registradas..."`) y período sin registros (`"Sin cotizaciones registradas en <periodLabel>."`) en los 4 bloques analíticos, manteniendo KPIs en `0` / `$0` / `0 kWp` / `0%`. | RF-6, RF-9, RNF-1, RNF-5, CL-3 |
| `src/components/AdminLeadsView.tsx` *(actualizado, retrocompatible)* | Recibe props opcionales `totalHistoricalCount?: number`, `periodLabel?: string \| null`, `isPeriodActive?: boolean` y `onResetAllFilters?: () => void`. Muestra el denominador explícito (`"Mostrando X de Y cotizaciones en <periodLabel>"` cuando hay período activo), habilita `"Limpiar filtros"` también cuando solo el período está activo (limpiando tabla + período), y distingue en el estado vacío entre histórico vacío, período vacío y filtros de tabla sin coincidencias. | RF-6, RF-8, RF-9, RNF-1, RNF-2, RNF-5, CL-3, CL-8 |
| `src/components/admin-panel.css` *(actualizado)* | Agrega estilos de `.pnl-period-bar` y subelementos con **Platino & Aqua Splash** (`#ffffff`, `#edf1f4`, `#f8fafc`, `#b6c2cc`, `#64748b`, `#2a7d81`, `#85ced1`, `#04262b`, `#0b1526`, `#0f172a`, `#475569`), `Host Grotesk`, `tabular-nums`, `min-height: 44px`, `0` `text-transform: uppercase`, `0` colores retirados y apilado limpio en `<= 900 px` y `<= 640 px` (sin desborde horizontal desde `360 px`). | RNF-1, RNF-2, RNF-3 |

---

## 2. Funciones puras (con `now: Date` inyectable)

Todas las reglas temporales viven en `src/lib/admin-quotes-logic.ts` como funciones puras sin efectos secundarios:

1. **`getChileYearMonthFromDate(date: Date): { year: number; month: number }`**
   - Usa `Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric" }).formatToParts(date)` para extraer `year` y `month` (`1..12`) de manera idéntica en navegador y servidor Node.js, independientemente de la zona horaria del host.
2. **`getChileYearMonth(isoString: string): { year: number; month: number } | null`**
   - Si `!isoString || !isoString.trim()` retorna `null`. Parsea con `Date.parse(isoString)`; si `!Number.isFinite(ts)` retorna `null`; en caso contrario delega en `getChileYearMonthFromDate(new Date(ts))`.
3. **`getCurrentChileYear(now: Date = new Date()): number`**
   - Retorna `getChileYearMonthFromDate(now).year`.
4. **`getAvailableYears(quotes: readonly NormalizedQuote[], now: Date = new Date()): number[]`**
   - Construye `Set<number>` inicializado con `getCurrentChileYear(now)`, agrega el `year` de cada cotización cuyo `getChileYearMonth(q.createdAt)` sea distinto de `null`, y retorna el arreglo ordenado descendentemente (`b - a`).
5. **`resolvePeriodSelection(current: PeriodFilter, change: { year?: number \| "all"; month?: number \| "all" }, now: Date = new Date()): PeriodFilter`**
   - Si cambia `year` a `"all"` → `{ year: "all", month: "all" }` (`CL-2`).
   - Si cambia `year` a un año numérico → `{ year: change.year, month: current.month }`.
   - Si cambia `month` a `"all"` → `{ year: current.year, month: "all" }`.
   - Si cambia `month` a un mes numérico `1..12`:
     - Si `current.year === "all"` → `{ year: getCurrentChileYear(now), month: change.month }` (`CL-1`).
     - En caso contrario → `{ year: current.year, month: change.month }`.
6. **`isPeriodFilterActive(period: PeriodFilter): boolean`**
   - Retorna `period.year !== "all" || period.month !== "all"`.
7. **`formatPeriodLabel(period: PeriodFilter): string`**
   - Si `period.year === "all"` → `"Histórico completo"`.
   - Si `period.month === "all"` → `` `Año ${period.year}` ``.
   - En caso contrario → `` `${monthLabel} ${period.year}` `` (ej. `"Abril 2026"`).
8. **`filterQuotesByPeriod(quotes: readonly NormalizedQuote[], period: PeriodFilter): NormalizedQuote[]`**
   - Si `!isPeriodFilterActive(period)` retorna `[...quotes]` (incluyendo registros históricos con `createdAt` vacío o inválido, `CL-5`).
   - Si está activo, conserva solo los registros donde `ym = getChileYearMonth(q.createdAt)` no es `null`, `ym.year === period.year` y (`period.month === "all" || ym.month === period.month`).
9. **`parseExportPeriodParams(rawYear: string | null, rawMonth: string | null)`**
   - Normaliza `y = (rawYear ?? "").trim()` y `m = (rawMonth ?? "").trim()` (tratando `?year=` o `?month=` vacíos como ausentes).
   - Si `!y && !m` → `{ ok: true, period: { year: "all", month: "all" } }`.
   - Si `!y && m` → `{ ok: false, error: "Para filtrar por mes debes especificar también un año válido." }`.
   - Valida `y` contra `/^\d{4}$/` y `2000 <= yearNum <= 2100`; si falla → `{ ok: false, error: "El parámetro year debe ser un año válido de 4 dígitos (2000–2100)." }`.
   - Si `!m` → `{ ok: true, period: { year: yearNum, month: "all" } }`.
   - Valida `m` contra `/^\d{1,2}$/` y `1 <= monthNum <= 12`; si falla → `{ ok: false, error: "El parámetro month debe ser un número entero entre 1 y 12." }`.
   - Retorna `{ ok: true, period: { year: yearNum, month: monthNum } }`.
10. **`formatQuotesCsvFilename(period: PeriodFilter, now: Date = new Date()): string`**
    - Mes + año: `` `panelios-cotizaciones-${period.year}-${pad(period.month)}.csv` ``.
    - Año completo: `` `panelios-cotizaciones-${period.year}.csv` ``.
    - Histórico completo: `` `panelios-cotizaciones-${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}.csv` `` (idéntico al existente).
11. **`formatCsvExportAuditAction(count: number, period: PeriodFilter): string`**
    - Base: `` `Exportó ${count} ${count === 1 ? "cotización" : "cotizaciones"} en CSV` ``.
    - Si `!isPeriodFilterActive(period)` → retorna base exacta (sin romper aserciones existentes de Spec 009).
    - Si está activo → `` `${base} (${formatPeriodLabel(period)})` ``.

---

## 3. Algoritmo en pseudocódigo

### 3.1 Flujo sincronizado en `AdminPanelApp`

```text
ESTADO en AdminPanelApp:
  activeView = "dashboard"
  periodFilter = { year: "all", month: "all" } // persiste en memoria al navegar entre las 5 vistas
  quoteFilters = { query: "", sistema: "Todas", techo: "Todos", status: "Todos" }

DERIVADOS (useMemo):
  availableYears = getAvailableYears(quotes)
  periodQuotes = filterQuotesByPeriod(quotes, periodFilter)
  isPeriodActive = isPeriodFilterActive(periodFilter)
  periodLabel = isPeriodActive ? formatPeriodLabel(periodFilter) : null

EN CAMBIO DE SELECTOR:
  onYearChange(nextYear)  -> setPeriodFilter(prev => resolvePeriodSelection(prev, { year: nextYear }))
  onMonthChange(nextMonth)-> setPeriodFilter(prev => resolvePeriodSelection(prev, { month: nextMonth }))
  onResetPeriod()         -> setPeriodFilter(INITIAL_PERIOD_FILTER)
  onResetAllFilters()     -> setQuoteFilters(INITIAL_QUOTE_FILTERS); setPeriodFilter(INITIAL_PERIOD_FILTER)

EN EXPORTACIÓN CSV:
  visibleQuotes = activeView === "leads"
    ? filterQuotes(periodQuotes, quoteFilters)
    : periodQuotes
  SI visibleQuotes.length === 0: mostrar aviso determinista y retornar
  url = buildExportUrl(activeView, quoteFilters, periodFilter)
    // siempre incluye ?year=YYYY (&month=MM) si isPeriodActive
    // si activeView === "leads", agrega además q, system, roof, status
  fetch(url) -> descargar blob con filename de Content-Disposition -> refreshAudit()
```

### 3.2 Validación en `GET /api/admin/cotizaciones/export`

```text
FUNCIÓN GET(request):
  auth = requireAdminSession("Admin")
  SI !auth.ok: RETORNAR auth.status

  parsed = parseExportPeriodParams(sp.get("year"), sp.get("month"))
  SI !parsed.ok:
    RETORNAR 400 { ok: false, error: parsed.error } (Cache-Control: no-store)

  normalized = normalizeQuotesList(await readRawQuotes())
  filtered = filterQuotes(normalized, { ...tableFilters, year: parsed.period.year, month: parsed.period.month })
  csv = buildQuotesCsv(filtered)
  SI !csv:
    RETORNAR 409 { ok: false, error: "No hay cotizaciones para exportar con los filtros actuales" }

  now = new Date()
  appendAuditEntry(actor, formatCsvExportAuditAction(filtered.length, parsed.period), now)
  RETORNAR 200 csv con Content-Disposition: attachment; filename="formatQuotesCsvFilename(parsed.period, now)"
```

---

## 4. Interfaz y contrato visual

- **Ubicación:** `<AdminPeriodFilterBar />` se renderiza como primer bloque dentro de `<main className="pnl-admin-content">` (justo debajo de la cabecera del workspace y del banner de feedback si existe) **únicamente cuando `activeView === "dashboard" || activeView === "leads"`**.
- **Diseño Platino & Aqua Splash:**
  - Tarjeta clara `#ffffff`, borde `1px solid #b6c2cc`, radio `14px`, padding `14px 18px`, fondo de insignia activa `#ecfeff` / borde `#85ced1` / texto `#04262b` (y neutro `#edf1f4` / `#475569` en histórico completo).
  - Tipografía heredada `Host Grotesk`, `tabular-nums` en años e insignias, cero `text-transform: uppercase`, cero emojis.
  - Selectores `<select>` con `min-height: 44px`, borde `#64748b`, foco visible `2px solid #2a7d81`, texto `#0f172a` sobre `#ffffff`.
  - Botón `"Ver todo el histórico"` con `min-height: 44px`, estilo secundario coherente con `.pnl-admin-secondary-btn`.
- **Responsividad (`360 px` a `1440 px+`):**
  - En escritorio (`> 768 px`): fila horizontal con insignia de período a la izquierda y controles (`Año`, `Mes`, botón reset) a la derecha con `flex-wrap: wrap`.
  - En móvil (`<= 640 px`): controles en cuadrícula `1fr 1fr` (o apilados si es necesario en `360 px` con `min-width: 0`) y botón reset a ancho completo, garantizando `0` desborde horizontal y legibilidad completa de `"Septiembre"` / `"Noviembre"` / `"Diciembre"`.

---

## 5. Decisiones justificadas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| **Estado `periodFilter` centralizado en `AdminPanelApp` (sin resetear al cambiar de vista)** | Garantiza sincronización inmediata entre `Resumen y estadísticas`, `Base de cotizaciones`, contador lateral y `Exportar CSV` (`RF-6`), y conserva el período en memoria si un `Super Admin` consulta brevemente `Control de plataforma` y vuelve a `Operación comercial`. | **Estado duplicado en cada vista o guardado en `localStorage`/URL:** duplicar estado rompe sincronización; persistir en URL/storage contradice `Fuera de alcance` y `RF-2` (iniciar siempre en histórico completo al cargar `/administrador`). |
| **Clasificación temporal con `Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago" })`** | Cero dependencias externas, nativo en Node.js y navegadores modernos, maneja automáticamente horarios de verano/invierno de Chile (`UTC-3` / `UTC-4`) y produce exactamente el mismo mes/año en cliente y servidor (`RF-5`, `CL-4`). | **`Date.getFullYear()` / `Date.getMonth()` locales o UTC:** `getMonth()` local depende de la zona horaria del servidor/navegador y UTC desplaza las cotizaciones enviadas de noche en Chile al mes siguiente (`CL-4`). |
| **Barra dedicada `AdminPeriodFilterBar` encima de vistas comerciales (separada de la cabecera fija)** | Mantiene la cabecera principal limpia en móvil y escritorio, da espacio holgado (`>= 44 px`) a ambos selectores etiquetados + insignia de período + botón de restablecimiento sin comprimir el título ni el botón `"Exportar CSV"`. | **Incrustar dos `<select>` dentro de `.pnl-admin-header-actions`:** saturaría la cabecera junto al badge de rol y `"Exportar CSV"`, causando quiebres en pantallas medianas (`900–1100 px`). |
| **Tratar `?year=` / `?month=` vacíos como ausentes en `parseExportPeriodParams`** | Evita errores `400` espurios si un cliente o script envía parámetros vacíos mientras sigue rechazando estrictamente `year=abc`, `month=13`, `month=0` y `month=4` sin `year` (`CL-7`). | **Rechazar cadena vacía con `400`:** más frágil ante serializadores de formularios o query strings parciales sin aportar valor de seguridad. |
| **Auditoría CSV retrocompatible + sufijo de período solo cuando está activo** | Mantiene intacta la cadena `"Exportó N cotizaciones en CSV"` en histórico completo (0 regresiones en tests existentes) y agrega trazabilidad del período `"(Abril 2026)"` / `"(Año 2026)"` cuando se filtra (`RF-10`). | **Cambiar siempre el formato incluso en histórico:** innecesario y rompería contratos existentes sin beneficio. |

---

## 6. Estrategia de tests (Vitest + Testing Library + jsdom)

1. **Tests unitarios de lógica pura (`src/lib/__tests__/admin-quotes-logic.test.ts`):**
   - `getChileYearMonth` y `filterQuotesByPeriod` en borde UTC vs `America/Santiago` (ej. `"2026-05-01T01:30:00.000Z"` → Abril 2026 en invierno UTC-4, y `"2026-01-01T01:30:00.000Z"` → Diciembre 2025 en verano UTC-3) (`RF-5`, `CL-4`).
   - `getAvailableYears` con `now` fijo: base vacía devuelve `[añoActual]`; con registros históricos incluye año actual + años con datos sin duplicados en orden descendente; ignora `createdAt` inválido (`RF-3`, `CL-5`, `CL-6`).
   - `resolvePeriodSelection` con `now` fijo: elegir mes desde `"all"` fija año actual (`CL-1`); volver año a `"all"` limpia mes a `"all"` (`CL-2`); cambiar año con mes seleccionado conserva mes (`RF-4`).
   - `filterQuotesByPeriod`: histórico completo incluye registros con `createdAt` vacío/inválido; período activo los excluye (`CL-5`).
   - `parseExportPeriodParams`: `null`/vacío → `"all"`, válido `year` solo, válido `year` + `month`, rechazo de `year=abc`, `year=1999`, `month=0`, `month=13`, `month=4` sin `year` (`RF-10`, `CL-7`).
   - `formatQuotesCsvFilename` y `formatCsvExportAuditAction` para histórico, año completo y mes+año (`RF-10`).
2. **Tests de endpoint en servidor (`src/app/api/admin/__tests__/admin-routes.test.ts`):**
   - `GET /api/admin/cotizaciones/export?year=2026&month=4` filtra en `America/Santiago`, entrega `Content-Disposition` con `panelios-cotizaciones-2026-04.csv` y registra auditoría con `(Abril 2026)`.
   - `GET /api/admin/cotizaciones/export?year=2026` entrega `panelios-cotizaciones-2026.csv`.
   - `GET /api/admin/cotizaciones/export?year=&month=` trata vacíos como histórico completo.
   - `GET /api/admin/cotizaciones/export` con `year=abc`, `month=13`, `month=0` o `month=4` sin `year` responde `400` sin generar archivo ni auditoría (`CL-7`).
   - Mes sin registros responde `409` con `"No hay cotizaciones para exportar con los filtros actuales"` (`CL-3`).
   - Combinación de `year`/`month` con `system`/`q` aplica intersección (`CL-8`).
3. **Tests de componente aislado (`src/components/__tests__/AdminPeriodFilterBar.test.tsx`):**
   - Renderiza `<section aria-label="Filtro por período">`, labels explícitos `Año` y `Mes`, insignia de período, oculta/muestra botón `"Ver todo el histórico"` según estado activo, dispara callbacks al cambiar año/mes/reset (`RF-1`, `RF-3`, `RF-8`, `RNF-2`).
4. **Tests de integración de UI (`src/components/__tests__/AdminPanelApp.test.tsx`):**
   - Inicia en `"Todos los años"` / `"Todos los meses"` (`RF-2`).
   - Elegir `"Marzo"` desde `"Todos los años"` fija el año actual automáticamente (`CL-1`); volver año a `"Todos los años"` resetea mes (`CL-2`).
   - Sincronización entre `Resumen y estadísticas` y `Base de cotizaciones` + actualización de KPIs, 4 gráficos, tabla, denominador explícito y contador lateral (`RF-6`).
   - Ocultación en `Control de plataforma` (`Administradores y roles`, `Precios y tarifas`, `Auditoría y plataforma`) y conservación del período al volver a `Operación comercial` (`RF-1`, `RF-11`).
   - Estado vacío de período sin cotizaciones (`0` registros) vs base histórica vacía, y botón `"Limpiar filtros"` limpiando tabla + período (`RF-8`, `RF-9`, `CL-3`).
   - Cambio de estado comercial mantiene el período activo y recalcula KPIs (`RF-7`).
   - `Exportar CSV` envía `year` y `month` desde `Resumen y estadísticas` y combinados con filtros desde `Base de cotizaciones` (`RF-10`, `CL-8`).
5. **Auditoría de paleta, tipografía, tipos y compilación:**
   - `src/lib/__tests__/palette-audit.test.ts` (`0` colores retirados), verificación de cero `text-transform: uppercase` en nuevos estilos, `npm test`, `npm run typecheck` y `npm run build` en verde.
