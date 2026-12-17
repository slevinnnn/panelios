# Plan técnico — Spec 012: Unificación fotográfica y transición Hero Morph en soluciones de Inicio

## 1. Arquitectura general y mapa de archivos

| Archivo | Acción | Responsabilidad | RF / RNF / CL cubiertos |
| --- | --- | --- | --- |
| `src/lib/home-data.ts` | Modificar | Derivar `previewImageSrc` de cada fila de `HOME_SOLUTIONS.items` directamente desde `SOLUTIONS_CATALOG[id].hero.slides[0].src` para establecer una única fuente de verdad entre Inicio y las portadas Hero dedicadas. | RF-1, RNF-2 |
| `src/lib/hero-morph-logic.ts` | Crear | Lógica pura y determinista del Hero Morph: constantes de ritmo, resolución del rectángulo de origen efectivo (`resolveMorphOriginRect`), cálculo del recorte GPU-composited `clip-path: inset(...)` (`computeHeroMorphClipPath`), validación de destino (`isHeroMorphDestination`), compuerta de activación/re-entrada (`canStartHeroMorph`) y decisión de relevo (`shouldBeginHeroMorphHandoff`). | RF-3, RF-5, RF-9, RF-10, RF-12, RNF-1, RNF-4, CL-1, CL-2, CL-3, CL-4 |
| `src/components/PageTransitionProvider.tsx` | Modificar | Orquestar el ciclo de vida del Hero Morph (`idle` → `expanding` → `handoff` → `idle`), exponer `startHeroMorph`, `activeMorphSolutionId` y `heroMorphArrival` vía contexto, renderizar la capa compartida fija (`z-index: 200`, `aria-hidden="true"`) por encima de `Navbar`, disparar `router.push` en paralelo, bloquear re-entradas, manejar `popstate` y resguardo de `6000 ms`. | RF-3, RF-5, RF-6, RF-7, RF-9, RF-10, RF-11, RF-12, RNF-1, RNF-3, CL-3, CL-4, CL-5, CL-7 |
| `src/components/page-transition.css` | Modificar | Estilos de la capa compartida fija (`position: fixed; inset: 0; height: 100svh; z-index: 200`), transición GPU-composited de `clip-path` en `600 ms` con `cubic-bezier(0.16, 1, 0.3, 1)`, encuadre fotográfico `object-fit: cover; object-position: center 48%`, velo arquitectónico (*scrim*) progresivo, fondo de respaldo `#0b1526` y fundido limpio de relevo (`<= 90 ms`). | RF-5, RF-6, RNF-1, RNF-2, RNF-4, CL-4, CL-7 |
| `src/app/page.tsx` | Modificar | Integrar en `#soluciones` la captura del rectángulo de origen efectivo al activar una fila (clic primario o `Enter`, respetando `shouldInterceptLinkClick` para exclusiones nativas), invocar `startHeroMorph` con respaldo a navegación directa si devuelve `false`, y reflejar `data-morph-active` / `data-morph-selected` sobre `#soluciones` para el despeje en paralelo. | RF-1, RF-2, RF-3, RF-4, RF-11, RF-12, CL-1, CL-2, CL-3, CL-4, CL-5 |
| `src/app/home.css` | Modificar | Alinear `object-position: center 48%` en `.home-solution-preview-img` (sin alterar hover/foco ni el ocultamiento en `<= 899 px` / `hover: none`) y añadir reglas de despeje en paralelo (`200 ms`, `cubic-bezier(0.16, 1, 0.3, 1)`) cuando `#soluciones` tiene `data-morph-active="true"`, respetando `prefers-reduced-motion: reduce`. | RF-2, RF-4, RF-12, RNF-1, RNF-2, RNF-4 |
| `src/components/SolutionHero.tsx` | Modificar | Detectar llegada vía Hero Morph (`heroMorphArrival` para la ruta actual), activar `data-morph-arrival="true"`, sostener la escala neutra `1,0` de `Foto 1` durante el relevo (`data-ken-burns-hold="true"`) liberándola suavemente después del traspaso, y retener el inicio de la cascada editorial (`H1 → subtítulo → CTA`) hasta `readyForCascade === true` para que nunca corra detrás del overlay. | RF-6, RF-7, RF-8, CL-6 |
| `src/components/hero-section.css` | Modificar | Suprimir `swHeroBackdropSettle` bajo `.hero[data-morph-arrival="true"] .hero-slides`, sostener `transform: scale(1); transition: none;` en `.hero[data-ken-burns-hold="true"] .slide.active img`, y mantener `.hero[data-morph-cascade-ready="false"] .hero-body` en `opacity: 0` hasta el relevo (sin afectar llegadas estándar). | RF-6, RF-7, RF-8, RNF-1, RNF-4, CL-6 |
| `src/__tests__/hero-morph-logic.test.ts` | Crear | Pruebas unitarias puras de `hero-morph-logic.ts` y unificación fotográfica en `home-data.ts`. | RF-1, RF-3, RF-5, RF-9, RF-10, RF-12, CL-1..CL-4 |
| `src/__tests__/hero-morph-transition.test.tsx` | Crear | Pruebas de integración/UI con React Testing Library sobre `PageTransitionProvider`, `#soluciones` en `HomePage` y `SolutionHero`. | RF-2..RF-12, RNF-3, CL-1..CL-7 |

