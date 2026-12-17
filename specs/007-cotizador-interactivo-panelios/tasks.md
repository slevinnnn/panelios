# Tareas — Spec 007: Reemplazo fiel 1:1 del Cotizador Solar Interactivo de Panelios (`/cotizador`)

Flujo TDD estricto: en cada tarea, escribir o actualizar **primero los tests (en rojo)**, luego implementar el código mínimo necesario para ponerlos en verde y verificar sin regresiones.

---

- [x] **T1. Implementar la lógica pura, catálogo de 37 comunas, tarifas Nov 2026 y fórmulas exactas (`src/lib/cotizador-logic.ts`).**
  - **Cubre:** RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, CL-1, CL-2, CL-5, CL-6, CL-7, CL-9
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/cotizador-logic.test.ts` (nuevo).
    - Crear: `src/lib/cotizador-logic.ts`.
  - **Hecho cuando:** `cotizador-logic.ts` exporta las 37 comunas exactas del Gran Santiago con lat/lng literales, `ROOF_NAMES` (`zinc: "Zinc metálico"`), `ROOF_OPTIONS`, `BLACK_ROOF_COMPATIBLE`, `UTILITY_TARIFFS` Nov 2026 (`Enel`, `CGE`, `EEPA`, `Luz Andes`, `Sin conexión`), `MULTI_UTILITY_COMUNAS` (4 comunas), `CGE_ONLY_COMUNAS` (6 comunas), `getDefaultUtilityForComuna`, `getActiveTariff`, `normalizeStr`, `filterComunas`, `computeQuote` (17.6 CLP/W, 580W vs 445W, tope 20 paneles, inversor 3/5/8/10 kW, precios On-Grid/Híbrido/Off-Grid + baterías `$1.300.000`, Net Billing y retorno), `formatPayback`, `canProceedStep`, `convertBillOnSliderInput`, `resolveUtilityOnDisableNoGrid` y `buildCotizacionPayload` con el esquema JSON exacto de `RF-13.4`; y `npx vitest run src/lib/__tests__/cotizador-logic.test.ts` pasa en verde.

- [x] **T2. Implementar el motor de animación diferencial y renderizado isométrico 2.5D en `<canvas>` (`src/lib/cotizador-canvas.ts`).**
  - **Cubre:** RF-4, RF-5, RF-6, RNF-1, RNF-4, CL-6
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/cotizador-canvas.test.ts` (nuevo).
    - Crear: `src/lib/cotizador-canvas.ts`.
  - **Hecho cuando:** `cotizador-canvas.ts` exporta `createHouseAnimState`, `triggerRoofInstall`, `syncPanelsDifferential` (con `nowSec` y `randomFn` explícitos, orden Fisher-Yates sin reiniciar paneles ya instalados, tope 20), `syncEquipmentDifferential` (inversor + hasta 3 baterías sin reiniciar módulos instalados), `resizeCanvas` (DPR `<= 2` y guardia segura para `getContext("2d") === null`) y `renderHouseOn` (proyección `0.866`/`0.46`, grilla, casa base, 6 materiales de techo texturizados + `blackRoofApplied` + descenso con rebote `3.5` y 3 líneas guía, paneles en 1/2 filas con rebote `3.0` e hilos guía, inversor y baterías con LEDs `#10b981`); y `npx vitest run src/lib/__tests__/cotizador-canvas.test.ts src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T3. Portar los estilos 1:1 encapsulados (`cotizador.css`), limpiar clases huérfanas y habilitar `overflow-x: clip` en `globals.css`, y actualizar `subpage-layout-css.test.ts`.**
  - **Cubre:** RF-1, RF-3, RF-4, RF-6, RF-13.3, RF-15, RNF-1, RNF-2
  - **Archivos:**
    - Tests primero: `src/app/__tests__/subpage-layout-css.test.ts` (actualizar).
    - Crear: `src/app/cotizador/cotizador.css`.
    - Editar: `src/app/globals.css`.
  - **Hecho cuando:** `cotizador.css` reproduce 1:1 los estilos del HTML fuente estrictamente encapsulados bajo `.panelios-cotizador-root` (incluidos `*`, variables CSS y `input[type="range"]`), usa `var(--font-inter)` sin tocar `html, body`, ancla `#savingsCalcTooltip` bajo `@media (max-width: 520px)` sin alterar `.summary-grid` y tiene `0` colores retirados; `globals.css` usa `body { overflow-x: clip; }`, elimina únicamente las clases exclusivas huérfanas del cotizador antiguo (conservando intactos todos los tokens de `:root` y todas las clases compartidas usadas por `/soluciones`, `/financiamiento` y `/nosotros`); y `npx vitest run src/app/__tests__/subpage-layout-css.test.ts src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T4. Implementar el Client Component `CotizadorInteractivo` con los 7 pasos exactos, tooltips, combobox, Nominatim, Leaflet 1.9.4, canvas 2.5D y envío idempotente a `/api/cotizaciones`.**
  - **Cubre:** RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RNF-1, RNF-2, RNF-3, RNF-4, CL-1, CL-2, CL-3, CL-4, CL-5, CL-6, CL-7, CL-8, CL-9
  - **Archivos:**
    - Tests primero: `src/components/__tests__/CotizadorInteractivo.test.tsx` (nuevo).
    - Crear: `src/components/CotizadorInteractivo.tsx`.
  - **Hecho cuando:** `CotizadorInteractivo` renderiza la experiencia 1:1 completa (sin `Navbar` ni `Footer`, con `<Link href="/" className="brand-lockup">` + `<PaneliosLogo width={34} height={21} className="brand-mark" />` en escritorio y móvil, tooltips `#stageLegendTooltip` y `#savingsCalcTooltip`, 7 pasos literales, bloqueo arrendatario, 37 comunas con debounce `300 ms`, 4 comunas multi-distribuidora + chips desactivando `Sin conexión`, Nominatim 4 estados, Leaflet 1.9.4 vía `next/script` `afterInteractive` + `onLoad` con fallback seguro, 6 techos + `zinc metálico` + aviso Pizarreño, slider CLP↔kWh + retardo `500 ms`, toggle `Sin conexión` literal, 3 sistemas, estética 1–10 con 4 estados de `#aesInfo` + colores `#aesBadge` + `#stageStatus`, Paso 7 con `#mobileHouseCanvas` y `#finalForm` que dispara un único `POST /api/cotizaciones` no bloqueante con guarda `hasSubmitted`, y limpieza total de `rAF`/timers/listeners/Leaflet al desmontar); y `npx vitest run src/components/__tests__/CotizadorInteractivo.test.tsx src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T5. Reemplazar `src/app/cotizador/page.tsx` por el Server Component con `metadata` literal y eliminar el componente huérfano `src/components/RoofMapPicker.tsx`.**
  - **Cubre:** RF-1, RF-2, RF-15, RNF-1
  - **Archivos:**
    - Tests primero: validar `metadata` literal y ausencia de `RoofMapPicker` en `src/app/__tests__/SubpagesPalette.test.tsx` (en paralelo con T6 o chequeo inicial en `CotizadorInteractivo.test.tsx`).
    - Editar (reemplazo completo): `src/app/cotizador/page.tsx`.
    - Eliminar: `src/components/RoofMapPicker.tsx`.
  - **Hecho cuando:** `src/app/cotizador/page.tsx` es un Server Component (sin `"use client"`) que importa `./cotizador.css`, exporta `metadata` con `title: "PANELIOS — Cotizador Solar Interactivo"` y `description` literal de `RF-2.1` y renderiza `<CotizadorInteractivo />`; `src/components/RoofMapPicker.tsx` ha sido eliminado sin referencias remanentes en el repositorio; y `npm run typecheck` pasa sin errores.

- [x] **T6. Actualizar `src/app/__tests__/SubpagesPalette.test.tsx` y `DESIGN.md` reflejando el nuevo cotizador de 7 pasos y sin restos del anterior.**
  - **Cubre:** RF-1, RF-2, RF-15, RNF-1, RNF-5
  - **Archivos:**
    - Editar: `src/app/__tests__/SubpagesPalette.test.tsx`.
    - Editar: `DESIGN.md`.
  - **Hecho cuando:** `SubpagesPalette.test.tsx` retira las aserciones del viejo cotizador y de `RoofMapPicker.tsx`, valida `metadata` literal de `src/app/cotizador/page.tsx`, ausencia física de `RoofMapPicker.tsx`, `0` colores retirados en todos los archivos del nuevo cotizador, `0` menciones a `Solar Wave` / `SW-`, y no regresión de `/soluciones`, `/financiamiento` y `/nosotros`; `DESIGN.md` documenta el nuevo Cotizador Solar Interactivo de 7 pasos sin referencias al antiguo formulario ni a `RoofMapPicker`; y `npx vitest run src/app/__tests__/SubpagesPalette.test.tsx src/app/__tests__/subpage-layout-css.test.ts src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T7. Puerta final de verificación integral, no regresión y comprobación visual 1:1 en escritorio y móvil.**
  - **Cubre:** RF-1 a RF-15, RNF-1 a RNF-5, CL-1 a CL-9
  - **Archivos:** solo lectura / verificación (sin cambios de código salvo correcciones detectadas en el cierre).
  - **Hecho cuando:**
    1. `npm test` pasa 100 % en verde (incluyendo `cotizador-logic.test.ts`, `cotizador-canvas.test.ts`, `CotizadorInteractivo.test.tsx`, `subpage-layout-css.test.ts`, `SubpagesPalette.test.tsx`, `palette-audit.test.ts` con `0` colores retirados, `typography.test.ts`, `HomePage.test.tsx`, `Navbar.test.tsx`, `Footer.test.tsx` y `route.test.ts`).
    2. `npm run typecheck` y `npm run build` terminan con código de salida `0` sin errores ni advertencias bloqueantes.
    3. `/`, `/soluciones`, `/financiamiento`, `/nosotros`, `Navbar`, `Footer` y `src/app/api/cotizaciones/route.ts` no presentan modificaciones ni regresiones, y existen `0` menciones a `Solar Wave` / `SW-` y `0` referencias a `RoofMapPicker`.
    4. La inspección visual en navegador (`1440×900` y `360×640`) confirma fidelidad 1:1 con `cotizador-panelios-source.html`, `position: sticky` operativo en `.house-pane` en escritorio, animaciones 2.5D fluidas en desktop y Paso 7 móvil, tooltip `#savingsCalcTooltip` sin recorte en `360×640`, `<title>` literal `"PANELIOS — Cotizador Solar Interactivo"`, retorno a `/` desde `PANELIOS`, `0` desborde horizontal y `POST /api/cotizaciones` registrado en segundo plano sin bloquear la UI.
