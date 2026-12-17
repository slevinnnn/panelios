# Plan Técnico — Spec 011: Corrección del ritmo de transiciones y cascada visual estilo Openbrief

Basado en `specs/011-ritmo-transiciones-openbrief/spec.md` (`Estado: aprobada`) y alineado con el stack del proyecto: Next.js 15 (App Router), React 19, TypeScript, Plain CSS, `motion/react`, Vitest + Testing Library y paleta **Platino & Aqua Splash**.

---

## 1. Archivos y responsabilidades

### Archivos a modificar
| Archivo | Responsabilidad / cambio concreto | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/reveal-logic.ts` | Actualizar constantes de cadencia Openbrief (`REVEAL_EASING = "cubic-bezier(0.16, 1, 0.3, 1)"`, `REVEAL_WORD_DURATION_MS = 750`, `REVEAL_WORD_STAGGER_MS = 60`, `REVEAL_WORD_BLUR_PX = 11`, `REVEAL_WORD_OFFSET_Y_PX = 17`, `REVEAL_WORD_MAX_DELAY_MS = 1400`, `REVEAL_BLOCK_DURATION_MS = 900`, `REVEAL_BLOCK_STAGGER_MS = 130`, `REVEAL_BLOCK_OFFSET_Y_PX = 36`, `REVEAL_BLOCK_SCALE_INITIAL = 0.97`, `REVEAL_OBSERVER_THRESHOLD = 0.06`), exportar tablas de retardos `HERO_CASCADE_DELAYS_MS` y `SECTION_CASCADE_DELAYS_MS`, y añadir función pura `resolveInitialRevealMode(...)`. | RF-1, RF-2, RF-3, RF-4, RF-10, RF-11, RNF-4, CL-2, CL-3, CL-5 |
| `src/components/reveal.css` | Reescribir duraciones, recorridos y curvas a `cubic-bezier(0.16, 1, 0.3, 1)` sin rebote: palabras (`750 ms`, `blur(11px) -> 0`, `translate3d(0, 17px, 0) -> 0`), variantes de `ScrollReveal` (`eyebrow` `550 ms / 14 px`, `text` `750 ms / 16 px`, `cta` `700 ms / 14 px`, `card` `900 ms / 36 px / scale(0.97 -> 1)`), keyframes inmediatos con `animation-fill-mode: both` para cascada sobre el pliegue sin ocultar SSR, sin bloquear `pointer-events`, y regla local `@media (prefers-reduced-motion: reduce)`. | RF-1, RF-2, RF-3, RF-4, RF-10, RF-11, RNF-1, RNF-3, RNF-4, CL-8 |
| `src/components/RevealText.tsx` | Consumir las nuevas constantes (`REVEAL_WORD_STAGGER_MS = 60`, `REVEAL_WORD_MAX_DELAY_MS = 1400`, `REVEAL_OBSERVER_THRESHOLD = 0.06`) y `resolveInitialRevealMode(...)` para resolver inmediatamente elementos sobrepasados (`CL-2`, `CL-3`), manteniendo `aria-label` íntegro y preservando `.oasis-accent`, `.accent`, `.sw-resilience-accent` y `.tabular-num`. | RF-1, RF-2, RF-10, RF-11, RNF-3, CL-2, CL-3, CL-5 |
| `src/components/ScrollReveal.tsx` | Añadir soporte de variantes `variant?: "card" \| "text" \| "cta" \| "eyebrow"` (default `"card"`), `scrollDelayMs?: number` (retardo alternativo cuando un bloque `immediate` cae debajo del pliegue en móvil `360 px`), y usar `resolveInitialRevealMode(...)` para activar `.sw-scroll-reveal--immediate-active` (cascada sobre el pliegue con retardo real) o `IntersectionObserver` con `threshold: 0.06` (`<= 0.08`) bajo el pliegue. | RF-1, RF-3, RF-4, RF-10, RF-11, RNF-3, CL-2, CL-3, CL-8 |
| `src/lib/page-transition-logic.ts` | Conservar `ROUTE_EXIT_MS = 160`, `LOADING_LOGO_DELAY_MS = 180`, `NAVIGATION_SAFETY_TIMEOUT_MS = 6000` y `shouldInterceptLinkClick` (incluyendo navegaciones a otra ruta con `#hash`); añadir `ROUTE_ENTER_PUBLIC_MS = 140`, `ROUTE_ENTER_DEDICATED_MS = 220`, `isPublicShowcaseRoute(pathname)` y `resolveRouteEnterDurationMs(pathname)`. | RF-6, RF-7, RF-8, RF-9, CL-1, CL-2, CL-4, CL-7 |
| `src/components/PageTransitionProvider.tsx` | Propagar `data-route-kind={isPublicShowcaseRoute(pathname) ? "public" : "dedicated"}` en `.sw-page-stage`, usar `resolveRouteEnterDurationMs(pathname)` para la fase `entering` en paralelo con `RF-1`, y preservar la lógica de logo Helios `> 180 ms`, cero duplicación con `loading.tsx`, `popstate` y resguardo `6000 ms`. | RF-6, RF-7, RF-8, RF-9, RF-11, CL-1, CL-2, CL-4, CL-7 |
| `src/components/page-transition.css` | Eliminar el `translate3d(0, 14px, 0)` de `swRouteEnter`: definir `swRouteEnterPublic` (`140 ms`, solo `opacity: 0 -> 1`, sin `transform`, en paralelo con `RF-1`) y `swRouteEnterDedicated` (`220 ms`, solo `opacity: 0 -> 1`), manteniendo `swRouteExit` (`160 ms`, `translate3d(0, 8px, 0)`) y `transform: none` en `idle`. | RF-6, RF-7, RNF-1, RNF-4 |
| `src/components/hero-section.css` | Añadir animación de asentamiento único `@keyframes swHeroBackdropSettle` (`scale(0.97) -> scale(1)` en `750 ms` con `cubic-bezier(0.16, 1, 0.3, 1) both`, `opacity: 1` constante) sobre `.hero .hero-slides` sin tocar `.slide.active img` (Ken Burns intacto), desactivada bajo `@media (prefers-reduced-motion: reduce)` y `[data-reduced-motion="true"]`. | RF-1, RF-10, RF-11, RNF-1, RNF-4, CL-6 |
| `src/components/HeroSection.tsx` y `src/components/SolutionHero.tsx` | Orquestar cascada `RF-1`: fondo `.hero-slides` (`0 ms`, `750 ms` scale `0.97 -> 1`), `RevealText H1` (`immediate baseDelayMs={60}`), `ScrollReveal` subtítulo (`variant="text" immediate delayMs={220}`), y `ScrollReveal` en `.hero-right-corner` (`variant="cta" immediate delayMs={360}`). | RF-1, RF-2, RF-10, CL-6, CL-8 |
| `src/app/page.tsx`, `src/components/HomePillarsSection.tsx`, `src/components/SeismicResilienceSection.tsx`, `src/components/HomePostventaSection.tsx`, `src/components/Footer.tsx` | Alinear todas las secciones de Inicio y el pie de página panorámico al orden estricto `SECTION_CASCADE_DELAYS_MS`: etiqueta (`variant="eyebrow" delayMs={0}`) → `H2` (`0` o `110 ms`) → bajada (`variant="text" delayMs={210}`) → CTA de cabecera (`variant="cta" delayMs={290}`) → tarjetas/métricas/filas/mapa/maqueta/panel glass (`variant="card" delayMs={380}` o `0` en bloques independientes, `staggerIndex` × `130 ms`). | RF-2, RF-3, RF-4, RF-5, RNF-2, CL-2, CL-3, CL-5, CL-6 |
| `src/components/SolutionDetailPage.tsx` y sus secciones (`SolutionEnergyFlowCards.tsx`, `SolutionInstallSteps.tsx`, `SolutionIncludesBento.tsx`, `SolutionSeismicShowcase.tsx`, `SolutionFaqAccordion.tsx`, `SolutionCrossCarousel.tsx`) | Eliminar los 7 `<ScrollReveal>` envolventes de sección en `SolutionDetailPage.tsx` (`RF-5`) y aplicar cascada interna descendente (`eyebrow` → `H2` → `variant="text"` → `variant="card"` con `staggerIndex`) en cada sección de detalle. | RF-2, RF-3, RF-4, RF-5, CL-2, CL-3, CL-6 |
| `src/app/soluciones/page.tsx`, `src/app/financiamiento/page.tsx`, `src/app/nosotros/page.tsx` | Orquestar cascada sobre el pliegue (`RF-1`): `H1` (`immediate baseDelayMs={0}`) → subtítulo (`variant="text" immediate delayMs={220}`) → ficha de paneles (`variant="card" immediate delayMs={360}`) → tarjetas (`variant="card" immediate delayMs={460} scrollDelayMs={0} staggerIndex={index}`) para que en escritorio entren en cascada y en móvil (`360 px`) las tarjetas bajo el pliegue entren por scroll sin doble retardo. | RF-1, RF-2, RF-3, RF-4, RF-10, CL-2, CL-3, CL-5, CL-8 |