---

## 2. Funciones puras y contratos (`src/lib/hero-morph-logic.ts`)

Todas las decisiones geométricas y de temporización viven en funciones puras deterministas (sin acceso a `window`, `document` ni `Date.now()` implícito; el tiempo o las dimensiones entran como parámetros explícitos):

```ts
export const HERO_MORPH_CLEAR_MS = 200;        // RF-4: 180–240 ms en paralelo desde t=0
export const HERO_MORPH_EXPAND_MS = 600;       // RF-5: 560–640 ms
export const HERO_MORPH_HANDOFF_FADE_MS = 90;  // RF-6: <= 120 ms
export const HERO_MORPH_SAFETY_MS = 6000;      // RF-9, RF-10: resguardo máximo
export const HERO_MORPH_MIN_OPACITY = 0.1;     // Definiciones, RF-3, CL-1
export const HERO_MORPH_PREVIEW_RADIUS_PX = 12;
export const HERO_MORPH_ROW_RADIUS_PX = 10;
export const HERO_MORPH_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
export const HERO_MORPH_FOCAL_POSITION = "center 48%";

export type HeroMorphPhase = "idle" | "expanding" | "handoff";
export type HeroMorphOriginSource = "preview" | "row";

export interface ViewportRect {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

export interface MorphOriginInput {
  readonly previewRect: ViewportRect | null;
  readonly previewOpacity: number;
  readonly previewDisplay: string;
  readonly previewFailed: boolean;
  readonly rowRect: ViewportRect | null;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export interface ResolvedMorphOrigin {
  readonly rect: ViewportRect;
  readonly borderRadiusPx: number;
  readonly source: HeroMorphOriginSource;
}
```

### Pseudocódigo de funciones puras

1. **`isValidViewportRect(rect, viewportWidth, viewportHeight)`** (RF-3, CL-4):
   - Valida `rect !== null`, `viewportWidth > 0`, `viewportHeight > 0`, valores finitos (`Number.isFinite`), `rect.width > 0`, `rect.height > 0`, y que el rectángulo intersecte al menos parcialmente el viewport (`rect.left < viewportWidth`, `rect.top < viewportHeight`, `rect.left + rect.width > 0`, `rect.top + rect.height > 0`).

