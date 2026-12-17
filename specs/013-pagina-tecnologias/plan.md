# Plan Técnico — Spec 013: Página de Tecnologías

Basado en: `specs/013-pagina-tecnologias/spec.md` (`Estado: aprobada`)  
Stack vigente: Next.js 15 (App Router), React 19, TypeScript 5.7, CSS modular con tokens Platino & Aqua Splash, Canvas 2D nativo + SVG liviano, Vitest 5.1 + Testing Library + jsdom.

---

## 1. Archivos y responsabilidades

### Archivos existentes a modificar (evolución controlada de contratos)

| Archivo | Responsabilidad y cambio concreto | Requisitos cubiertos |
|---|---|---|
| `src/lib/navbar-logic.ts` | Incorporar `"tecnologias"` a `NavRouteKey`; activar el ítem `"tecnologias"` en `PRIMARY_NAV_ITEMS` apuntando a `"/tecnologias"` (retirando `isPlaceholder`, `placeholderTitle`, `placeholderAriaLabel` y `#tecnologias-proximamente`); ampliar `HERO_ROUTES` de 4 a **5** rutas añadiendo `"/tecnologias"`; reconocer `"/tecnologias"` y subrutas en `getActiveNavKey`. | `RF-1`, `RF-2` |
| `src/components/Navbar.tsx` | Renderizar «Tecnologías» como `<Link href="/tecnologias">` navegable en escritorio y en `.mobile-drawer` con `aria-current="page"`, clase `.is-active` y cierre automático del menú móvil (`onClick={closeMenus}`). Limpiar los handlers de placeholder si ya no existen ítems `isPlaceholder`. | `RF-1`, `RF-2` |
| `src/components/navbar.css` | Retirar reglas huérfanas de cursor placeholder si se eliminan por completo los ítems `aria-disabled="true"` del navbar (o preservar compatibilidad si alguna prueba revisa la regla; verificar en `Navbar.test.tsx`). Mantener `z-index: 100` en `.sw-navbar`. | `RF-1`, `RF-12` |
| `src/lib/page-transition-logic.ts` | Ampliar `PUBLIC_SHOWCASE_ROUTES` de 7 a **8** rutas añadiendo `"/tecnologias"` para ejecutar la transición fluida de ruta pública (`160 ms` salida / `140 ms` entrada). | `RF-2` |

> **Sin cambios intencionales:** `src/components/Footer.tsx` y `src/lib/footer-data.ts` permanecen intactos (`RF-3`). `src/app/layout.tsx` ya envuelve todas las rutas con `PageTransitionProvider` y `MaintenanceGate`, cubriendo `/tecnologias` automáticamente (`RF-2`).

### Archivos nuevos a crear

