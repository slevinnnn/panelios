# Tareas — Spec 008: Rutas Dedicadas de Soluciones y Héroes Fotográficos Hiperrealistas

Basado en: `specs/008-rutas-soluciones-y-heroes/spec.md` (`Estado: aprobada`) y `specs/008-rutas-soluciones-y-heroes/plan.md`.
Total: **7 tareas atómicas (TDD estricto: tests primero en rojo → implementación → verde)**.

- [x] **T1. Copiar las 9 fotografías finales aprobadas y crear el catálogo puro `src/lib/solutions-data.ts`.** `RF-1`, `RF-2`, `RF-3`, `RF-4`, `RF-5`, `RF-7`, `RF-13`, `RF-17`, `RF-19`, `RNF-1`, `RNF-2`, `CL-6`
  - **Archivos:**
    - Crear (copia bit a bit desde el mapeo exacto de `RF-5` / `plan.md` §1.1):
      - `public/assets/solutions/on-grid-1.jpg`, `on-grid-2.jpg`, `on-grid-3.jpg`
      - `public/assets/solutions/off-grid-1.jpg`, `off-grid-2.jpg`, `off-grid-3.jpg`
      - `public/assets/solutions/hibrido-1.jpg`, `hibrido-2.jpg`, `hibrido-3.jpg`
    - Crear (TDD primero en rojo): `src/lib/__tests__/solutions-data.test.ts`
    - Crear (implementación): `src/lib/solutions-data.ts`
  - **TDD:** escribir primero `solutions-data.test.ts` validando la existencia física y tamaño `> 0` únicamente de los 9 archivos `.jpg` en `public/assets/solutions/`, los `metadata` literales (`RF-7`), los `<h1>` con palabra acentuada y subtítulos (`RF-13`), los 3 beneficios literales por solución (`RF-17`), `getOtherSolutions(key)` para las 3 claves (`RF-19`), `SOLUTION_CLOSING_CTA`, `0` caracteres `%`, `0` términos prohibidos y `0` menciones a `Solar Wave`; verificar en rojo, luego copiar las 9 fotos bit a bit e implementar `src/lib/solutions-data.ts` hasta poner todo en verde.
  - Hecho cuando: existen exactamente los 9 archivos en `public/assets/solutions/` con coincidencia byte a byte respecto al mapeo aprobado, y `npx vitest run src/lib/__tests__/solutions-data.test.ts` pasa en verde.

- [x] **T2. Evolucionar `navbar-logic.ts` y `Navbar.tsx` con `isHeroRoute`, subenlaces `/soluciones/*` y `aria-current="page"`.** `RF-10`, `RF-11`, `RF-16`, `RF-20`, `RNF-3`, `CL-2`, `CL-3`
  - **Archivos:**
    - Modificar (TDD primero en rojo): `src/lib/__tests__/navbar-logic.test.ts` y `src/components/__tests__/Navbar.test.tsx`
    - Modificar (implementación): `src/lib/navbar-logic.ts` y `src/components/Navbar.tsx`
  - **TDD:** actualizar primero `navbar-logic.test.ts` y `Navbar.test.tsx` cubriendo `isHeroRoute(pathname)` (`"/"`, `"/soluciones/on-grid"`, `"/soluciones/off-grid"`, `"/soluciones/hibrido"`), `SOLUTIONS_SUBMENU_ITEMS` enlazando a `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`, `resolveNavbarSurface` con `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)` en las 3 subrutas, arranque `hero-overlay` (`heroHeight: isHeroRoute(pathname) ? 800 : 0`) y `aria-current="page"` simultáneo en `Soluciones` padre y el subenlace exacto del dropdown y `.mobile-sublinks`; verificar en rojo e implementar los cambios en `navbar-logic.ts` y `Navbar.tsx`.
  - Hecho cuando: `npx vitest run src/lib/__tests__/navbar-logic.test.ts src/components/__tests__/Navbar.test.tsx` pasa en verde sin regresiones.