2. **`resolveMorphOriginRect(input: MorphOriginInput): ResolvedMorphOrigin | null`** (RF-3, CL-1, CL-2, CL-4):
   - Si `!input.previewFailed && input.previewDisplay !== "none" && input.previewOpacity > HERO_MORPH_MIN_OPACITY && isValidViewportRect(input.previewRect, input.viewportWidth, input.viewportHeight)`:
     - Retorna `{ rect: input.previewRect, borderRadiusPx: HERO_MORPH_PREVIEW_RADIUS_PX, source: "preview" }`.
   - Si `isValidViewportRect(input.rowRect, input.viewportWidth, input.viewportHeight)`:
     - Retorna `{ rect: input.rowRect, borderRadiusPx: HERO_MORPH_ROW_RADIUS_PX, source: "row" }`.
   - En otro caso: retorna `null` (el llamador degrada limpiamente a navegación directa estándar).

3. **`computeHeroMorphClipPath(rect, viewportWidth, viewportHeight, borderRadiusPx): string`** (RF-5, RNF-1, CL-7):
   - Clampa las coordenadas al viewport:
     - `top = clamp(rect.top, 0, viewportHeight)`
     - `left = clamp(rect.left, 0, viewportWidth)`
     - `right = clamp(viewportWidth - (rect.left + rect.width), 0, viewportWidth)`
     - `bottom = clamp(viewportHeight - (rect.top + rect.height), 0, viewportHeight)`
     - `radius = Math.max(0, borderRadiusPx)`
   - Devuelve `` `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px round ${radius}px)` ``.
   - El valor final expandido es constante: `HERO_MORPH_EXPANDED_CLIP_PATH = "inset(0px 0px 0px 0px round 0px)"`.

4. **`isHeroMorphDestination(pathname: string): boolean`**:
   - Normaliza `pathname` y retorna `true` solo para `"/soluciones/on-grid"`, `"/soluciones/off-grid"`, `"/soluciones/hibrido"`.

5. **`canStartHeroMorph({ activePhase, prefersReducedMotion, destinationPathname, origin }): boolean`** (RF-12, CL-3, CL-4):
   - Retorna `true` únicamente si `activePhase === "idle"` (bloqueo determinista de re-entrada), `!prefersReducedMotion`, `isHeroMorphDestination(destinationPathname)` y `origin !== null`.

6. **`shouldBeginHeroMorphHandoff({ phase, expansionComplete, routeResolved }): boolean`** (RF-6, RF-7, RF-9):
   - Retorna `phase === "expanding" && expansionComplete && routeResolved`.

---

## 3. Flujo de estados y sincronización exacta

```
Usuario activa fila en #soluciones (t = 0 ms)
  ├─ shouldInterceptLinkClick === null (Ctrl/Cmd/Shift/Alt/clic medio/nueva pestaña)
  │    └─ Comportamiento nativo del navegador (RF-11)
  ├─ prefersReducedMotion === true o resolveMorphOriginRect === null
  │    └─ Navegación directa estándar sin overlay (RF-12, CL-4)
  └─ canStartHeroMorph === true
       ├─ event.preventDefault()
       ├─ Fase -> "expanding" (bloquea re-entrada en #soluciones, CL-3)
       ├─ En paralelo (t = 0 ms):
       │    1. #soluciones recibe data-morph-active="true" -> despeje 200 ms (RF-4)
       │    2. Overlay fijo (z-index: 200, aria-hidden="true") monta en clip-path inicial
       │       y en siguiente rAF inicia transición a inset(0px 0px 0px 0px round 0px) en 600 ms (RF-5)
       │    3. Scrim oscuro arquitectónico sube de opacity 0 -> 1 en 600 ms (RF-5)
       │    4. router.push(destinationUrl) se dispara en paralelo (RF-5)
       │    5. Se arman dos temporizadores: expansionTimer (600 ms) y safetyTimer (6000 ms)
       │
       ├─ Al montar /soluciones/[slug] antes de 600 ms (ej. 120 ms):
       │    • routeResolved = true, pero expansionComplete sigue en false
       │    • SolutionHero ve heroMorphArrival = { destinationPathname, readyForCascade: false }
       │    • SolutionHero monta Foto 1 en opacity: 1, scale: 1.0 (sin swHeroBackdropSettle ni Ken Burns 1.06)
       │      y mantiene .hero-body oculto esperando readyForCascade (RF-6, RF-7)
       │
       ├─ Al cumplirse expansionComplete === true && routeResolved === true:
       │    • Fase -> "handoff"
       │    • heroMorphArrival.readyForCascade = true -> SolutionHero inicia cascada H1 -> subtítulo -> CTA (RF-7)
       │    • Overlay hace fundido de retiro en 90 ms (<= 120 ms) y se desmonta -> Fase "idle" (RF-6)
       │    • Tras el relevo, SolutionHero libera data-ken-burns-hold en el siguiente ciclo/rotación sin salto (CL-6)
       │
       ├─ Si ruta tarda > 600 ms (conexión lenta, RF-9):
       │    • Overlay permanece cubriendo 100vw × 100svh (0 flash blanco, 0 logo) hasta routeResolved o 6000 ms
       │
       └─ Si ocurre popstate o vence 6000 ms (RF-10, CL-5):
            • Cancela timers, desmonta overlay, limpia activeMorphSolutionId y heroMorphArrival -> Fase "idle"
```