| Archivo | Responsabilidad | Requisitos cubiertos |
|---|---|---|
| `src/lib/tecnologias-data.ts` | Catálogo tipado e inmutable de las 4 tecnologías (`Paneles Monocristalinos 585 W N-Type Half-Cell`, `Inversor Huawei SUN2000 Híbrido L1`, `Batería Huawei LUNA2000-5-E0`, `Anclaje Antisísmico Panelios 9.0+`), orden fijo de pestañas, rutas locales de las 5 imágenes `/assets/tecnologias/*.jpg`, listas exactas de los 8 artefactos de Paneles y los 8 artefactos de Batería, 4 Modos de Casa, 3 hotspots y 4 presets del Anclaje, métricas Bento `2×2` y tablas completas de ficha técnica (`0` Pylontech, `0` URLs externas). | `RF-5`, `RF-7`, `RF-9`, `RF-13`, `RF-19`, `RF-21`, `RF-22`, `RF-24` |
| `src/lib/tecnologias-logic.ts` | Funciones puras deterministas y libres de efectos secundarios para: presupuesto/curva solar `07:00–19:00` y sobrecarga de Paneles; matriz de flujos y `SoC` del Inversor Huawei (`normal` / `corte < 10 ms`); cálculo de autonomía `H h MM m`, detección de Modo de Casa activo/personalizado y progreso `96 h` de Batería Huawei LUNA2000; clasificación de exigencia y estado estructural `0 %–100 %` del Anclaje; compuerta booleana de ejecución de lluvia y avance de tiempo `advanceCanvasTime(t, dtSec)`. | `RF-10`–`RF-23`, `RNF-2`, `RNF-3`, `CL-1`–`CL-7` |
| `src/components/TecnologiasHero.tsx` | Portada full-viewport (`100svh`, `data-navbar-hero="true"`) reutilizando `hero-section.css` con fotografía fija única `/assets/tecnologias/hero.jpg` (sin carrusel ni Ken Burns), asentamiento `swHeroBackdropSettle 950ms`, respaldo `onError` en `#0b1526`, `RevealText` en `<h1>` blanco sólido `#ffffff` (sin nuevos `background-clip: text`), descripción breve y botón pill blanco `Cotizar` → `/cotizador` en `.hero-right-corner`. | `RF-4`, `RF-5`, `RF-6`, `RNF-1`, `RNF-3`, `RNF-6` |
| `src/components/TecnologiasCanvas25D.tsx` | Escenario isométrico 2.5D liviano en Canvas 2D nativo (mismo lenguaje arquitectónico que `SeismicCanvasStage` / `SolutionCanvasStage`, paleta Platino & Aqua Splash `#85ced1`/`#2a7d81`/`#0b1526`) con 4 renderizadores dedicados según la pestaña activa, DPR cap `2`, `ResizeObserver`, `IntersectionObserver`, `visibilitychange` y vista estática nítida bajo `prefers-reduced-motion: reduce`. | `RF-11`, `RF-15`–`RF-17`, `RF-20`, `RF-22`, `RF-23`, `RNF-1`–`RNF-3` |
| `src/components/WinterRainOverlay.tsx` | Capa liviana de gotas de lluvia en Canvas 2D (`position: fixed; inset: 0; pointer-events: none; z-index: 50`, siempre debajo del `Navbar` `z-index: 100` y del `Drawer` `z-index: 120`), con transición de opacidad al pausarse fuera del viewport de simuladores, pausa en `document.hidden`, desactivación en `prefers-reduced-motion` y desmontaje limpio al cambiar a `Verano`, cambiar de pestaña o salir de `/tecnologias`. | `RF-12`, `RNF-2`, `RNF-3`, `CL-3` |
| `src/components/TecnologiasLab.tsx` | Contenedor interactivo principal (`65 % / 35 %` sobre superficie clara `#ffffff`/`#edf1f4`) que mantiene el estado de las 4 pestañas durante la visita, barra de pestañas accesibles (`tablist`/`tab`/`tabpanel`, `ArrowLeft`/`ArrowRight`/`Home`/`End`), los 4 simuladores (con **una sola imagen representativa** sobre el selector numérico en Pestaña 01 y Pestaña 03), curva solar SVG liviana `07:00–19:00`, tarjeta derecha + Bento `2×2` y Cajón lateral modal accesible (`role="dialog"`, `aria-modal="true"`, trampa de foco, `Escape`, bloqueo de scroll del body y retorno de foco). | `RF-7`–`RF-25`, `RNF-1`–`RNF-6`, `CL-1`–`CL-7` |
| `src/components/tecnologias.css` | Estilos encapsulados de `/tecnologias` bajo `.sw-tech-*` usando tokens de `globals.css`, cumplimiento de *The Two Borders Rule* (`#b6c2cc` decorativo, `#64748b`/`#2a7d81` controles), *The Aqua Ink Rule* (`#04262b` sobre `#85ced1`), objetivos táctiles `>= 44 px`, `tabular-nums`, `0` `text-transform: uppercase`, `0` colores retirados ni `#00C2CB`/`#0891B2`, `z-index: 50` (lluvia) y `z-index: 120` (drawer), y layout responsivo `360 px`–`1440 px+`. | `RNF-1`, `RNF-4`, `RNF-5` |
| `src/app/tecnologias/page.tsx` | Server Component de la ruta `/tecnologias` exportando `metadata` SEO literal de Panelios y componiendo `<Navbar variant="hero" />`, `<main>` (`<TecnologiasHero />` + `<TecnologiasLab />`) y `<Footer />`. | `RF-1`–`RF-6` |

### Assets visuales locales (Compuerta de aprobación previa — `RF-5`)

