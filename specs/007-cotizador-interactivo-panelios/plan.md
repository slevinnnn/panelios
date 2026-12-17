# Plan Técnico — Spec 007: Reemplazo fiel 1:1 del Cotizador Solar Interactivo de Panelios (`/cotizador`)

Basado en: `specs/007-cotizador-interactivo-panelios/spec.md` (`Estado: aprobada`).

Fuente de verdad visual y funcional 1:1: `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/scratch/cotizador-panelios-source.html`.

---

## 1. Arquitectura, archivos y responsabilidades

### 1.1 Lógica pura y catálogo determinista (`RF-7` a `RF-14`, `CL-1` a `CL-9`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/lib/cotizador-logic.ts` | Módulo 100 % puro (sin DOM, sin `window`, sin `performance.now()`):<br>• Tipos estrictos TypeScript: `OwnerType`, `RoofType`, `SystemType`, `UtilityKey`, `BillMode`, `ComunaOption`, `UtilityTariff`, `CotizadorState`, `QuoteResult`, `CotizacionPayload`, `CotizacionContact`.<br>• Constantes exactas del HTML: `TOTAL_STEPS = 7`, `MAX_PANELS = 20`, `INITIAL_COTIZADOR_STATE` (`step: 1`, `comuna: "La Florida"`, `lat: -33.5227`, `lng: -70.5983`, `utility: "Enel"`, `billMode: "clp"`, `billClp: 0`, `kwhMonth: 0`, `aesthetics: 5`), `COMUNAS_SANTIAGO` (las **37 comunas** con coordenadas exactas), `ROOF_NAMES` (`zinc: "Zinc metálico"`), `ROOF_OPTIONS` (6 tarjetas con swatches hex literales y subtítulos), `BLACK_ROOF_COMPATIBLE` (`Set(["teja-asfaltica", "teja-cemento", "zinc"])`), `UTILITY_TARIFFS` Nov 2026 (`Enel`, `CGE`, `EEPA`, `Luz Andes`, `Sin conexión`), `MULTI_UTILITY_COMUNAS` (las 4 comunas multi-distribuidora) y `CGE_ONLY_COMUNAS` (las 6 comunas 100 % CGE).<br>• Funciones puras: `getDefaultUtilityForComuna`, `getActiveTariff`, `normalizeStr` (NFD sin diacríticos, minúsculas), `filterComunas`, `computeQuote`, `formatPayback`, `canProceedStep`, `convertBillOnSliderInput`, `resolveUtilityOnDisableNoGrid`, `buildCotizacionPayload`. | RF-7, RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, CL-1, CL-2, CL-5, CL-6, CL-7, CL-9 |

### 1.2 Motor de animación diferencial y renderizado isométrico 2.5D (`RF-4`, `RF-5`, `RF-6`, `RNF-4`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/lib/cotizador-canvas.ts` | Port literal 1:1 del motor 2.5D de `cotizador-panelios-source.html:1734-1826, 2360-2775`, recibiendo `nowSec` y `randomFn` como parámetros explícitos para determinismo total en tests:<br>• Tipos `CanvasSize`, `PanelTrack`, `EquipmentTrack`, `BatteryTrack`, `HouseAnimState`, `HouseRenderConfig`.<br>• `createHouseAnimState()`: inicializa `roofInstallStart = -999`, `displayedPanelCount = 0`, 20 `panelTracks` (`duration: 0.72 + (i % 4) * 0.08`), `inverterTrack` y 3 `batteryTracks`.<br>• `triggerRoofInstall(anim, nowSec)`: registra `roofInstallStart = nowSec`.<br>• `syncPanelsDifferential(anim, newCount, nowSec, randomFn = Math.random)`: actualiza solo las pistas cuyo `target` cambia (`adding` en orden Fisher-Yates con `delay = rank * 0.14`, `removing` en orden Fisher-Yates con `delay = rank * 0.09`), sin reiniciar paneles que permanecen.<br>• `syncEquipmentDifferential(anim, hasSystem, batteryModules, nowSec)`: actualiza diferencialmente `inverterTrack` y los 3 `batteryTracks` (`addRank * 0.14` / `remRank * 0.10`) sin reiniciar módulos ya instalados.<br>• `resizeCanvas(canvasEl, dpr = 1)`: calcula `parentElement.getBoundingClientRect()`, ajusta `width`/`height` con `Math.min(dpr, 2)`, aplica `ctx.setTransform(...)` y retorna `null` de forma segura si `getContext("2d")` retorna `null` o dimensiones `< 10` (`RNF-4`).<br>• `renderHouseOn(canvasEl, size, nowSec, config, anim)`: proyección isométrica exacta (`ISO_X = 0.866`, `ISO_Y = 0.46`, `scale = min(W / 440, H / 380)`, `cx = W * 0.50`, `cy = H * 0.59`), grilla arquitectónica, sombra `blur(12px)`, zócalo, jardín `#d8e4dc`, patio `#f1f5f9`, casa base + puerta `#8c6244` + ventanal `#bae6fd`, inversor oscuro con LED `#10b981`, hasta 3 baterías blancas murales con barra LED `#10b981`, los 6 materiales de techo con sus texturas exactas (`teja-chilena`, `teja-asfaltica`, `zinc`, `pizarreno`, `teja-cemento`, `losa-cemento`), acabado negro compatible (`blackRoofApplied`), descenso con rebote `3.5` + 3 líneas guía punteadas, y hasta 20 paneles rectangulares en 1 o 2 filas con descenso desde `+165`, rebote `3.0`, hilos guía punteados y paleta Full Black vs Tier 1. Guardia temprana si `ctx === null` (`RNF-4`). | RF-4, RF-5, RF-6, RNF-1, RNF-4, CL-6 |