### Tests a actualizar / ampliar
| Archivo | Qué verifica | RF / CL cubiertos |
|---|---|---|
| `src/lib/__tests__/reveal-logic.test.ts` | Nuevas cotas (`750 ms`, `60 ms`, `11 px`, `17 px`, `1400 ms`, `900 ms`, `130 ms`, `36 px`, `0.97`, `0.06`), fórmula determinista `min(base + idx * stagger, 1400)`, y todos los caminos de `resolveInitialRevealMode` (reduced-motion, sin observer, sobre el pliegue, bajo el pliegue en `360 px`, recarga desplazada / `#hash`). | RF-1, RF-2, RF-3, RF-4, RF-11, CL-2, CL-3, CL-5 |
| `src/components/__tests__/RevealText.test.tsx` | `RevealText` y `ScrollReveal`: variantes (`eyebrow`, `text`, `cta`, `card`), cascada inmediata con `delayMs`, cambio automático a scroll con `scrollDelayMs` cuando `rectTop >= viewportHeight`, `threshold <= 0.08`, preservación de `.oasis-accent`, `.accent`, `.sw-resilience-accent` (sin gradiente nuevo), lectura continua `aria-label`, `prefers-reduced-motion`, y cero bloqueo de foco/clics durante entrada. | RF-1 a RF-5, RF-10, RF-11, RNF-3, CL-2, CL-3, CL-5, CL-8 |
| `src/lib/__tests__/page-transition-logic.test.ts` | `isPublicShowcaseRoute` (7 rutas públicas vs dedicadas), `resolveRouteEnterDurationMs` (`140 ms <= 160 ms` vs `220 ms`), preservación de salida `160 ms`, logo `180 ms`, safety `6000 ms`, y `shouldInterceptLinkClick` con rutas distintas con `#hash` (`/nosotros` → `/#postventa`). | RF-6, RF-7, RF-8, RF-9, CL-2, CL-7 |
| `src/components/__tests__/PageTransitionProvider.test.tsx` | `data-route-kind="public"` vs `"dedicated"`, fase `entering` en `140 ms` / `220 ms`, logo Helios únicamente `> 180 ms` sin duplicar `loading.tsx`, navegación rápida consecutiva (`CL-1`), `popstate` (`CL-4`), redirecciones (`CL-7`) y `prefers-reduced-motion` (`RF-11`). | RF-6 a RF-9, RF-11, CL-1, CL-4, CL-7 |
| `src/components/__tests__/HeroSection.test.tsx` y `src/components/__tests__/SolutionDetailPage.test.tsx` (existentes o complemento focalizado) | Verificar ausencia de `<ScrollReveal>` envolventes anidados en `SolutionDetailPage` (`RF-5`), orden de `delayMs` creciente en Hero/secciones (`RF-1`, `RF-3`), y presencia de `.hero-slides` sin `opacity: 0` con soporte de `prefers-reduced-motion` (`RF-1`, `RF-10`, `CL-6`). | RF-1, RF-3, RF-5, RF-10, CL-6 |