Antes de la validación final, deben existir exactamente **5 imágenes locales** (aprobadas visualmente por el usuario mediante documento previo, `0` URLs externas):
1. `public/assets/tecnologias/hero.jpg` — Fotografía de portada conjunta: un par de paneles solares + batería blanca Huawei LUNA2000 + inversor blanco Huawei SUN2000 (**sin** anclaje antisísmico y **sin** Pylontech).
2. `public/assets/tecnologias/panel-585w.jpg` — Render limpio individual del Panel Monocristalino 585 W N-Type Half-Cell.
3. `public/assets/tecnologias/inversor-huawei.jpg` — Render limpio individual del Inversor Huawei SUN2000 Híbrido L1 (blanco).
4. `public/assets/tecnologias/bateria-huawei.jpg` — Render limpio individual de la Batería Huawei LUNA2000-5-E0 (blanca).
5. `public/assets/tecnologias/anclaje-panelios.jpg` — Render limpio individual del Anclaje Antisísmico Panelios 9.0+.

---

## 2. Funciones puras y modelo determinista (`src/lib/tecnologias-logic.ts`)

Todas las funciones de cálculo y temporización reciben sus entradas explícitas (incluido tiempo `t` / `dtSec` o reloj `now` cuando aplica) y no acceden a `window`, `document` ni `Date.now()`:

- **Pestaña 01 — Paneles 585 W (`RF-10`, `RF-11`, `RF-13`, `RF-14`, `CL-1`, `CL-2`, `CL-7`):**
  - `clampPanelCount(n: number): number` → entero acotado en `[1, 12]`.
  - `computePanelsSimulation(panelCount: number, season: SeasonKey, activeApplianceIds: readonly string[]): PanelsSimulationResult`
    - `installedWatts = n * 585`
    - `dailyKwh = round1(n * (season === "verano" ? 3.8 : 1.75))`
    - `wattsPerPanel = season === "verano" ? 585 : 585 * 0.46` (`269.1 W`)
    - `availableWatts = season === "verano" ? n * 585 : Math.round(n * 585 * 0.46)`
    - `activeLoadWatts = suma(consumos de activeApplianceIds)` (inicial: `20 + 15 + 65 + 150 = 250 W`)
    - `isOverloaded = activeLoadWatts > availableWatts`
    - `requiredPanels = activeLoadWatts === 0 ? 0 : Math.ceil(activeLoadWatts / wattsPerPanel)`
    - `recommendedAddCount = isOverloaded && requiredPanels <= 12 ? requiredPanels - n : 0`
    - `exceedsMaxCapacity = isOverloaded && (n >= 12 || requiredPanels > 12)`
  - `computeSolarCurvePoints(panelCount: number): SolarCurvePoint[]` → genera los puntos horarios deterministas de `07:00` a `19:00` (`13` muestras) con potencia `summerWatts` y `winterWatts` (curva sinusoidal limpia centrada en `13:00`).

- **Pestaña 02 — Inversor Huawei SUN2000 (`RF-15`–`RF-18`, `CL-4`):**
  - `clampReservePct(pct: number): number` → entero acotado en `[10, 80]`.
  - `computeInverterSimulation(moment: InverterMoment, reservePct: number, blackout: boolean): InverterSimulationResult`
    - `reserva = clampReservePct(reservePct)`
    - Matriz exacta de flujos (`panelsToInverter`, `inverterToHome`, `inverterToBattery`, `batteryToInverter`, `gridToInverter`, `gridDisconnected`) y `socPct`:
      - Normal + `mediodia`: `P→I`, `I→H`, `I→B`; `socPct = 85`.
      - Normal + `noche`: `B→I`, `I→H`; `socPct = Math.min(95, reserva + Math.round((100 - reserva) * 0.45))`.
      - Normal + `madrugada`: `G→I`, `I→H` (batería protegida); `socPct = reserva`.
      - Corte + `mediodia`: `P→I`, `B→I`, `I→H`, `gridDisconnected = true`; `socPct = Math.max(12, reserva - 6)`.
      - Corte + `noche` o `madrugada`: `B→I`, `I→H`, `gridDisconnected = true`; `socPct = Math.max(12, reserva - 6)`.
    - Devuelve además `bannerTitle`, `bannerMessage` y `transferTimeLabel` (`"< 10 ms"` en corte).