### 1.3 Estilos encapsulados 1:1 y saneamiento de `globals.css` (`RF-1`, `RF-3`, `RF-4`, `RF-13.3`, `RNF-1`, `RNF-2`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/app/cotizador/cotizador.css` | Port literal 1:1 del `<style>` de `cotizador-panelios-source.html:10-1102`, **estrictamente encapsulado bajo `.panelios-cotizador-root`**:<br>• Variables CSS (`--ink`, `--slate`, `--muted`, `--bg`, `--stage-bg`, `--border`, `--gold`, `--gold-soft`, `--emerald`, `--emerald-soft`, `--danger`) declaradas en `.panelios-cotizador-root`, nunca en `:root` global.<br>• Reset de caja (`.panelios-cotizador-root, .panelios-cotizador-root *`) y tipografía `font-family: var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;` con `-webkit-font-smoothing: antialiased` y sin tocar `html, body` (sin `height: 100%` global).<br>• Selector `input[type="range"]` encapsulado como `.panelios-cotizador-root input[type="range"]`.<br>• Preserva todos los layouts, cards, notices, combobox, mapa `#roofMap`, tooltips `.stage-info-trigger .info-tooltip` y `.sum-card .info-tooltip`, `.cost-banner`, `.summary-grid`, `.step-footer`, `.sent-banner` y `@media (max-width: 900px)`.<br>• Ajuste puntual `@media (max-width: 520px)` únicamente sobre `.panelios-cotizador-root .sum-card .info-tooltip` (`left: 0; right: auto; max-width: calc(100vw - 48px);`) para evitar recorte en `360×640` sin alterar `.summary-grid`.<br>• `0` apariciones de los 21 colores retirados. | RF-3, RF-4, RF-6, RF-13, RNF-1, RNF-2 |
| **Editar** | `src/app/globals.css` | 1. En `body`, reemplazar `overflow-x: hidden;` por `overflow-x: clip;` (garantiza que `position: sticky; top: 0; height: 100vh;` de `.house-pane` funcione en escritorio sin habilitar scroll horizontal).<br>2. Conservar intactos todos los tokens de `:root` (21 tokens Platino & Aqua Volt + `--navbar-fixed-clearance`), `html`, `body`, `::selection`, `:focus-visible`, `::-webkit-scrollbar*`, `.section-heading`, `.section-prose`, `.cta-closing-banner`, `.btn-electric`, `.subpage-shell`, `.subpage-container`, `.subpage-header`, `.subpage-title`, `.subpage-lead`, `.cotizador-card`, `.subpage-card`, `.form-section-title`, `.tabular-num` y sus `@media` usados por `/soluciones`, `/financiamiento` y `/nosotros`.<br>3. Eliminar exclusivamente las clases huérfanas del cotizador antiguo tras verificar 0 referencias en el resto de `src/`: `.btn-secondary-light`, `.btn-whatsapp`, `.cotizador-layout`, `.step-rail`, `.step-rail-node` (+ estados), `.form-grid`, `.form-field`, `.form-label`, `.form-input`, `.form-select`, `.choice-pills`, `.choice-pill` (+ estados), `.hybrid-autonomy-box`, `.blocker-banner`, `.roof-map-box`, `.aesthetic-slider-wrap`, `.range-input`, `.contact-sidebar-card`, `.contact-detail-row`, `.quote-result-ledger`, `.ledger-table` y sus reglas huérfanas en `@media (max-width: 900px)` y `@media (prefers-reduced-motion: reduce)`. | RF-1, RF-4, RF-15, RNF-1 |