---

## 2. Funciones puras

1. **`src/lib/reveal-logic.ts`**:
   - `computeStaggerDelayMs(index, stepMs, baseDelayMs = 0, maxDelayMs?)`: conserva la fórmula determinista `Math.min(safeBase + safeIndex * safeStep, maxDelayMs)` donde `maxDelayMs = REVEAL_WORD_MAX_DELAY_MS = 1400` incluye `baseDelayMs` (`RF-2`, `CL-5`).
   - `resolveInitialRevealMode(input: InitialRevealModeInput): InitialRevealMode` (`"visible-static" | "animate-immediate" | "observe-hidden"`):
     - Pura y determinista: recibe medidas geométricas (`rectTop`, `rectBottom`, `viewportHeight`, `scrollY`) y capacidades (`immediate`, `prefersReducedMotion`, `supportsObserver`) sin leer `window` directamente.
2. **`src/lib/page-transition-logic.ts`**:
   - `isPublicShowcaseRoute(pathname: string): boolean`: compara `normalizePathname(pathname)` contra el conjunto cerrado de las 7 rutas públicas.
   - `resolveRouteEnterDurationMs(pathname: string): number`: retorna `ROUTE_ENTER_PUBLIC_MS` (`140`) o `ROUTE_ENTER_DEDICATED_MS` (`220`).