- [x] **T3. Implementar `SolutionHero.tsx` con carrusel rotativo de 3 fotos + Ken Burns reutilizando `hero-section.css` y `hero-data.ts`.** `RF-13`, `RF-14`, `RF-15`, `RNF-1`, `RNF-2`, `RNF-3`, `RNF-5`, `CL-1`, `CL-3`, `CL-4`, `CL-5`
  - **Archivos:**
    - Crear (TDD primero en rojo): `src/components/__tests__/SolutionHero.test.tsx`
    - Crear (implementación): `src/components/SolutionHero.tsx`
    - *(No agregar ninguna regla `background-clip: text` nueva en `src/components/hero-section.css` ni reglas universales `prefers-reduced-motion` en `src/app/globals.css`.)*
  - **TDD:** escribir primero `SolutionHero.test.tsx` validando las 3 diapositivas (`.slide`, `loading="eager"` en índice 0 y `"lazy"` en 1–2, `alt` descriptivos), `.hero-scrim`, `<h1>` con `.oasis-accent`, subtítulo, CTA `.btn-primary` `Cotizar` → `/cotizador` (sin `#quoteModal`), `.slide-controls` con 3 `.slide-bar`/`.slide-bar-fill` y `.pause-btn` (`❚❚`/`▶`, `aria-pressed`, `aria-label` dinámico), avance `rAF` (`5200 ms`, `dt <= 100 ms`), selección manual, pausa en `document.hidden` respetando pausa manual, arranque pausado sin Ken Burns en `prefers-reduced-motion: reduce`, fallback individual `onError` sobre `#0b1526` y reseteo al cambiar de solución; verificar en rojo e implementar `SolutionHero.tsx`.
  - Hecho cuando: `npx vitest run src/components/__tests__/SolutionHero.test.tsx` pasa en verde y `src/components/hero-section.css` conserva intacta la única regla `.hero .oasis-accent`.

- [x] **T4. Construir `SolutionDetailPage` y las 3 rutas Server Component prerenderizables (`/soluciones/on-grid`, `/off-grid`, `/hibrido`).** `RF-6`, `RF-7`, `RF-13`, `RF-14`, `RF-15`, `RF-16`, `RF-17`, `RF-18`, `RF-19`, `RNF-1`, `RNF-2`, `RNF-3`, `RNF-4`, `RNF-5`, `CL-1`, `CL-2`, `CL-3`, `CL-4`, `CL-5`, `CL-7`
  - **Archivos:**
    - Crear (TDD primero en rojo): `src/components/__tests__/SolutionDetailPage.test.tsx`
    - Crear (implementación): `src/components/SolutionDetailPage.tsx`, `src/components/solution-detail-page.css`, `src/app/soluciones/on-grid/page.tsx`, `src/app/soluciones/off-grid/page.tsx`, `src/app/soluciones/hibrido/page.tsx`
  - **TDD:** escribir primero `SolutionDetailPage.test.tsx` verificando las 3 páginas Server Component (sin `"use client"`, `metadata` literal de `RF-7`), `<header>`/`<main>`/`<h1>` únicos, `<SolutionHero />`, sección clara de beneficios literales con `0` `%` y `0` términos prohibidos, sección protagonista con título + `<SolutionCanvasStage />` 100 % limpio (`0` textos ni botones dentro de `figure.sw-solution-frame`), bloque cruzado `#f8fafc` (`1px solid #b6c2cc`, `"Ver solución →"`) hacia las otras 2 rutas, cierre `.cta-closing-banner` (`"Calcula tu sistema ideal en minutos"` + `.btn-electric` `"Simular en el Cotizador"` → `/cotizador`), `<Footer />` y auditoría CSS de `solution-detail-page.css` (`0` colores retirados, `0` `background-clip: text`, `0` `text-transform: uppercase`); verificar en rojo e implementar los 5 archivos.
  - Hecho cuando: `npx vitest run src/components/__tests__/SolutionDetailPage.test.tsx` pasa en verde.

