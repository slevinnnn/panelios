# Plan Técnico — Spec 015: Calibración exacta de transiciones, tiempos y revelaciones estilo Openbrief

Basado en `specs/015-transiciones-exactas-openbrief/spec.md` (`Estado: aprobada`) y alineado con el stack de Panelios: Next.js 15 (App Router), React 19, TypeScript, Plain CSS, `motion/react`, Vitest + React Testing Library + Playwright, paleta **Platino & Aqua Splash** y tipografía **Host Grotesk**.

---

## 1. Archivos y responsabilidades

### Archivos nuevos
| Archivo | Responsabilidad concreta | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/reveal-runtime.ts` | Despachador liviano compartido en cliente (singleton por suscripción con limpieza automática al llegar a 0 suscriptores) que gestiona un único listener pasivo `scroll`, `resize` y `matchMedia("(prefers-reduced-motion: reduce)")` `"change"` para: (a) disparar la salvaguarda de final de documento (`160 px`) sobre cualquier bloque aún oculto en `ScrollReveal` / `RevealText`, y (b) revelar instantáneamente todos los bloques pendientes si el usuario activa `prefers-reduced-motion: reduce` en vivo. | RF-6, RF-12, RNF-1, CL-2, CL-3, CL-5 |
| `src/components/__tests__/EditorialRoutesAndHover.test.tsx` | Suite focalizada de integración y auditoría CSS para las 3 rutas editoriales sin foto Hero (`/soluciones`, `/financiamiento`, `/nosotros`), micro-interacciones hover `200 ms` / `220 ms` `cubic-bezier(0.44, 0, 0.56, 1)` en todos los botones CTA y enlaces de navegación enumerados en RF-8, y protección de no-regresión en `/cotizador`, `/ingresar` y `/administrador`. | RF-4, RF-8, RF-11, RNF-1, RNF-4 |

### Archivos existentes a modificar
| Archivo | Responsabilidad / cambio concreto | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/reveal-logic.ts` | Fuente única de verdad de constantes calibradas (conservando retrocompatibilidad de todos los exports existentes) + nuevos tokens y helpers puros: `REVEAL_EASING`, `REVEAL_HOVER_EASING`, `REVEAL_NAV_HOVER_MS`, `REVEAL_CTA_HOVER_MS`, perfiles diferenciados `H1` (`850 / 70 / 14 / 38`) y `H2` (`850 / 65 / 12 / 28`), `REVEAL_WORD_MAX_SPREAD_MS = 950`, `REVEAL_SUBTITLE_BLUR_PX = 8`, `REVEAL_SUBTITLE_OFFSET_Y_PX = 14`, `REVEAL_PILL_SCALE_INITIAL = 0.9`, `REVEAL_CTA_OFFSET_Y_PX = 24`, `REVEAL_CTA_SCALE_INITIAL = 0.95`, `REVEAL_CTA_STAGGER_MS = 90`, `REVEAL_BLOCK_DURATION_MS = 1200`, `REVEAL_BLOCK_STAGGER_MS = 140`, `REVEAL_BLOCK_OFFSET_Y_PX = 46`, `REVEAL_BLOCK_SCALE_INITIAL = 0.965`, `REVEAL_BLOCK_BLUR_PX = 0`, `HERO_MEDIA_DURATION_MS = 1350`, `HERO_CASCADE_DELAYS_MS`, `HERO_MORPH_HANDOFF_DELAYS_MS`, `EDITORIAL_ROUTE_DELAYS_MS`, `SECTION_CASCADE_DELAYS_MS`, `REVEAL_VIEWPORT_MARGIN_*_PX`, `REVEAL_BOTTOM_SAFEGUARD_PX = 160`, y funciones puras `resolveViewportRootMarginPx`, `resolveViewportRootMargin`, `isNearDocumentBottom`, `computeWordRevealMaxDelayMs` y `resolveInitialRevealMode` (actualizada con margen activo y salvaguarda de fondo). | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-8, RF-10, RF-12, CL-2, CL-3, CL-5, CL-6 |
| `src/components/reveal.css` | Reescribir las transiciones y keyframes a los parámetros exactos de Openbrief con `cubic-bezier(0.16, 1, 0.3, 1)`: `RevealText` separado por `[data-reveal-level="h1"]` (`850 ms`, `blur(14px) -> 0`, `translate3d(0, 38px, 0)`) y `[data-reveal-level="h2"]` (`850 ms`, `blur(12px) -> 0`, `translate3d(0, 28px, 0)`); `ScrollReveal` por variantes: `card` (`1200 ms`, `46 px`, `scale(0.965 -> 1)`, **sin blur**), `text` y `eyebrow` texto plano (`850 ms`, `blur(8px) -> 0`, `14 px`, sin `scale`), `pill` (`850 ms`, `12 px`, `scale(0.90 -> 1)`, **sin blur**), `cta` (`850 ms`, `24 px`, `scale(0.95 -> 1)`, **sin blur**); regla local `@media (prefers-reduced-motion: reduce)` sin `*` y `0` `pointer-events: none`. | RF-1, RF-3, RF-5, RF-6, RF-12, RNF-1, RNF-3, RNF-4, CL-7 |
| `src/components/RevealText.tsx` | Añadir prop opcional `level?: RevealHeadingLevel` (`"h1" \| "h2"`, inferida por defecto desde `as === "h1" ? "h1" : "h2"`), exponer `data-reveal-level={resolvedLevel}`, usar `H1/H2` stagger (`70 ms` / `65 ms`) y tope determinista `computeWordRevealMaxDelayMs(baseDelayMs)` (`baseDelayMs + 950 ms`), pasar `viewportWidth` y `documentHeight` a `resolveInitialRevealMode`, usar `resolveViewportRootMargin` en `IntersectionObserver`, y suscribirse a `reveal-runtime.ts` para salvaguarda de final de documento (`160 px`) y reacción en vivo a `prefers-reduced-motion`. | RF-1, RF-3, RF-5, RF-6, RF-12, RNF-2, RNF-3, CL-2, CL-3, CL-5, CL-6 |
| `src/components/ScrollReveal.tsx` | Ampliar `RevealVariant` a `"card" \| "text" \| "cta" \| "eyebrow" \| "pill"` y `ScrollRevealTag` añadiendo `"aside"` (para `.sw-tech-product-col` sin romper el CSS grid), usar `REVEAL_BLOCK_STAGGER_MS = 140`, aplicar `resolveViewportRootMargin` en `IntersectionObserver`, pasar `viewportWidth` y `documentHeight` a `resolveInitialRevealMode`, y suscribirse a `reveal-runtime.ts` para salvaguarda de final de documento (`160 px`) y reacción en vivo a `prefers-reduced-motion`. | RF-1, RF-3, RF-4, RF-5, RF-6, RF-7, RF-12, RNF-2, RNF-3, CL-2, CL-3, CL-5, CL-7 |
| `src/components/hero-section.css` | Actualizar `@keyframes swHeroBackdropSettle` a **`opacity: 0.12 -> 1`**, **`scale(0.94) -> scale(1)`**, **sin `filter: blur`** y duración **`1350 ms`** (`cubic-bezier(0.16, 1, 0.3, 1) both`) en `.hero .hero-slides`; conservar intactas las reglas de relevo Hero Morph (`[data-morph-arrival="true"]`, `[data-ken-burns-hold="true"]`, `[data-morph-cascade-ready="false"]`) y Ken Burns; alinear `.hero .btn-primary` hover a `220 ms cubic-bezier(0.44, 0, 0.56, 1)` con `translateY(-2px)` y micro-traslación en su flecha `svg`. | RF-2, RF-8, RF-10, RF-12, RNF-1, RNF-2, RNF-4, CL-1, CL-8 |
| `src/components/HeroSection.tsx` | Actualizar cascada Hero visual (`RF-3`): `RevealText as="h1"` en `HERO_CASCADE_DELAYS_MS.heading` (`620 ms`), subtítulo `variant="text"` en `HERO_CASCADE_DELAYS_MS.subtitle` (`1200 ms`), y dividir `.hero-right-corner` en un contenedor flex normal con dos `<ScrollReveal variant="cta" immediate>` hijos escalonados `+90 ms`: botón `Cotizar` en `HERO_CASCADE_DELAYS_MS.cta` (`1340 ms`) y `.slide-controls` en `HERO_CASCADE_DELAYS_MS.controls` (`1430 ms`). | RF-3, RF-5, RF-12, CL-7 |
| `src/components/SolutionHero.tsx` | Seleccionar tabla de retardos según origen de llegada: en llegada estándar usa `HERO_CASCADE_DELAYS_MS` (`620 / 1200 / 1340 / 1430 ms`); cuando `isMorphArrival === true` usa `HERO_MORPH_HANDOFF_DELAYS_MS` (`100 / 580 / 720 / 810 ms`) retenida hasta `readyForCascade === true`; separar botón `Cotizar` y `.slide-controls` dentro de `.hero-right-corner` con escalonamiento `+90 ms`, preservando íntegro `data-morph-arrival`, `data-ken-burns-hold` y `syncBarFills`. | RF-2, RF-3, RF-10, CL-1 |
| `src/components/TecnologiasHero.tsx` y `src/components/tecnologias.css` | Actualizar `@keyframes swTechHeroSettle` a **`opacity: 0.85 -> 1`**, **`scale(0.95) -> scale(1)`**, **sin `filter: blur`** y duración **`1350 ms`** (`cubic-bezier(0.16, 1, 0.3, 1) both`) en `.sw-tech-hero-media`; mantener cascada `HERO_CASCADE_DELAYS_MS` (`620 / 1200 / 1340 ms`) en `TecnologiasHero.tsx`; calibrar hover `220 ms cubic-bezier(0.44, 0, 0.56, 1)` + `translateY(-2px)` + flecha en `.sw-tech-hero-cta`, `.sw-tech-specs-trigger` y `.sw-tech-drawer-cta`. | RF-2, RF-3, RF-8, RF-12, RNF-1, RNF-2, RNF-4 |
| `src/components/TecnologiasLab.tsx` | Incorporar revelaciones descendentes al desplazarse (`RF-7`): `RevealText as="h2"` en `.sw-tech-lab-heading` (`0 ms`, Nivel 2 `blur 12px / y 28px`), `ScrollReveal as="p" variant="text"` en `.sw-tech-lab-lead` (`300 ms`, `blur 8px / y 14px`), y `ScrollReveal variant="card"` (sin blur, `1200 ms`, `y 46px`, `scale 0.965`) sobre `.sw-tech-tablist` (`480 ms`, `staggerIndex={0}`), `.sw-tech-sim-col` (`480 ms`, `staggerIndex={1}`) y `aside.sw-tech-product-col` (`as="aside"`, `480 ms`, `staggerIndex={2}`), fuera del árbol condicional de pestañas para no reiniciarse nunca al alternar pestañas ni afectar `WinterRainOverlay` ni el cajón modal. | RF-5, RF-6, RF-7, CL-3, CL-5 |
| `src/components/Footer.tsx` y `src/components/footer.css` | Cambiar `.sw-footer-cta-pill` de `variant="eyebrow"` a **`variant="pill"`** (sin `filter: blur`, `scale 0.90 -> 1`, `y +12 px`, evitando artefactos con `backdrop-filter: blur(14px)`); heredar automáticamente los nuevos `SECTION_CASCADE_DELAYS_MS` (`0 / 140 / 300 / 420 / 480 ms`); alinear hover de `.sw-footer-cta-primary` y `.sw-footer-cta-arrow` a `220 ms cubic-bezier(0.44, 0, 0.56, 1)` y `translateY(-2px)`. | RF-5, RF-6, RF-8, RNF-1, CL-5 |
| `src/app/page.tsx`, `src/app/home.css`, `src/components/HomePillarsSection.tsx`, `src/components/SeismicResilienceSection.tsx`, `src/components/seismic-resilience-section.css`, `src/components/HomePostventaSection.tsx`, `src/components/SolutionDetailPage.tsx` y sus subcomponentes | Heredan automáticamente los valores exactos de `SECTION_CASCADE_DELAYS_MS` (`0 / 140 / 0 / 300 / 420 / 480 / 0 ms`), `RevealText` Nivel 2 (`H2`: `blur 12px / y 28px / 65ms`) y `ScrollReveal` (`eyebrow` texto plano en `.home-purpose-label` con `blur 8px`, `card` sin blur en `1200 ms`); alinear hover de `.home-btn-primary`, `.home-btn-primary--aqua`, `.home-cta-arrow` (`home.css`) y `.cta-btn` / `.cta-btn-arrow` (`seismic-resilience-section.css`) a `220 ms cubic-bezier(0.44, 0, 0.56, 1)` y `translateY(-2px)`. | RF-5, RF-6, RF-8, RNF-1, RNF-4 |
| `src/app/soluciones/page.tsx`, `src/app/soluciones/soluciones.css`, `src/app/financiamiento/page.tsx`, `src/app/nosotros/page.tsx` | Sustituir `HERO_CASCADE_DELAYS_MS` por **`EDITORIAL_ROUTE_DELAYS_MS`** (`RF-4`): en `/soluciones`, `H1` (`150 ms`), ficha lateral de paneles (`550 ms`, `scrollDelayMs={0}`) y 3 tarjetas (`750 ms`, `staggerIndex`, `scrollDelayMs={0}`); en `/financiamiento` y `/nosotros`, `H1` (`150 ms`), subtítulo (`730 ms`) y tarjetas (`920 ms`, `staggerIndex`, `scrollDelayMs={0}`); alinear hover de `.solution-selectable-card` en `soluciones.css` a `220 ms cubic-bezier(0.44, 0, 0.56, 1)` y `translateY(-2px)`. | RF-4, RF-5, RF-6, RF-8, CL-3 |
| `src/components/navbar.css` y `src/app/globals.css` | Alinear `.sw-navbar .nav-links a` (y enlaces de menú móvil) a `color 200ms cubic-bezier(0.44, 0, 0.56, 1)`, `.sw-navbar .nav-cta` a `220ms cubic-bezier(0.44, 0, 0.56, 1)` con micro-elevación `translateY(-2px)` en hover (respetando `prefers-reduced-motion: reduce`), y `.btn-electric` / `.btn-amber` en `globals.css` a `220ms cubic-bezier(0.44, 0, 0.56, 1)`. | RF-8, RF-12, RNF-1 |
| `src/components/PageTransitionProvider.tsx` y `src/lib/page-transition-logic.ts` | **Sin cambios funcionales necesarios en el motor SPA/Morph** (ya cumple transición directa sin velo blanco ni logo y Hero Morph `200 / 600 / 90 / 6000 ms`); solo validación de regresión para garantizar 100 % compatibilidad con RF-9, RF-10 y RF-11. | RF-9, RF-10, RF-11, CL-1, CL-4 |