- **Pestaña 03 — Batería Huawei LUNA2000 (`RF-19`–`RF-21`, `CL-2`, `CL-5`, `CL-7`):**
  - `clampBatteryModules(m: number): number` → entero acotado en `[1, 4]`.
  - `resolveBatteryHouseMode(activeApplianceIds: readonly string[]): BatteryHouseModeId | "personalizado"` → compara exactamente el conjunto de IDs activos contra los 4 Modos (`solo-refrigerador: 150 W`, `esencial: 225 W`, `home-office: 400 W`, `casa-activa: 690 W`).
  - `formatAutonomyDuration(hours: number): string` → convierte horas reales a `"H h MM m"` con minutos rellenados a 2 dígitos (`00`–`59`, redondeo limpio evitando `60 m`).
  - `computeBatterySimulation(modules: number, activeApplianceIds: readonly string[]): BatterySimulationResult`
    - `nominalKwh = m * 5.0`, `usableKwh = m * 5.0 * 0.9`
    - `activeLoadWatts = suma(artefactos activos de Pestaña 03)`
    - Si `activeLoadWatts === 0`: `autonomyHours = null`, `autonomyLabel = "En espera"`, `subStatusLabel = "Sin consumo"`, `timelinePct = 0`.
    - Si `activeLoadWatts > 0`: `autonomyHours = (usableKwh * 1000) / activeLoadWatts`, `autonomyLabel = formatAutonomyDuration(autonomyHours)`, `timelinePct = Math.min(100, (autonomyHours / 96) * 100)`.

- **Pestaña 04 — Anclaje Antisísmico Panelios 9.0+ (`RF-22`, `RF-23`):**
  - `clampStructuralStress(pct: number): number` → entero acotado en `[0, 100]`.
  - `computeSeismicSimulation(stressPct: number, hotspotId: 1 | 2 | 3): SeismicSimulationResult`
    - Clasificación textual: `0 → "Reposo"`, `1..49 → "Viento 120 km/h"`, `50..84 → "Sismo 7.5"`, `85..100 → "Sismo 9.0+"`.
    - Magnitud normalizada de vibración/vectores `intensity = stress / 100`.
    - Indicadores de integridad estructural garantizada constantes: `displacement = "0,0 mm"`, `waterproofing = "100 % Hermético"`, `safetyFactor = "> 2,8x"`.

- **Ciclo de vida de animaciones y lluvia (`RF-12`, `RNF-2`, `RNF-3`, `CL-3`):**
  - `shouldMountWinterRain({ activeTab, season, reducedMotion }): boolean` → `activeTab === "paneles" && season === "invierno" && !reducedMotion`.
  - `shouldRunWinterRainLoop({ mounted, inViewport, documentHidden, reducedMotion }): boolean` → `mounted && inViewport && !documentHidden && !reducedMotion`.
  - `advanceSimulationClock(currentSec: number, dtSec: number, maxDtSec = 0.05): number` → acota saltos de frame tras pestaña oculta.

---

## 3. Algoritmo en pseudocódigo

### Flujo de interacción en `TecnologiasLab` y ciclo de lluvia
```text
ESTADO en TecnologiasLab (persistido durante la visita en /tecnologias):
  activeTab: "paneles" | "inversor" | "bateria" | "anclaje"  (inicial: "paneles")
  panels:    { count: 2, season: "verano", appliances: ["celular","router","notebook","refrigerador"] }
  inverter:  { moment: "mediodia", reservePct: 30, blackout: false }
  battery:   { modules: 1, appliances: ["refrigerador"] }
  anchor:    { stressPct: 0, hotspotId: 1 }
  drawerOpen: false

AL cambiar pestaña (clic o ArrowLeft/ArrowRight/Home/End):
  actualizar activeTab sin reiniciar los sub-estados de las demás pestañas
  re-evaluar shouldMountWinterRain -> si deja de ser ("paneles" + "invierno"), desmontar WinterRainOverlay

EN WinterRainOverlay (cuando mounted === true):
  observar sección #simulador-tecnologias con IntersectionObserver (threshold: 0.05)
  observar visibilitychange y matchMedia("(prefers-reduced-motion: reduce)")
  SI shouldRunWinterRainLoop:
    opacidad = 1, iniciar requestAnimationFrame dibujando gotas livianas con ángulo sutil
  SINO:
    cancelar requestAnimationFrame; si !inViewport -> opacidad = 0 (desvanecimiento suave)
  AL desmontar (cambio a Verano, cambio de pestaña o salida de /tecnologias):
    cancelar requestAnimationFrame y desconectar observadores inmediatamente

EN Drawer de Especificaciones Técnicas (RF-25):
  AL abrir:
    guardar activeElement previo (triggerRef)
    bloquear overflow del body
    mover foco al botón cerrar dentro de [role="dialog"][aria-modal="true"]
  MIENTRAS abierto:
    Tab / Shift+Tab ciclan exclusivamente entre elementos enfocables del Drawer (trampa de foco)
    Escape o clic en backdrop -> cerrar Drawer
  AL cerrar:
    restaurar overflow del body
    devolver foco a triggerRef
```