- [x] **T5. Convertir `/soluciones` en página índice limpia con tarjetas `<Link>` y retirar `.flow-diagram-section`.** `RF-8`, `RF-9`, `RF-20`, `RNF-1`, `RNF-3`
  - **Archivos:**
    - Modificar (TDD primero en rojo): `src/app/__tests__/SubpagesPalette.test.tsx` y `src/app/__tests__/subpage-layout-css.test.ts`
    - Modificar (implementación): `src/app/soluciones/page.tsx` y `src/app/soluciones/soluciones.css`
  - **TDD:** actualizar primero `SubpagesPalette.test.tsx` y `subpage-layout-css.test.ts` para verificar que `/soluciones` mantiene el carrusel de 2 paneles (`Renesola 585W` y `Jinko All Black 445W`, flechas y rotación `15 s`), retira `.flow-diagram-section` y `figure.sw-solution-frame` del índice, y renderiza las 3 tarjetas como enlaces `<Link>` reales hacia `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido` con etiqueta `"Explorar solución"` + flecha SVG (sin `role="button"`, `aria-pressed` ni `.is-selected`); verificar en rojo y actualizar `src/app/soluciones/page.tsx` (consumiendo `SOLUTIONS_CATALOG`) y `src/app/soluciones/soluciones.css`.
  - Hecho cuando: `npx vitest run src/app/__tests__/SubpagesPalette.test.tsx src/app/__tests__/subpage-layout-css.test.ts` pasa en verde.

- [x] **T6. Actualizar los enlaces de `#soluciones` en Inicio (`home-data.ts`) hacia las 3 rutas dedicadas.** `RF-12`, `RF-20`, `RNF-2`
  - **Archivos:**
    - Modificar (TDD primero en rojo): `src/lib/__tests__/home-data.test.ts` y `src/app/__tests__/HomePage.test.tsx`
    - Modificar (implementación): `src/lib/home-data.ts`
  - **TDD:** actualizar primero las aserciones de `HOME_SOLUTIONS` en `home-data.test.ts` y `HomePage.test.tsx` esperando `On-Grid` → `/soluciones/on-grid`, `Off-Grid` → `/soluciones/off-grid`, `Híbrido` → `/soluciones/hibrido` y `Financiamiento` → `/financiamiento` (manteniendo intacta la aserción de unicidad de `background-clip: text` en `HomePage.test.tsx:1069-1085`); verificar en rojo y actualizar `src/lib/home-data.ts`.
  - Hecho cuando: `npx vitest run src/lib/__tests__/home-data.test.ts src/app/__tests__/HomePage.test.tsx` pasa en verde.

- [x] **T7. Actualizar `DESIGN.md` y ejecutar validación integral de paleta, tests, tipos y build estático.** `RF-6`, `RNF-1`, `RNF-2`, `RNF-5`
  - **Archivos:**
    - Modificar: `DESIGN.md` (documentar `.hero .oasis-accent` en Inicio + 3 Héroes de solución, `/soluciones` índice limpio, las 3 rutas dedicadas con carrusel de 3 fotos + Ken Burns, bloque cruzado `#f8fafc`, `.cta-closing-banner` y `Navbar` con `isHeroRoute`)
  - **Verificación integral:** ejecutar `npx vitest run src/lib/__tests__/palette-audit.test.ts`, `npm test`, `npm run typecheck` y `npm run build` confirmando prerender estático (`○`) de `/soluciones`, `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`, `0` colores retirados y `0` menciones a `Solar Wave`.
  - Hecho cuando: `DESIGN.md` refleja exactamente el diseño implementado y los comandos `npm test`, `npm run typecheck` y `npm run build` terminan con código de salida `0`.