---

## 2. API exacta de tokens y funciones puras (`src/lib/reveal-logic.ts`)

Todas las constantes de movimiento viven en `src/lib/reveal-logic.ts` manteniendo retrocompatibilidad con todos los símbolos ya importados en el proyecto y exponiendo la nueva jerarquía exacta de Spec 015:

```ts
// Curvas maestras (RF-1, RF-8)
export const REVEAL_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
export const REVEAL_HOVER_EASING = "cubic-bezier(0.44, 0, 0.56, 1)";
export const REVEAL_NAV_HOVER_MS = 200;
export const REVEAL_CTA_HOVER_MS = 220;

// Portadas Hero visuales (RF-2)
export const HERO_MEDIA_DURATION_MS = 1350;
export const HERO_MEDIA_DELAY_MS = 0;
export const HERO_MEDIA_BLUR_PX = 0;
export const HERO_DARK_INITIAL_OPACITY = 0.12;
export const HERO_DARK_INITIAL_SCALE = 0.94;
export const HERO_LIGHT_INITIAL_OPACITY = 0.85;
export const HERO_LIGHT_INITIAL_SCALE = 0.95;

// Jerarquía tipográfica Nivel 1 (H1) y Nivel 2 (H2) (RF-5)
export const REVEAL_WORD_DURATION_MS = 850;
export const REVEAL_H1_WORD_STAGGER_MS = 70;
export const REVEAL_H1_BLUR_PX = 14;
export const REVEAL_H1_OFFSET_Y_PX = 38;

export const REVEAL_H2_WORD_STAGGER_MS = 65;
export const REVEAL_H2_BLUR_PX = 12;
export const REVEAL_H2_OFFSET_Y_PX = 28;

// Alias retrocompatibles (apuntan al perfil H2 por defecto de RevealText as="h2")
export const REVEAL_WORD_STAGGER_MS = REVEAL_H2_WORD_STAGGER_MS; // 65
export const REVEAL_WORD_BLUR_PX = REVEAL_H2_BLUR_PX;            // 12
export const REVEAL_WORD_OFFSET_Y_PX = REVEAL_H2_OFFSET_Y_PX;    // 28
export const REVEAL_WORD_MAX_SPREAD_MS = 950;                    // Tope determinista: base + 950 ms
export const REVEAL_WORD_MAX_DELAY_MS = 1570;                    // HERO_CASCADE_DELAYS_MS.heading (620) + 950

// Nivel 3 (subtítulos / etiquetas texto plano) y Nivel 4 (píldoras con fondo) (RF-3, RF-5)
export const REVEAL_SUBTITLE_DURATION_MS = 850;
export const REVEAL_SUBTITLE_BLUR_PX = 8;
export const REVEAL_SUBTITLE_OFFSET_Y_PX = 14;
export const REVEAL_SUBTITLE_MAX_NODES = 4;

export const REVEAL_PILL_DURATION_MS = 850;
export const REVEAL_PILL_OFFSET_Y_PX = 12;
export const REVEAL_PILL_SCALE_INITIAL = 0.9;
export const REVEAL_PILL_BLUR_PX = 0;

// Botones CTA y controles (RF-3, RF-6)
export const REVEAL_CTA_DURATION_MS = 850;
export const REVEAL_CTA_OFFSET_Y_PX = 24;
export const REVEAL_CTA_SCALE_INITIAL = 0.95;
export const REVEAL_CTA_STAGGER_MS = 90;
export const REVEAL_CTA_BLUR_PX = 0;

// Tarjetas y bloques visuales al desplazarse (RF-6)
export const REVEAL_BLOCK_DURATION_MS = 1200;
export const REVEAL_BLOCK_STAGGER_MS = 140;
export const REVEAL_BLOCK_OFFSET_Y_PX = 46;
export const REVEAL_BLOCK_SCALE_INITIAL = 0.965;
export const REVEAL_BLOCK_BLUR_PX = 0;
export const REVEAL_BLOCK_MAX_DELAY_MS = 1500;

// Márgenes adaptables de viewport y salvaguarda de final de documento (RF-6, CL-3, CL-5)
export const REVEAL_OBSERVER_THRESHOLD = 0.06;
export const REVEAL_VIEWPORT_MOBILE_MAX_WIDTH_PX = 768;
export const REVEAL_VIEWPORT_SHORT_MAX_HEIGHT_PX = 720;
export const REVEAL_VIEWPORT_MARGIN_DESKTOP_PX = -135;
export const REVEAL_VIEWPORT_MARGIN_SHORT_PX = -64;
export const REVEAL_VIEWPORT_MARGIN_MOBILE_PX = -48;
export const REVEAL_BOTTOM_SAFEGUARD_PX = 160;

// Cascadas exactas de entrada a ruta y secciones (RF-3, RF-4, RF-6, RF-10)
export const HERO_CASCADE_DELAYS_MS = {
  eyebrow: 400,
  heading: 620,
  headingSolo: 620,
  subtitle: 1200,
  cta: 1340,
  controls: 1430,
  cards: 1500,
} as const;

export const HERO_MORPH_HANDOFF_DELAYS_MS = {
  heading: 100,
  subtitle: 580,
  cta: 720,
  controls: 810,
} as const;

export const EDITORIAL_ROUTE_DELAYS_MS = {
  heading: 150,
  subtitle: 730,
  solucionesPanelCard: 550,
  solucionesCards: 750,
  cards: 920,
} as const;

export const SECTION_CASCADE_DELAYS_MS = {
  eyebrow: 0,
  heading: 140,
  headingSolo: 0,
  subtitle: 300,
  body: 300,
  cta: 420,
  action: 420,
  cards: 480,
  media: 480,
  standaloneBlock: 0,
} as const;

export type RevealHeadingLevel = "h1" | "h2";
export type RevealVariant = "card" | "text" | "cta" | "eyebrow" | "pill";
```