*(Nota: ninguna función de esta spec depende de la fecha/reloj del sistema; las duraciones y retardos son constantes puras en milisegundos).*

---

## 3. Algoritmos en pseudocódigo

### A. Resolución inicial de `ScrollReveal` / `RevealText` (RF-1, RF-3, RF-10, RF-11, CL-2, CL-3)
```text
función resolveInitialRevealMode({ immediate, rectTop, rectBottom, viewportHeight, scrollY, prefersReducedMotion, supportsObserver }):
  si prefersReducedMotion o !supportsObserver o viewportHeight <= 0:
    retornar "visible-static"

  // Elemento ya sobrepasado por encima del viewport (recarga desplazada o llegada a #hash)
  si rectBottom <= 0:
    retornar "visible-static"

  estaEnViewport = rectTop < viewportHeight

  si immediate:
    // Sobre el pliegue real -> ejecuta cascada inmediata (animation-fill-mode: both)
    // Si en móvil 360px cayó bajo el pliegue -> pasa automáticamente a scroll
    retornar estaEnViewport ? "animate-immediate" : "observe-hidden"

  // Elemento de scroll ya visible por recarga desplazada o #hash
  si estaEnViewport y scrollY > 0:
    retornar "visible-static"

  si estaEnViewport y scrollY == 0:
    retornar "animate-immediate"

  retornar "observe-hidden"
```

### B. Entrada de ruta coordinada en paralelo con cascada `RF-1` (RF-6, RF-7, RF-8)
```text
al detectar didRouteResolve(pathname, startPathname) en phase == "waiting":
  cancelar timers previos; showLoader = false
  si prefersReducedMotion:
    resetToIdle(); retornar

  routeKind = isPublicShowcaseRoute(pathname) ? "public" : "dedicated"
  enterMs = resolveRouteEnterDurationMs(pathname)   // 140ms público | 220ms dedicado
  phase = "entering"
  // CSS en público aplica solo opacity 0 -> 1 en 140ms sin transform,
  // corriendo en paralelo con la cascada inmediata RF-1 de la ruta recién montada.
  programar timer(enterMs):
    resetToIdle()
```

---

## 4. Interfaz de componentes

- `ScrollRevealProps`:
  - Mantiene retrocompatibilidad con `as`, `className`, `delay`, `delayMs`, `staggerIndex`, `maxDelayMs`, `immediate`.
  - Añade:
    - `variant?: "card" | "text" | "cta" | "eyebrow"` (default `"card"`), reflejado en `data-reveal-variant={variant}`.
    - `scrollDelayMs?: number`: cuando `immediate={true}` pero `resolveInitialRevealMode` devuelve `"observe-hidden"` (p. ej. tarjeta bajo el pliegue en `360 px`), usa `scrollDelayMs` (default `0`) en vez del `delayMs` de cascada Hero.
- `RevealTextProps`:
  - Sin cambios rompientes; actualiza defaults a `staggerMs = 60` y `maxDelayMs = 1400`.
- `PageTransitionProvider`:
  - Añade `data-route-kind="public" | "dedicated"` en `.sw-page-stage`; mantiene `usePageTransition().navigateTo(href)`.

---

## 5. Decisiones técnicas justificadas (con alternativa descartada)