### 1.4 Componente interactivo, Server Component de ruta y retiro del mapa antiguo (`RF-1` a `RF-14`, `RNF-2` a `RNF-4`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/components/CotizadorInteractivo.tsx` | Client Component (`"use client"`) envuelto en `<div className="panelios-cotizador-root">`:<br>• Carga CSS de Leaflet 1.9.4 (`<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`) y script vía `next/script` (`src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"`, `strategy="afterInteractive"`, `onLoad` invocando `initMap()` si `stepRef.current === 2`).<br>• Renderiza `.app-shell` sin `Navbar` ni `Footer`:<br>  - `<aside className="house-pane">` con `<Link href="/" className="brand-lockup" aria-label="Panelios — Volver al inicio">` conteniendo `<PaneliosLogo width={34} height={21} className="brand-mark" />` + `PANELIOS`, `.live-badge` + `#stageStatus`, botón `i` + `#stageLegendTooltip` (con los 3 SVG isométricos exactos y descripciones dinámicas), `<canvas id="houseCanvas" ref={desktopCanvasRef} />` y `.live-specs-bar` de 4 columnas.<br>  - `<main className="form-pane">` con `.mobile-brand-bar` (`<Link href="/" className="brand-lockup">` + `#mobileMiniSummary`), `.progress-header`, los **7 pasos literales** (`data-step="1".."7"`), `#mobileHouseCanvas` en Paso 7, `#savingsCalcTooltip` dinámico, `#finalForm` con `hasSubmittedRef` + `POST /api/cotizaciones` no bloqueante silencioso (capturando errores sin alterar `#sentBanner` ni `'✓ Solicitud enviada'`), y `.step-footer` (`← Anterior` y `Siguiente →` oculto en Paso 7).<br>• Combobox de 37 comunas con debounce `300 ms`, cierre por clic fuera, selector de distribuidora en las 4 comunas multi-distribuidora (y desactivación de `Sin conexión` al pulsar chip), geocodificación Nominatim (`Buscar` + `Enter`), mapa Leaflet con pin dorado arrastrable + clic, slider CLP/kWh con retardo `500 ms` al `change` (cancelando timers previos), toggle `Sin conexión` replicando línea 2235 del HTML, 6 techos + aviso `Pizarreño`, 3 sistemas, estética 1–10 con 4 estados de `#aesInfo` y colores exactos de `#aesBadge`.<br>• Limpieza exhaustiva en `useEffect` al desmontar: `cancelAnimationFrame`, `clearTimeout` (todos los timers: debounce, `500 ms` paneles, init mapa/canvas), `removeEventListener("resize")`, `removeEventListener("click")` y `roofMap.remove()`. | RF-2 a RF-14, RNF-1 a RNF-4, CL-1 a CL-9 |
| **Editar** (reemplazo completo) | `src/app/cotizador/page.tsx` | **Server Component** (sin `"use client"`): importa `./cotizador.css`, exporta `metadata: Metadata = { title: "PANELIOS — Cotizador Solar Interactivo", description: "Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP." }` y renderiza `<CotizadorInteractivo />`. | RF-1, RF-2, RF-15 |
| **Eliminar** | `src/components/RoofMapPicker.tsx` | Retirar del repositorio el antiguo mapa vectorial SVG exclusivo del cotizador anterior (confirmado con 0 usos en otras rutas). | RF-1, RF-15 |