### Funciones puras nuevas y actualizadas (sin acceso implícito a `window`, `document` ni reloj)

1. **`resolveRevealWordStaggerMs(level: RevealHeadingLevel): number`**:
   - Retorna `70` para `"h1"` y `65` para `"h2"`.
2. **`computeWordRevealMaxDelayMs(baseDelayMs: number, spreadMs = REVEAL_WORD_MAX_SPREAD_MS): number`**:
   - Retorna `Math.max(0, baseDelayMs) + Math.max(0, spreadMs)` (implementa `min(base + idx * stagger, base + 950)` de `RF-5`).
3. **`resolveViewportRootMarginPx(viewportWidth: number, viewportHeight: number): number`**:
   - Si `!Number.isFinite(viewportWidth) || !Number.isFinite(viewportHeight)` retorna `REVEAL_VIEWPORT_MARGIN_MOBILE_PX` (`-48`).
   - Si `viewportWidth <= 768` → `-48`.
   - Si `viewportHeight < 720` → `-64`.
   - Si no (`> 768` y `>= 720`) → `-135`.
4. **`resolveViewportRootMargin(viewportWidth: number, viewportHeight: number): string`**:
   - Retorna `` `0px 0px ${resolveViewportRootMarginPx(viewportWidth, viewportHeight)}px 0px` ``.