---

## 4. Interfaz y jerarquía visual

- **Polaridad de superficies (`RNF-1`):**
  - Portada Hero: respaldo oscuro `#0b1526` + doble velo `.hero-scrim` + `<h1>` `#ffffff` sólido + CTA blanco `#ffffff` / `#0b1526`.
  - Sección de simuladores, columna derecha y Drawer: superficie clara `#ffffff` / `#edf1f4`, texto `#0f172a` / `#475569`, bordes decorativos `#b6c2cc`, controles en `#64748b` y estado activo/foco en `#2a7d81` (sobre claro) o `#85ced1` con tinta `#04262b` (badges/acentos Aqua).
  - Pie de página compartido: módulo oscuro panorámico existente sin cambios (`data-navbar-dark-section="true"`).
- **Jerarquía `z-index` verificable (`RF-12`, `RF-25`, `CL-6`):**
  - Contenido base y escenas 2.5D: `z-index: 1`
  - `WinterRainOverlay` (viewport completo `pointer-events: none`): `z-index: 50`
  - `Navbar` fija existente (`.sw-navbar`): `z-index: 100`
  - `Drawer` de especificaciones técnicas (backdrop + panel): `z-index: 120`
- **Corrección clave de selección numérica (`RF-10`, `RF-19`):**
  - En Pestaña `01` y Pestaña `03`, sobre el control stepper (`−` / valor `N` / `+`) y slider se renderiza un recuadro limpio con **una única `<img>`** (`/assets/tecnologias/panel-585w.jpg` o `/assets/tecnologias/bateria-huawei.jpg`) acompañada de su insignia numérica (`N paneles` / `N módulos`). Nunca se renderiza un bucle de `N` imágenes.

---

## 5. Decisiones técnicas justificadas (y alternativas descartadas)

1. **Canvas 2D isométrico nativo (`TecnologiasCanvas25D` + `WinterRainOverlay`)**  
   - *Justificación:* Reutiliza exactamente el lenguaje visual 2.5D y el peso mínimo de `SeismicCanvasStage` y `SolutionCanvasStage`, sin añadir dependencias externas, con control total de DPR, pausa fuera de viewport y `prefers-reduced-motion`.  
   - *Alternativa descartada:* `Three.js` / WebGL o animaciones de lluvia con decenas de nodos DOM CSS (descartados por peso de bundle, consumo de GPU/layout y violación de `RNF-2`).
2. **Curva solar comparativa `07:00–19:00` en SVG determinista puro**  
   - *Justificación:* Permite leer el trazado comparativo Verano vs. Invierno con precisión nítida en cualquier resolución, cero librerías de gráficos (`Chart.js`/`Recharts`) y verificación directa en tests.  
   - *Alternativa descartada:* Librería externa de gráficas (innecesariamente pesada para una curva comparativa fija).
3. **Reutilización de `hero-section.css` en `TecnologiasHero` sin crear nuevos `background-clip: text`**  
   - *Justificación:* Garantiza coherencia exacta de altura `100svh`, `.hero-scrim`, `swHeroBackdropSettle 950ms`, `.hero-body` y `.hero-right-corner`, respetando la regla de `DESIGN.md` de no introducir nuevos degradados en texto (`H1` en `#ffffff` sólido).  
   - *Alternativa descartada:* Hoja CSS Hero duplicada (crea divergencias visuales con `/` y `/soluciones/*`).
4. **Estado de las 4 pestañas levantado en `TecnologiasLab`**  
   - *Justificación:* Cumple `RF-8` y `CL-7` conservando la configuración del usuario al ir y volver entre pestañas durante la misma visita, y mantiene una única fuente de verdad para controlar el montaje de `WinterRainOverlay`.  
   - *Alternativa descartada:* Estado local dentro de cada subcomponente que se reiniciaría al desmontar pestañas.