---

## 4. Decisiones técnicas justificadas (y alternativas descartadas)

| Decisión | Alternativa descartada | Justificación |
| --- | --- | --- |
| **Overlay fijo `100vw × 100svh` animado con `clip-path: inset(t r b l round radius)` → `inset(0px 0px 0px 0px round 0px)`** | Animar `top`/`left`/`width`/`height` o `transform: translate3d/scale(sx, sy)` | Animar propiedades de caja causa reflujo en cada fotograma (viola `RNF-1`). Animar `scale(sx, sy)` con relaciones de aspecto distintas (especialmente fila móvil `2.5:1` → portada móvil `0.56:1`) deforma la foto y ovala el `border-radius`. `clip-path: inset(... round ...)` es componible en GPU, mantiene `0` reflow, `0` distorsión de aspecto, esquinas perfectamente circulares y encuadre final píxel-a-píxel idéntico a `SolutionHero`. |
| **Orquestación en `PageTransitionProvider` (montado en `layout.tsx`)** | Estado local en `HomePage` o `sessionStorage` | `HomePage` se desmonta en cuanto Next.js cambia de ruta; alojar el overlay y el estado `heroMorphArrival` en `PageTransitionProvider` permite continuidad real a través del cambio de ruta sin desmontar el overlay, sin serializar estado frágil en `sessionStorage` y con limpieza automática en `popstate`. |
| **Derivar `previewImageSrc` en `home-data.ts` desde `SOLUTIONS_CATALOG[id].hero.slides[0].src`** | Copiar manualmente las rutas `/assets/solutions/*-1.jpg` en `home-data.ts` | Garantiza una única fuente de verdad (`RF-1`) sin riesgo de desincronización futura y sin introducir dependencias circulares (`home-data.ts` ya importa de `hero-data.ts`, y `solutions-data.ts` no importa `home-data.ts`). |
| **Retener cascada en `SolutionHero` mediante `key` / bandera `readyForCascade` en lugar de `setTimeout` fijo** | Sumar un `delayMs` fijo de `600 ms` a `HERO_CASCADE_DELAYS_MS` | Un `delayMs` fijo fallaría si la ruta tarda `400 ms` o `900 ms` (conexión lenta) y retrasaría innecesariamente las llegadas directas. Vincular la cascada al estado `readyForCascade` del proveedor garantiza que arranque exactamente en el relevo y mantiene las llegadas directas/Navbar 100 % intactas (`RF-7`, `RF-8`). |
| **Z-index `200` en overlay (`> 100` de `Navbar`) con bloqueo de puntero en el overlay durante `expanding`** | Dejar `Navbar` por encima del overlay | Evita el parpadeo visible cuando `Navbar` cambia de `light-surface` (Inicio `#soluciones`) a `hero-overlay` (portada oscura de solución) a mitad de vuelo; al retirarse el overlay tras el relevo, `Navbar` ya está asentada en `hero-overlay` y 100 % interactiva. |