5. **`isNearDocumentBottom(scrollY: number, viewportHeight: number, documentHeight: number, thresholdPx = REVEAL_BOTTOM_SAFEGUARD_PX): boolean`**:
   - Si `viewportHeight <= 0 || documentHeight <= 0` retorna `false`.
   - Retorna `scrollY + viewportHeight >= documentHeight - Math.max(0, thresholdPx)`.
6. **`resolveInitialRevealMode(input: InitialRevealModeInput): InitialRevealMode`**:
   - Campos añadidos opcionales (retrocompatibles): `viewportWidth?: number`, `documentHeight?: number`, `bottomSafeguardPx?: number`.

---

## 3. Algoritmos en pseudocódigo

### A. Resolución inicial + salvaguarda de final de documento (`RF-6`, `CL-3`, `CL-5`)
```text
función resolveInitialRevealMode({
  immediate, rectTop, rectBottom, viewportHeight, scrollY,
  prefersReducedMotion, supportsObserver,
  viewportWidth, documentHeight, bottomSafeguardPx = 160
}):
  si prefersReducedMotion o !supportsObserver o viewportHeight <= 0:
    retornar "visible-static"

  // Bloque ya superado por encima del viewport (recarga desplazada o #hash)
  si rectBottom <= 0:
    retornar "visible-static"

  estaEnViewport = rectTop < viewportHeight

  si immediate:
    // Sobre el pliegue real -> cascada inmediata; bajo el pliegue en móvil -> scroll
    retornar estaEnViewport ? "animate-immediate" : "observe-hidden"

  // Modo scroll con recarga desplazada / #hash
  si estaEnViewport y scrollY > 0:
    retornar "visible-static"

  // Salvaguarda de final de documento al montar (página corta o ya en los últimos 160 px)
  si documentHeight !== undefined y estaEnViewport
     y isNearDocumentBottom(scrollY, viewportHeight, documentHeight, bottomSafeguardPx):
    retornar "animate-immediate"

  // Carga inicial en scrollY == 0: revelar solo si está por encima del margen inferior activo
  marginPx = viewportWidth !== undefined
    ? resolveViewportRootMarginPx(viewportWidth, viewportHeight)
    : 0
  cutoffY = max(0, viewportHeight + marginPx)
  si scrollY <= 0 y rectTop < cutoffY:
    retornar "animate-immediate"

  retornar "observe-hidden"
```