### 1.5 Actualización de tests y documentación (`RF-15`, `RNF-5`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/lib/__tests__/cotizador-logic.test.ts` | Tests unitarios TDD exhaustivos de fórmulas, 37 comunas, 4 comunas multi-distribuidora, 6 CGE-only, tarifas Nov 2026, tope 20 paneles, inversor 3/5/8/10 kW, baterías, Net Billing, `formatPayback`, `canProceedStep`, `filterComunas` y `buildCotizacionPayload`. | RF-7 a RF-14, CL-1, CL-2, CL-5, CL-6, CL-7 |
| **Crear** | `src/lib/__tests__/cotizador-canvas.test.ts` | Tests unitarios TDD deterministas (con `nowSec` y `randomFn` fijos) de `syncPanelsDifferential` (sin reiniciar existentes, tope 20, orden aleatorio reproducible), `syncEquipmentDifferential` (sin reiniciar módulos instalados, máximo 3 baterías), `triggerRoofInstall`, `resizeCanvas` y `renderHouseOn` con mock de `CanvasRenderingContext2D` y guardia segura cuando `getContext("2d") === null`. | RF-5, RNF-4, CL-6 |
| **Crear** | `src/components/__tests__/CotizadorInteractivo.test.tsx` | Tests de integración TDD de los 7 pasos completos: bloqueo arrendatario y cambio a dueño/tercero (`CL-1`), combobox 37 comunas con debounce `300 ms` sin tildes, 4 comunas multi-distribuidora (`CL-2`), Nominatim éxito/vacío/error (`CL-3`), carga diferida y fallback sin Leaflet (`CL-4`), 6 techos + `zinc metálico` + aviso Pizarreño, slider CLP↔kWh + retardo `500 ms` con cancelación (`CL-5`), toggle `Sin conexión` + desactivación y chip Paso 2 (`CL-7`), estética 1–10 con 4 estados de `#aesInfo` + `Full Black` + tope 20 (`CL-6`), Paso 7 banner/tarjetas/tooltips/regreso (`CL-9`), envío idempotente con payload exacto a `POST /api/cotizaciones` y tolerancia a fallo HTTP/red (`CL-8`), lockup `<Link href="/">`, ausencia de `Navbar`/`Footer` y limpieza de `rAF`/timers/listeners/Leaflet al desmontar (`RNF-4`). | RF-2 a RF-14, RNF-3, RNF-4, CL-1 a CL-9 |
| **Editar** | `src/app/__tests__/subpage-layout-css.test.ts` | Retirar aserciones obsoletas de clases retiradas del viejo cotizador y del requisito de `.subpage-container` sobre `src/app/cotizador/page.tsx`; validar en su lugar `body { overflow-x: clip; }`, conservación de clases compartidas de `/soluciones`, `/financiamiento` y `/nosotros`, ausencia de clases huérfanas del cotizador antiguo en `globals.css`, y contrato CSS encapsulado de `src/app/cotizador/cotizador.css` bajo `.panelios-cotizador-root` + `@media (max-width: 520px)` para `#savingsCalcTooltip` + `0` colores retirados. | RF-1, RF-3, RF-4, RF-13.3, RF-15, RNF-1, RNF-2 |
| **Editar** | `src/app/__tests__/SubpagesPalette.test.tsx` | Retirar el bloque obsoleto del viejo cotizador (fórmula `$680.000`, `RoofMapPicker.tsx`, bloqueo Departamento, `.btn-whatsapp`, prueba de `.roof-map-box` dentro del bloque `Soluciones`) y añadir validaciones del nuevo `/cotizador` (Server Component `metadata` literal, render de `CotizadorInteractivo`, ausencia física de `src/components/RoofMapPicker.tsx`, `0` colores retirados en `cotizador-logic.ts`, `cotizador-canvas.ts`, `CotizadorInteractivo.tsx`, `cotizador/page.tsx` y `cotizador.css`, y `0` menciones a `Solar Wave` / `SW-`). | RF-1, RF-2, RF-15, RNF-1, RNF-5 |
| **Editar** | `DESIGN.md` | Actualizar la documentación de `/cotizador`: reemplazar referencias al antiguo formulario monolítico, fórmula `$680.000`/panel y `RoofMapPicker` (Módulo oscuro #7) por el nuevo **Cotizador Solar Interactivo de 7 pasos 50/50 Split-Screen** con escenario 2.5D en vivo, Leaflet + Esri World Imagery, tarifas Nov 2026 y paleta encapsulada en `cotizador.css` (`0` colores retirados). | RF-15 |

---

## 2. Funciones puras y algoritmos en pseudocódigo

### 2.1 Dimensionamiento, tarifas Nov 2026 y Net Billing (`src/lib/cotizador-logic.ts`)

```text
función getDefaultUtilityForComuna(comunaName):
  si MULTI_UTILITY_COMUNAS[comunaName] existe: retornar null
  si CGE_ONLY_COMUNAS.has(comunaName): retornar "CGE"
  retornar "Enel"

función getActiveTariff(comuna, utility):
  key = utility ?? getDefaultUtilityForComuna(comuna) ?? "Enel"
  retornar UTILITY_TARIFFS[key] ?? UTILITY_TARIFFS["Enel"]

función computeQuote({ billClp, aesthetics, system, roof, comuna, utility }):
  wattsNeeded = billClp / 17.6
  kwpNeeded = wattsNeeded / 1000
  isFullBlack = aesthetics > 5
  panelWatts = isFullBlack ? 445 : 580
  panels = billClp <= 0 ? 0 : clamp(ceil(wattsNeeded / panelWatts), 1, 20)
  installedWatts = panels * panelWatts
  kwp = installedWatts / 1000
  estKwhMonth = round(kwp * 126)
  panelType = isFullBlack ? "Full Black 445W" : "Tier 1 Monocristalino 580W"

  invKw = kwp <= 3.2 ? 3 : kwp <= 5.2 ? 5 : kwp <= 8.2 ? 8 : 10
  sys = system ?? "On-Grid"
  inverterLabel = "Inversor " + sys + " " + invKw + " kW"

  pricePerKwp = sys === "On-Grid" ? 850000 : 920000
  batteryPriceClp = 1300000
  batteryCount = (sys === "Híbrido" o sys === "Off-Grid")
    ? (kwp > 0 ? max(1, ceil(kwp / 6)) : 1)
    : 0
  batteryModules = min(3, batteryCount)
  batteryKwh = batteryCount * 6

  baseSystemCostClp = round(kwp * pricePerKwp)
  batteriesCostClp = batteryCount * batteryPriceClp
  totalCostClp = kwp > 0 ? baseSystemCostClp + batteriesCostClp : 0

  tariff = getActiveTariff(comuna, utility)
  canInject = sys !== "Off-Grid" y utility !== "Sin conexión"
  surplusKwp = kwp > 0 ? max(0, kwp - kwpNeeded) : 0
  surplusKwhMonth = canInject ? round(surplusKwp * 126) : 0
  surplusClpMonth = canInject ? round(surplusKwp * 126 * tariff.injectRate) : 0
  billCoveredClp = kwp > 0 ? billClp : 0
  monthlyBenefitClp = billCoveredClp + surplusClpMonth
  annualSavingsClp = monthlyBenefitClp * 12
  paybackYears = (annualSavingsClp > 0 y totalCostClp > 0) ? totalCostClp / annualSavingsClp : 0
  blackRoofApplied = isFullBlack y roof !== null y BLACK_ROOF_COMPATIBLE.has(roof)

  retornar QuoteResult completo
```

### 2.2 Validación de pasos y construcción del payload (`src/lib/cotizador-logic.ts`)

```text
función canProceedStep(state):
  si state.step === 1: retornar state.owner === "owner" o state.owner === "third"
  si state.step === 2:
    isMulti = Boolean(MULTI_UTILITY_COMUNAS[state.comuna])
    retornar !isMulti o Boolean(state.utility)
  si state.step === 3: retornar Boolean(state.roof)
  si state.step === 4: retornar state.billClp > 0
  si state.step === 5: retornar Boolean(state.system)
  si state.step === 6: retornar state.aesthetics >= 1
  retornar false

función resolveUtilityOnDisableNoGrid(comuna):
  retornar getDefaultUtilityForComuna(comuna)
    ?? MULTI_UTILITY_COMUNAS[comuna]?.[0]
    ?? "Enel"

función buildCotizacionPayload(state, quote, contact):
  retornar {
    source: "cotizador-interactivo-panelios",
    owner: state.owner,
    ubicacion: {
      comuna: state.comuna,
      address: state.address,
      lat: state.lat,
      lng: state.lng,
      utility: state.utility ?? getDefaultUtilityForComuna(state.comuna) ?? "Enel",
    },
    consumo: { billMode: state.billMode, billClp: state.billClp, kwhMonth: state.kwhMonth },
    sistema: state.system ?? "On-Grid",
    techo: state.roof,
    estetica: state.aesthetics,
    calculo: {
      panels: quote.panels, panelWatts: quote.panelWatts, panelType: quote.panelType,
      kwp: quote.kwp, estKwhMonth: quote.estKwhMonth, inverterLabel: quote.inverterLabel,
      batteryCount: quote.batteryCount, batteryKwh: quote.batteryKwh,
      totalCostClp: quote.totalCostClp, monthlyBenefitClp: quote.monthlyBenefitClp,
      annualSavingsClp: quote.annualSavingsClp, surplusClpMonth: quote.surplusClpMonth,
      paybackYears: quote.paybackYears,
    },
    contacto: { nombre: contact.nombre, telefono: contact.telefono, email: contact.email },
  }
```

### 2.3 Animación diferencial de paneles y equipamiento (`src/lib/cotizador-canvas.ts`)

```text
función syncPanelsDifferential(anim, newCount, nowSec, randomFn = Math.random):
  clamped = clamp(newCount, 0, 20)
  adding = [], removing = []
  para i = 0..19:
    shouldBeOn = i < clamped ? 1 : 0
    si anim.panelTracks[i].target !== shouldBeOn:
      si shouldBeOn === 1: adding.push(i)
      si no: removing.push(i)
  shuffleFisherYates(adding, randomFn)
  para cada (idx, rank) en adding:
    tr = anim.panelTracks[idx]
    tr.fromVal = tr.progress; tr.target = 1; tr.startTime = nowSec; tr.delay = rank * 0.14
  shuffleFisherYates(removing, randomFn)
  para cada (idx, rank) en removing:
    tr = anim.panelTracks[idx]
    tr.fromVal = tr.progress; tr.target = 0; tr.startTime = nowSec; tr.delay = rank * 0.09
  anim.displayedPanelCount = clamped

función syncEquipmentDifferential(anim, hasSystem, batteryModules, nowSec):
  invTarget = hasSystem ? 1 : 0
  si anim.inverterTrack.target !== invTarget:
    anim.inverterTrack.fromVal = anim.inverterTrack.progress
    anim.inverterTrack.target = invTarget
    anim.inverterTrack.startTime = nowSec
  addRank = 0; remRank = 0
  para b = 0..2:
    bTarget = b < batteryModules ? 1 : 0
    bt = anim.batteryTracks[b]
    si bt.target !== bTarget:
      bt.fromVal = bt.progress; bt.target = bTarget; bt.startTime = nowSec
      bt.delay = bTarget === 1 ? (addRank++ * 0.14) : (remRank++ * 0.10)
```

---

## 3. Contratos de interfaz externa

- **Mapa satelital Leaflet 1.9.4:** se declara una interfaz TypeScript mínima `LeafletGlobal` sobre `window.L` (sin usar `any`) cubriendo únicamente `map`, `tileLayer`, `divIcon`, `marker`, `Map` (`setView`, `flyTo`, `invalidateSize`, `on`, `remove`) y `Marker` (`setLatLng`, `getLatLng`, `on`). El script se carga con `next/script` (`strategy="afterInteractive"`) y `onLoad` reintenta `initMap()` si el usuario ya está en el Paso 2.
- **Geocodificación Nominatim:** `GET https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=cl&q=${encodeURIComponent(query)}` con header `Accept: application/json`, tolerando respuestas vacías, HTTP no-2xx y rechazos de red (`CL-3`).
- **Persistencia no bloqueante (`POST /api/cotizaciones`):** disparada una sola vez por sesión de formulario (`hasSubmittedRef.current`), usando `void fetch("/api/cotizaciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => {})` después de actualizar la UI a `#sentBanner` visible y botón `'✓ Solicitud enviada'`.

---

## 4. Decisiones técnicas justificadas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Separar `cotizador-logic.ts` (puro) y `cotizador-canvas.ts` (motor 2.5D con `nowSec` y `randomFn` inyectables) de `CotizadorInteractivo.tsx`. | Permite probar deterministamente cada fórmula, tarifa Nov 2026, regla de paso y pista diferencial en Vitest sin acoplamiento a React/JSDOM, manteniendo el componente UI limpio y legible (`RNF-4`, `RNF-5`). | Portar el IIFE monolítico de 1300 líneas del HTML dentro de un único `useEffect` (difícil de mantener, propenso a fugas en StrictMode y casi imposible de testear con precisión). |
| Dividir `src/app/cotizador/page.tsx` en Server Component (exportando `metadata` literal `"PANELIOS — Cotizador Solar Interactivo"`) + Client Component `src/components/CotizadorInteractivo.tsx`. | Next.js App Router solo permite exportar `metadata` desde Server Components; asegura `<title>` literal del HTML entregado en SSR sin scripts ni mutación manual de `document.title` (`RF-2.1`). | Mantener `"use client"` en `page.tsx` y modificar `document.title` en un efecto (pierde `<title>` SSR y falla en metadatos iniciales). |
| Encapsular 100 % de `cotizador.css` bajo `.panelios-cotizador-root` y cambiar `body { overflow-x: hidden; }` → `overflow-x: clip;` en `globals.css`. | Garantiza `0` fugas de reset (`*`, variables, `input[type="range"]`) hacia `/`, `/soluciones`, `/financiamiento` y `/nosotros`, y desbloquea `position: sticky; top: 0; height: 100vh;` de `.house-pane` en escritorio sin habilitar scroll horizontal (`RF-3`, `RF-4`, `RNF-1`). | Dejar selectores globales `:root`/`*`/`html, body { height: 100% }` en `cotizador.css` (contaminaría todo el sitio) o usar `position: fixed` en `.house-pane` (rompería la fidelidad del grid 50/50). |
| Cargar Leaflet 1.9.4 vía CDN + `next/script` `strategy="afterInteractive"` con callback `onLoad` y guardas seguras cuando `window.L` no está disponible. | Mantiene fidelidad 1:1 con `cotizador-panelios-source.html` sin agregar dependencias npm pesadas ni romper SSR/JSDOM, y resuelve la carrera de carga cuando el usuario llega rápido al Paso 2 (`RF-8.4`, `CL-4`, `RNF-4`). | Instalar `leaflet` + `@types/leaflet` + importación dinámica extra (no solicitado y añade bundling innecesario de iconos por defecto de Leaflet que además no se usan porque el pin es un `divIcon` dorado). |
| Reutilizar `<PaneliosLogo width={34} height={21} className="brand-mark" />` dentro de `<Link href="/" className="brand-lockup">` tanto en `.pane-header` como en `.mobile-brand-bar`. | Los 11 `<polygon>` de `PaneliosLogo.tsx` son bit a bit idénticos al SVG del HTML fuente; evita duplicación de código y cumple la integración confirmada por el usuario con `0` cambios visuales (`RF-2.3`). | Duplicar el bloque `<svg>` inline dos veces dentro del componente. |
| Acotar únicamente `#savingsCalcTooltip` bajo `@media (max-width: 520px)` (`left: 0; right: auto; max-width: calc(100vw - 48px)`). | Conserva intacta la grilla de 2 columnas `.summary-grid` del HTML en escritorio y móvil, resolviendo el único posible recorte del tooltip de la columna izquierda en `360×640` (`RF-13.3`, `RNF-2`). | Cambiar `.summary-grid` a 1 columna en móvil (desviaría el layout visual 1:1 del archivo fuente). |

---

## 5. Estrategia de tests (TDD — Vitest + React Testing Library)

Flujo estricto **rojo → verde** en cada tarea:

1. **Lógica pura (`src/lib/__tests__/cotizador-logic.test.ts`):**
   - Catálogo exacto de 37 comunas, 4 comunas multi-distribuidora, 6 comunas 100 % CGE y 27 Enel; `normalizeStr` sin tildes y `filterComunas`.
   - Tarifas Nov 2026 (`Enel`, `CGE`, `EEPA`, `Luz Andes`, `Sin conexión`) y `getActiveTariff`.
   - Dimensionamiento exacto: `$0` → `0` paneles, `$60.000` (estética 5 → `580W`, estética 6 → `445W`), tope `20` paneles (`$260.000` + estética 8), umbrales de inversor (`3`, `5`, `8`, `10 kW`), precios `On-Grid` (`$850.000/kWp`), `Híbrido`/`Off-Grid` (`$920.000/kWp + $1.300.000 × ceil(kwp/6)`), `batteryModules` acotado a `3`, `surplusClpMonth` con inyección vs `0` en `Off-Grid`/`Sin conexión`, `blackRoofApplied` solo en techos compatibles, `formatPayback` (meses, años exactos, años y meses, `—`), `canProceedStep` en pasos 1–7, `resolveUtilityOnDisableNoGrid` y `buildCotizacionPayload`.
2. **Motor 2.5D (`src/lib/__tests__/cotizador-canvas.test.ts`):**
   - `syncPanelsDifferential`: al subir de 4 a 8 paneles solo las pistas `4..7` cambian `target` y `startTime` mientras `0..3` conservan `progress` intacto; al bajar de 8 a 5 solo `5..7` retraen; nunca excede `20`.
   - `syncEquipmentDifferential`: al pasar de `On-Grid` a `Híbrido` el inversor ya instalado no se reinicia y solo las baterías nuevas inician animación; al subir a `> 18 kWp` los módulos dibujados se acotan a `3`.
   - `renderHouseOn` y `resizeCanvas`: ejecuta sin errores con mock 2D en los 6 materiales de techo (incluyendo `losa-cemento` plano y `blackRoofApplied = true`), durante descenso de techo con líneas guía y descenso de paneles con hilos guía, y degrada silenciosamente cuando `getContext("2d")` devuelve `null`.
3. **CSS y limpieza global (`src/app/__tests__/subpage-layout-css.test.ts`):**
   - Verifica `body { overflow-x: clip; }`, ausencia de clases exclusivas huérfanas del cotizador antiguo en `globals.css`, conservación de clases compartidas de `/soluciones`, `/financiamiento` y `/nosotros`, encapsulación de `cotizador.css` bajo `.panelios-cotizador-root`, `var(--font-inter)`, `@media (max-width: 520px)` en `#savingsCalcTooltip` y `0` colores retirados.
4. **Componente interactivo (`src/components/__tests__/CotizadorInteractivo.test.tsx`):**
   - Flujo end-to-end de los 7 pasos (dueño/tercero/arrendatario, 37 comunas con debounce `300 ms`, 4 multi-distribuidora, Nominatim 4 estados, Leaflet carga diferida y fallback, 6 techos + `zinc metálico` + aviso Pizarreño, slider CLP↔kWh + `500 ms` + cancelación + `$0`, toggle `Sin conexión` + desactivación + chip Paso 2, 3 sistemas, estética 1–10 con 4 estados `#aesInfo` + `#aesBadge` + `#stageStatus`, Paso 7 banner/tarjetas/tooltips/regreso, `#finalForm` con `POST /api/cotizaciones` exacto, idempotencia `hasSubmitted` ante doble submit, tolerancia a fallo HTTP/red, `<Link href="/">` en ambos `.brand-lockup`, ausencia de `Navbar`/`Footer` y limpieza completa al desmontar).
5. **Subpáginas, paleta y metadatos (`src/app/__tests__/SubpagesPalette.test.tsx`, `src/lib/__tests__/palette-audit.test.ts`):**
   - Verifica `metadata` literal de `src/app/cotizador/page.tsx`, eliminación física de `src/components/RoofMapPicker.tsx`, `0` colores retirados en todo `src/`, `0` menciones a `Solar Wave` / `SW-`, y no regresión en `/soluciones`, `/financiamiento`, `/nosotros` y `/api/cotizaciones`.
6. **Puerta final (`T7`):** `npm test`, `npm run typecheck`, `npm run build` y revisión visual en navegador (`1440×900` y `360×640`).