1. **Asentamiento Hero (`scale(0.97 -> 1)`) sobre `.hero-slides` en lugar de sobre `.slide img`:**
   - *Justificación:* `.slide.active img` ya usa `transition: transform 7s ease-out` con `scale(1.06)` para el efecto Ken Burns. Aplicar la entrada `scale(0.97 -> 1)` en `750 ms` sobre el contenedor `.hero-slides` (con `opacity: 1` constante) protege el LCP, no entra en conflicto con Ken Burns y se ejecuta una sola vez al entrar a la ruta (`CL-6`).
   - *Alternativa descartada:* animar `transform` directamente en `.slide img` (sobreescribiría la transición Ken Burns o causaría saltos al cambiar de diapositiva).
2. **Animación CSS con `animation-fill-mode: both` para cascada inmediata en lugar de iniciar en `opacity: 0` en SSR:**
   - *Justificación:* en SSR el HTML entrega `opacity: 1` (`RF-10`, cero flash oculto ni hydration mismatch). Al montar en cliente, `.sw-scroll-reveal--immediate-active` y `.sw-reveal-text--immediate-active` ejecutan la cascada desde el primer fotograma con retardos exactos (`0 / 60 / 220 / 360 / 460 ms`).
   - *Alternativa descartada:* inicializar estado en `"hidden"` en SSR (penalizaría LCP, SEO visual y generaría pantalla en blanco si falla o demora JS).
3. **Entrada de ruta pública solo con `opacity` en `140 ms` en paralelo con `RF-1` en lugar de `translateY` en serie:**
   - *Justificación:* elimina la sensación de "bloque completo saltando" y el doble retardo percibido entre el fin de `entering` y el inicio de la cascada (`RF-7`), y libera `transform` sobre `.sw-page-stage` protegiendo `position: fixed` (`Navbar`) y `position: sticky` (`/cotizador`).
   - *Alternativa descartada:* retrasar la cascada `RF-1` hasta que `PageTransitionProvider` vuelva a `idle` (introduciría acoplamiento fuerte por contexto y `140–300 ms` extra de espera percibida).
4. **Eliminar wrappers `<ScrollReveal>` de sección en `SolutionDetailPage.tsx` en lugar de añadir retardos negativos a hijos:**
   - *Justificación:* desacopla la entrada de cada sección en su secuencia natural `eyebrow -> H2 -> bajada -> tarjetas/bloques`, evitando que secciones altas queden ocultas en bloque en móvil `360 px` (`RF-5`, `CL-3`).
   - *Alternativa descartada:* mantener el wrapper padre con `threshold: 0` (seguiría sincronizando toda la sección en un único golpe visual).

---

## 6. Estrategia de tests (Vitest + Testing Library + Playwright)

- **TDD por tarea:** en cada tarea se escriben o actualizan primero las aserciones en rojo (`npm test`) para las funciones puras y componentes afectados, luego se implementa el código y se valida en verde (`npm test` + `npm run typecheck`).
- **Tests unitarios y de componentes (Vitest + jsdom):**
  - `src/lib/__tests__/reveal-logic.test.ts` (constantes, fórmula `1400 ms`, `resolveInitialRevealMode`).
  - `src/components/__tests__/RevealText.test.tsx` (`RevealText` + `ScrollReveal` variantes, `threshold <= 0.08`, cascada sobre el pliegue vs scroll en `360 px`, `prefers-reduced-motion`, accesibilidad e interactividad).
  - `src/lib/__tests__/page-transition-logic.test.ts` y `src/components/__tests__/PageTransitionProvider.test.tsx` (rutas públicas vs dedicadas, `140 ms` / `220 ms`, logo Helios `> 180 ms`, `#hash`, `popstate`, redirecciones).
  - Verificación de tests existentes de `HeroSection`, `HomePostventaSection`, `Footer`, `SolutionDetailPage` y suite completa (`npm test` y `npm run build`).
- **Validación en navegador real (Fase 6 con `reviewer` / Playwright):**
  - Navegar entre `/`, `/soluciones`, `/soluciones/on-grid`, `/financiamiento`, `/nosotros` y `/cotizador` en `1440 px` y `360 px`, comprobando orden de aparición de arriba hacia abajo, llegada suave de tarjetas, asentamiento Hero sin `opacity: 0`, `prefers-reduced-motion`, cero desborde horizontal y cero errores de consola/hidratación.