### B. Despachador compartido cliente (`src/lib/reveal-runtime.ts`) para salvaguarda `160 px` y `prefers-reduced-motion` en vivo (`CL-2`, `CL-3`, `CL-5`)
```text
estado global del módulo (solo cliente):
  pendingTargets: Map<HTMLElement, { onReveal: () => void; onReducedMotion: () => void }>
  scrollAttached = false
  mqlAttached = false

función registerHiddenRevealTarget(node, callbacks):
  pendingTargets.set(node, callbacks)
  si !scrollAttached:
    window.addEventListener("scroll", evaluateSafeguards, { passive: true })
    window.addEventListener("resize", evaluateSafeguards, { passive: true })
    scrollAttached = true
  si !mqlAttached y window.matchMedia existe:
    mql = window.matchMedia("(prefers-reduced-motion: reduce)")
    mql.addEventListener("change", handleReducedMotionChange) // + fallback addListener
    mqlAttached = true

  retornar función cleanup():
    pendingTargets.delete(node)
    si pendingTargets.size === 0:
      desconectar listeners de window y mql (0 fugas)

función evaluateSafeguards():
  nearBottom = isNearDocumentBottom(
    window.scrollY,
    window.innerHeight,
    document.documentElement.scrollHeight,
    REVEAL_BOTTOM_SAFEGUARD_PX
  )
  para cada [node, callbacks] en pendingTargets:
    rect = node.getBoundingClientRect()
    si rect.bottom <= 0 o (nearBottom y rect.top < window.innerHeight + REVEAL_BOTTOM_SAFEGUARD_PX):
      callbacks.onReveal() // desconecta observer, marca visible y llama cleanup

función handleReducedMotionChange(event):
  si event.matches === true:
    para cada callbacks en pendingTargets:
      callbacks.onReducedMotion() // pasa inmediatamente a visible sin animación
```