5. **Activación exclusiva de `/tecnologias` en `Navbar` dejando `Footer` intacto**  
   - *Justificación:* Decisión explícita del usuario (`RF-1`, `RF-3`) y evolución documentada de `PRIMARY_NAV_ITEMS`, `HERO_ROUTES` (`4→5`) y `PUBLIC_SHOWCASE_ROUTES` (`7→8`).  
   - *Alternativa descartada:* Modificar `FOOTER_NAV_LINKS` o crear un cierre promocional extra antes del Footer.

---

## 6. Estrategia de tests (TDD — Vitest + Testing Library + Typecheck + Build)

1. **Tests unitarios de contratos de navegación y transición (actualizados — `T1`):**
   - `src/lib/__tests__/navbar-logic.test.ts`: validar `PRIMARY_NAV_ITEMS` con `/tecnologias` activo, `HERO_ROUTES` de 5 rutas (`+ "/tecnologias"`), `isHeroRoute("/tecnologias") === true`, `getActiveNavKey("/tecnologias") === "tecnologias"`, y `shouldShowAdminLoginInNavbar("/tecnologias") === false`.
   - `src/components/__tests__/Navbar.test.tsx`: validar render navegable de «Tecnologías» en escritorio y móvil, `aria-current="page"`, cierre del cajón móvil y comportamiento `hero-overlay → dark-surface → light-surface → dark-surface` en `/tecnologias`.
   - `src/lib/__tests__/page-transition-logic.test.ts`: validar las **8** rutas públicas en `isPublicShowcaseRoute` (`+ "/tecnologias"`).
2. **Tests unitarios puros de lógica de tecnologías (nuevos — `T2`):**
   - `src/lib/__tests__/tecnologias-logic.test.ts`: cobertura exhaustiva de `RF-9`–`RF-23`, `CL-1`–`CL-7`, verificación exacta de sumas (`250 W` inicial Paneles; `150/225/400/690 W` Modos Batería), `0 W` sin `NaN`/`Infinity`, sobrecarga y techo `12`, matriz completa de 6 escenarios del Inversor, curva `07:00–19:00`, integridad constante del Anclaje y reglas de montaje/pausa de lluvia.
3. **Tests de componentes Canvas 2.5D y lluvia invernal (nuevos — `T3`):**
   - `src/components/__tests__/WinterRainOverlay.test.tsx`: verifica `z-index`/no bloqueo de eventos, montaje solo en `paneles + invierno`, pausa fuera de viewport (`IntersectionObserver`), pausa en `document.hidden`, desactivación en `prefers-reduced-motion: reduce` y desmontaje limpio al cambiar de estación o pestaña.
4. **Tests de integración UI y accesibilidad de Hero, Laboratorio y Drawer (nuevos — `T4`):**
   - `src/components/__tests__/TecnologiasLab.test.tsx`: verifica las 4 pestañas (`tablist`/`tab`/`tabpanel`), teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`), **una sola imagen** en Paneles (aunque se seleccione `6` o `12`) y en Batería (aunque se seleccione `4`), cero menciones a Pylontech, sobrecarga `+ Agregar K`, corte de luz `< 10 ms`, modos y personalización en Batería, 3 hotspots y 4 presets en Anclaje, conservación de estado entre pestañas, apertura/trampa de foco/`Escape`/backdrop/retorno de foco del Drawer, y respaldo `onError` de imágenes.
5. **Test de página y auditorías globales (`T5` y `T6`):**
   - `src/app/tecnologias/__tests__/page.test.tsx`: verifica `metadata`, render de `Navbar`, `TecnologiasHero` (foto fija única sin controles de carrusel, `H1` único, CTA `Cotizar` → `/cotizador`), `TecnologiasLab`, `Footer` intacto y ausencia de Pylontech y URLs externas.
   - Verificación automatizada de paleta (`src/lib/__tests__/palette-audit.test.ts` + aserciones de `0` `#00C2CB`/`#0891B2`, `0` `text-transform: uppercase` en `tecnologias.css`, `0` Pylontech y `0` URLs externas en archivos de tecnologías), `npm test`, `npm run typecheck` y `npm run build`.