---

## 5. Estrategia de tests (TDD con Vitest + React Testing Library)

Coherente con el stack del proyecto (`vitest`, `@testing-library/react`, `jsdom`, `tsc --noEmit`):

1. **Tests unitarios puros (`src/__tests__/hero-morph-logic.test.ts`):**
   - Verifica que `HOME_SOLUTIONS.items` coincida 1:1 en `previewImageSrc` con `SOLUTIONS_CATALOG[id].hero.slides[0].src` para `on-grid`, `off-grid` e `hibrido` (`RF-1`).
   - Prueba `resolveMorphOriginRect`:
     - Miniatura visible (`opacity: 1`, `display: "block"`, dimensiones válidas) → elige `"preview"` con `borderRadiusPx: 12` (`RF-3`, `CL-2`).
     - Miniatura oculta (`display: "none"` o `width: 0`) → fallback a `"row"` con `borderRadiusPx: 10` (`CL-1`).
     - Tablet/portátil táctil `>= 900 px` con miniatura en `opacity: 0` (`<= 0.1`) → fallback a `"row"` (`RF-3`, `CL-1`).
     - Miniatura con error de imagen (`previewFailed: true`) → fallback a `"row"` (`CL-4`).
     - Ambos rectángulos inválidos o fuera del viewport → retorna `null` (`CL-4`).
   - Prueba `computeHeroMorphClipPath`: clamping seguro en bordes, formato `inset(... round ...)`, ausencia de valores negativos.
   - Prueba `canStartHeroMorph` (bloqueo re-entrada `CL-3`, `prefersReducedMotion` `RF-12`, destino inválido, origen nulo) y `shouldBeginHeroMorphHandoff` (espera tanto expansión como resolución de ruta `RF-6`, `RF-9`).

2. **Tests de integración/UI (`src/__tests__/hero-morph-transition.test.tsx`):**
   - Con `vi.useFakeTimers()` y mock de `next/navigation`:
     - Clic en fila de `#soluciones` en escritorio activa `data-morph-active="true"`, monta el overlay `aria-hidden="true"` con la imagen `Foto 1`, dispara `router.push` en paralelo y bloquea clics repetidos mientras está activo (`RF-3`, `RF-4`, `RF-5`, `CL-3`).
     - Resolución rápida de ruta (`< 150 ms`): `SolutionHero` monta con `data-morph-arrival="true"`, `data-ken-burns-hold="true"` y `data-morph-cascade-ready="false"` hasta completar `600 ms`, momento en que pasa a `readyForCascade = true` y el overlay se retira tras `90 ms` (`RF-6`, `RF-7`, `CL-6`).
     - Llegada directa o desde Navbar (sin Hero Morph): `SolutionHero` NO tiene `data-morph-arrival="true"` y conserva su entrada estándar (`RF-8`).
     - Conexión lenta (`> 600 ms` y `< 6000 ms`): overlay permanece montado sin flash blanco ni logo hasta resolver ruta; al vencer `6000 ms` se aborta limpiamente restaurando `#soluciones` (`RF-9`, `RF-10`).
     - Evento `popstate` durante expansión: cancela inmediatamente overlay y restaura estado visible (`RF-10`, `CL-5`).
     - Exclusiones nativas (`ctrlKey`, `metaKey`, `shiftKey`, `button: 1`): no disparan Hero Morph (`RF-11`).
     - `prefers-reduced-motion: reduce`: omite overlay y despeje, navega directo (`RF-12`).
   - Regresión: ejecutar toda la suite existente (`npm test`) y `npm run typecheck`.