### C. Coordinación de `SolutionHero` con Hero Morph (`RF-2`, `RF-3`, `RF-10`, `CL-1`)
```text
al renderizar SolutionHero:
  isMorphArrival = heroMorphArrival !== null && heroMorphArrival.destinationPathname === normalizedHref
  morphCascadeReady = !isMorphArrival || heroMorphArrival.readyForCascade

  delays = isMorphArrival
    ? HERO_MORPH_HANDOFF_DELAYS_MS   // H1: 100, subtitle: 580, cta: 720, controls: 810
    : HERO_CASCADE_DELAYS_MS         // H1: 620, subtitle: 1200, cta: 1340, controls: 1430

  // En hero-section.css:
  // - Llegada estándar -> .hero-slides anima swHeroBackdropSettle 1350ms (0.12->1, scale 0.94->1, 0 blur)
  // - Llegada Hero Morph -> [data-morph-arrival="true"] .hero-slides { animation: none; opacity: 1; transform: scale(1); }
  //   y [data-morph-cascade-ready="false"] .hero-body { opacity: 0; pointer-events: none; }
  //   Al pasar readyForCascade a true, cascadeKey cambia ("morph-hold" -> "morph-ready"),
  //   remontando limpiamente H1, subtítulo, botón Cotizar y .slide-controls con delays de Hero Morph.
```

---

## 4. Decisiones técnicas justificadas (y alternativa descartada)

