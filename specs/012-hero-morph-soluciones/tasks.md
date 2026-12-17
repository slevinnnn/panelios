# Tareas — Spec 012: Unificación fotográfica y transición Hero Morph en soluciones de Inicio

Ordenadas por dependencia. Cada tarea sigue TDD estricto (tests en rojo → implementación mínima limpia → tests en verde → parar).

- [x] **T1. Unificar fotografías de `#soluciones` con `Foto 1` del Hero y crear lógica pura `hero-morph-logic.ts`.** RF-1, RF-2, RF-3, RF-5, RF-9, RF-10, RF-12, RNF-1, RNF-4, CL-1, CL-2, CL-3, CL-4
  - **Alcance:**
    - Crear `src/__tests__/hero-morph-logic.test.ts` (tests en rojo primero) cubriendo: paridad 1:1 de `HOME_SOLUTIONS.items[*].previewImageSrc` con `SOLUTIONS_CATALOG[id].hero.slides[0].src`, `resolveMorphOriginRect` (miniatura visible `opacity > 0.1`, oculta en móvil, invisible `opacity <= 0.1` en táctil `>= 900 px`, `previewFailed`, rectángulo inválido), `computeHeroMorphClipPath`, `isHeroMorphDestination`, `canStartHeroMorph` (bloqueo re-entrada y `prefers-reduced-motion`) y `shouldBeginHeroMorphHandoff`.
    - Actualizar `src/lib/home-data.ts` para derivar `previewImageSrc` desde `SOLUTIONS_CATALOG[id].hero.slides[0].src` (actualizando también el tipo de `HomeSolutionRow` y cualquier test previo que asuma la ruta antigua `/assets/home-solutions/*`).
    - Alinear `object-position: center 48%` en `.home-solution-preview-img` dentro de `src/app/home.css`.
    - Implementar `src/lib/hero-morph-logic.ts`.
  - **Hecho cuando:** `npx vitest run src/__tests__/hero-morph-logic.test.ts` y `npm test` pasan en verde sin errores de `npm run typecheck`.

- [x] **T2. Implementar motor Hero Morph y overlay compartido GPU-composited en `PageTransitionProvider`.** RF-3, RF-5, RF-6, RF-7, RF-9, RF-10, RF-11, RF-12, RNF-1, RNF-2, RNF-3, RNF-4, CL-3, CL-4, CL-5, CL-7
  - **Alcance:**
    - Escribir tests en `src/__tests__/hero-morph-transition.test.tsx` (bloque proveedor/overlay) cubriendo: inicio de `startHeroMorph` con overlay fijo `aria-hidden="true"` y `router.push` en paralelo, bloqueo determinista de re-entrada durante expansión, espera cuando la ruta tarda `> 600 ms`, relevo limpio tras completar expansión + ruta, cancelación en `popstate`, aborto de resguardo a los `6000 ms`, y omisión bajo `prefers-reduced-motion: reduce`.
    - Extender `src/components/PageTransitionProvider.tsx` con `startHeroMorph`, `activeMorphSolutionId`, `heroMorphArrival` (`destinationPathname`, `readyForCascade`), renderizado del overlay fijo (`z-index: 200`) con `clip-path: inset(...)` + *scrim* arquitectónico + fallback `#0b1526` si falla imagen, y coordinación con `handleDocumentClick` (`data-hero-morph-trigger="true"`).
    - Añadir estilos GPU-composited en `src/components/page-transition.css` (`cubic-bezier(0.16, 1, 0.3, 1)`, `600 ms` expansión, `90 ms` fundido de relevo, `object-position: center 48%`).
  - **Hecho cuando:** los tests de `PageTransitionProvider` en `src/__tests__/hero-morph-transition.test.tsx` y `npm test` pasan en verde sin errores de `npm run typecheck`.

- [x] **T3. Integrar captura de origen y despeje en paralelo en `#soluciones` de Inicio (`page.tsx` y `home.css`).** RF-2, RF-3, RF-4, RF-11, RF-12, RNF-1, RNF-2, RNF-4, CL-1, CL-2, CL-3, CL-4, CL-5
  - **Alcance:**
    - Añadir tests en `src/__tests__/hero-morph-transition.test.tsx` (bloque `HomePage` `#soluciones`) verificando: captura de `.home-solution-preview` cuando está visible (`opacity > 0.1`), fallback a `.home-solution-row` en móvil (`display: none` / `width: 0`) o táctil `>= 900 px` (`opacity: 0`), activación del atributo `data-morph-active="true"` para despeje en paralelo (`200 ms`), respeto a exclusiones nativas (`Ctrl`/`Cmd`/`Shift`/`Alt`/botón medio), degradación limpia bajo `prefers-reduced-motion`, y restauración completa de visibilidad tras cancelar/volver.
    - Actualizar `src/app/page.tsx` para conectar cada `<Link className="home-solution-row">` con `data-hero-morph-trigger="true"`, medición en vivo (`getBoundingClientRect` + `getComputedStyle` de miniatura y fila) y llamada a `startHeroMorph` (con respaldo a `navigateTo` si devuelve `false`).
    - Añadir reglas de despeje suave (`200 ms`, `cubic-bezier(0.16, 1, 0.3, 1)`) en `src/app/home.css` bajo `.home-solutions-section[data-morph-active="true"]` y desactivación bajo `@media (prefers-reduced-motion: reduce)`.
  - **Hecho cuando:** los tests de `#soluciones` en `src/__tests__/hero-morph-transition.test.tsx` y `npm test` pasan en verde sin errores de `npm run typecheck`.

- [x] **T4. Integrar relevo sin doble efecto y sincronización de cascada en `SolutionHero` (`SolutionHero.tsx` y `hero-section.css`).** RF-6, RF-7, RF-8, RNF-1, RNF-3, RNF-4, CL-6
  - **Alcance:**
    - Añadir tests en `src/__tests__/hero-morph-transition.test.tsx` (bloque `SolutionHero`) verificando: llegada vía Hero Morph aplica `data-morph-arrival="true"`, sostiene `data-ken-burns-hold="true"` (escala neutra `1,0`) en el relevo y retiene la cascada (`data-morph-cascade-ready="false"`) mientras el overlay vuela incluso si la ruta resolvió en `< 150 ms`; al pasar `readyForCascade` a `true`, dispara la cascada `H1 → subtítulo → CTA` y libera Ken Burns suavemente; llegada directa/Navbar/historial NO aplica `data-morph-arrival="true"` y preserva la entrada estándar de Spec 011.
    - Actualizar `src/components/SolutionHero.tsx` para consumir `heroMorphArrival` de `usePageTransition()`, activar `data-morph-arrival`, `data-ken-burns-hold` y `data-morph-cascade-ready`, y reiniciar limpiamente la cascada editorial (`RevealText`/`ScrollReveal`) al completarse el relevo.
    - Actualizar `src/components/hero-section.css` para suprimir `swHeroBackdropSettle` en `data-morph-arrival="true"`, sostener `transform: scale(1); transition: none;` en `data-ken-burns-hold="true"` y ocultar `.hero-body` mientras `data-morph-cascade-ready="false"`.
  - **Hecho cuando:** toda la suite `npm test`, `npm run typecheck` y `npm run build` aprueban en verde sin errores ni regresiones.