| Decisión | Alternativa descartada | Justificación |
|---|---|---|
| **Keyframes CSS declarativos sobre `.hero-slides` (`0.12 → 1`, `scale 0.94 → 1`) y `.sw-tech-hero-media` (`0.85 → 1`, `scale 0.95 → 1`) en `1350 ms` sin `blur`** | Estado `useState(false)` en cliente o `motion.div initial={{ opacity: 0 }}` | Evita `opacity: 0` en el HTML SSR (protege LCP y elimina hydration mismatch, `RNF-2`), mantiene el fondo `#0b1526` / `#ffffff` sin flash blanco, elimina el costo GPU del `filter: blur` sobre imágenes full-bleed y deja intacta la transición Ken Burns de `.slide.active img` (`RF-2`, `RNF-1`). |
| **Despachador compartido `reveal-runtime.ts` (1 listener pasivo `scroll`/`resize` + 1 `matchMedia`) en lugar de un listener por cada instancia de `ScrollReveal`/`RevealText`** | Registrar `window.addEventListener("scroll", ...)` y `matchMedia.addEventListener` dentro de cada una de las ~40 instancias por página | Evita multiplicar decenas de listeners activos por página (`RNF-1`), garantiza limpieza determinista al quedar 0 bloques pendientes, resuelve instantáneamente la salvaguarda de `160 px` al fondo del documento (`CL-3`, `CL-5`) y permite reaccionar en vivo a `prefers-reduced-motion: reduce` (`CL-2`). |
| **Variante explícita `variant="pill"` separada de `variant="eyebrow"` en `ScrollReveal`, y `level?: "h1" \| "h2"` inferida por defecto desde `as` en `RevealText`** | Aplicar `filter: blur(8px)` también a `variant="eyebrow"` en `.sw-footer-cta-pill` o forzar prop obligatoria en todos los `<RevealText>` | Evita artefactos de composición al combinar `filter: blur()` con `backdrop-filter: blur(14px)` en `.sw-footer-cta-pill` (`RF-5`), mantiene el texto plano `.home-purpose-label` con `blur(8px) -> 0`, y aplica automáticamente `H1 (14px/38px/70ms)` vs `H2 (12px/28px/65ms)` en toda la app sin cambios rompientes en consumidores existentes. |
| **Escalonar `+90 ms` el botón `Cotizar` y `.slide-controls` mediante dos `<ScrollReveal variant="cta">` hijos dentro de `.hero-right-corner`** | Mantener un único wrapper `<ScrollReveal>` sobre `.hero-right-corner` o animar con `nth-child` CSS frágil | Mantiene intacta la geometría `flex-direction: column; align-items: flex-end; gap: 18px` de `.hero-right-corner` en desktop y móvil, y ejecuta el stagger exacto `1340 ms` → `1430 ms` (estándar) y `720 ms` → `810 ms` (Hero Morph) de forma declarativa y testeable (`RF-3`, `RF-10`). |
| **Tabla `EDITORIAL_ROUTE_DELAYS_MS` dedicada para `/soluciones`, `/financiamiento` y `/nosotros` (`H1: 150 ms`)** | Reutilizar `HERO_CASCADE_DELAYS_MS.heading = 620 ms` en páginas blancas sin imagen Hero | Evita `620 ms` de pantalla blanca vacía percibida como lentitud en páginas editoriales sin foto de fondo, preservando exactamente los mismos intervalos relativos pausados hacia subtítulo, ficha y tarjetas (`RF-4`). |
| **Envolver `.sw-tech-tablist`, `.sw-tech-sim-col` y `aside.sw-tech-product-col` (usando `ScrollReveal as="aside"`) fuera del cambio condicional de `activeTab`** | Aplicar `ScrollReveal` dentro de cada panel condicional `activeTab === "..."` | Las revelaciones del laboratorio se ejecutan una sola vez al entrar por scroll y nunca se reinician al cambiar entre las 4 pestañas, conservando intacto el grid `65% / 35%`, el simulador 2.5D, la lluvia invernal y el cajón modal (`RF-7`). |
| **Conservar intactos los nombres de claves existentes en `SECTION_CASCADE_DELAYS_MS` (`subtitle`, `cta`, `cards`) añadiendo los alias semánticos (`body`, `action`, `media`)** | Renombrar destructivamente las claves existentes | Evita roturas innecesarias en consumidores y tests de `SolutionDetailPage` y `HomePage` mientras expone exactamente los nombres exactos de roles definidos en Spec 015 (`RF-6`). |

---

## 5. Estrategia de actualización limpia de suites de tests existentes (Vitest + Testing Library + Playwright)

Se aplica **TDD estricto (tests primero en rojo → código → verde)** por cada tarea. A continuación el mapa exacto de las suites heredadas de Spec 011, Spec 012 y Spec 013 cuyos contratos literales cambian intencionalmente por Spec 015 (según la sección *Evolución explícita y contratos heredados reemplazados* de `spec.md`), garantizando **0 regresiones**:

| Suite de tests | Qué contratos heredados se actualizan a Spec 015 | Qué pruebas nuevas se añaden |
|---|---|---|
| `src/lib/__tests__/reveal-logic.test.ts` | Constantes `850 ms`, `H1 (70/14/38)` vs `H2 (65/12/28)`, `1200 ms / 140 ms / 46 px / 0.965 / blur 0`, `HERO_CASCADE_DELAYS_MS` (`400/620/1200/1340/1430/1500`) y `SECTION_CASCADE_DELAYS_MS` (`0/140/0/300/420/480/0`). | `resolveViewportRootMarginPx` / `resolveViewportRootMargin` (`-135 / -64 / -48`), `isNearDocumentBottom` (`160 px`), `computeWordRevealMaxDelayMs` (`base + 950`), `HERO_MORPH_HANDOFF_DELAYS_MS`, `EDITORIAL_ROUTE_DELAYS_MS`, y casos de `resolveInitialRevealMode` con margen negativo y salvaguarda de fondo. |
| `src/components/__tests__/RevealText.test.tsx` | Stagger `H1 (70 ms)` / `H2 (65 ms)`, tope `base + 950 ms`, `REVEAL_BLOCK_STAGGER_MS = 140`, auditoría CSS de `reveal.css` (`850ms`, `1200ms`, `blur(14px)`, `blur(12px)`, `blur(8px)`, `38px`, `28px`, `14px`, `12px`, `24px`, `46px`, `scale(0.965)`, `scale(0.95)`, `scale(0.9)`, sin `blur(4px)` en tarjetas ni blur en `pill`). | `data-reveal-level="h1"\|"h2"`, `variant="pill"` vs `variant="eyebrow"`, `rootMargin` adaptable (`-135 / -64 / -48 px`), salvaguarda `scroll` al llegar a `160 px` del fondo, y cambio **en vivo** de `matchMedia("(prefers-reduced-motion: reduce)")` revelando elementos aún en `"hidden"` (`CL-2`). |
| `src/components/__tests__/HeroSection.test.tsx` | Auditoría `hero-section.css` (`swHeroBackdropSettle`: `1350ms`, `scale(0.94)`, `opacity: 0.12`, **sin `blur`**) y cascada `H1 (620ms) → subtítulo (1200ms) → botón Cotizar (1340ms) → .slide-controls (1430ms)`. | Verificar hover `220ms cubic-bezier(0.44, 0, 0.56, 1)` en `.btn-primary` y escalonamiento exacto `+90 ms` entre botón y controles. |
| `src/__tests__/hero-morph-transition.test.tsx` | Auditoría `hero-section.css` (`1350ms`, `scale(0.94)`, sin blur) y delays de `SolutionHero`: llegada Hero Morph usa **`100 / 580 / 720 / 810 ms`** tras `readyForCascade`, mientras llegada estándar usa **`620 / 1200 / 1340 / 1430 ms`**. | Verificar escalonamiento `+90 ms` de `.slide-controls` tras botón `Cotizar` tanto en Morph como en llegada directa, y cero regresión en `data-morph-arrival` / `data-ken-burns-hold`. |
| `src/components/__tests__/TecnologiasHero.test.tsx` y `src/components/__tests__/TecnologiasLab.test.tsx` | Verificar `swTechHeroSettle` (`1350ms`, `opacity: 0.85`, `scale(0.95)`, sin `blur`) y cascada Hero `620 / 1200 / 1340 ms`. | Verificar revelaciones `H2` (`0 ms`), bajada (`300 ms`, `text`) y bloques `tablist`/`sim-col`/`product-col` (`480 / 620 / 760 ms`, `card`) en `TecnologiasLab` sin reiniciarse al cambiar pestañas ni romper lluvia/drawer/canvas. |
| `src/components/__tests__/Footer.test.tsx` | Actualizar `.sw-footer-cta-pill` a `data-reveal-variant="pill"` y retardos exactos `0 / 140 / 300 / 420 / 480 ms`. | Verificar hover `220ms cubic-bezier(0.44, 0, 0.56, 1)` en `.sw-footer-cta-primary`. |
| `src/components/__tests__/HomePillarsSection.test.tsx`, `SeismicResilienceSection.test.tsx`, `HomePostventaSection.test.tsx`, `SolutionDetailPage.test.tsx` | Actualizar retardos literales heredados a `SECTION_CASCADE_DELAYS_MS` (`0 / 140 / 0 / 300 / 420 / 480 / 0 ms`) y `stagger = 140 ms` (`480 / 620 / 760 / 900 ms` en Pilares; `0 / 140 / 280 ms` en specs de Resiliencia; `0 / 420 / 480 ms` en `.statement-band`; `0 / 480 ms` en Postventa). | Confirmar que `SolutionDetailPage.test.tsx` pasa sin cambios estructurales y sin wrappers anidados. |
| `src/components/__tests__/EditorialRoutesAndHover.test.tsx` (nuevo) + `Navbar.test.tsx` | Verificar `.sw-navbar .nav-links a` (`200ms cubic-bezier(0.44, 0, 0.56, 1)`). | Verificar cascadas exactas de `/soluciones` (`150 / 550 / 750+140*i`), `/financiamiento` y `/nosotros` (`150 / 730 / 920+140*i`), hover `220 ms` en todos los CTA enumerados en RF-8, y ausencia de retardos editoriales en `/cotizador`, `/ingresar` y `/administrador`. |

### Validación de cierre en navegador real (Fase 6 con `reviewer`)
- Comprobación en Playwright sobre `1440×900` (margen `-135 px`), `1280×700` (margen `-64 px`) y `360×640` (margen `-48 px`):
  - Llegada a `/`, `/soluciones`, `/soluciones/on-grid`, `/tecnologias`, `/financiamiento`, `/nosotros`, `/cotizador`, `/ingresar`.
  - Hero Morph desde `#soluciones` → `/soluciones/on-grid` sin doble animación ni doble espera.
  - Scroll completo hasta el final absoluto en cada ruta comprobando **0 elementos ocultos en `opacity: 0`** (incluyendo Footer y últimas tarjetas).
  - Prueba con `prefers-reduced-motion: reduce` (inicial y en vivo), `0 px` desborde horizontal, `0` flash blanco y `0` errores de consola o hidratación.
