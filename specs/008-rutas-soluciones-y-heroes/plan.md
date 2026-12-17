# Plan Técnico — Spec 008: Rutas Dedicadas de Soluciones y Héroes Fotográficos Hiperrealistas

Basado en: `specs/008-rutas-soluciones-y-heroes/spec.md` (`Estado: aprobada`).
Stack del proyecto: Next.js 15 (App Router, prerender estático), React 19, TypeScript 5.7, CSS modular por componente/página con tokens **Platino & Aqua Volt** en `src/app/globals.css`, Vitest 5 + Testing Library + jsdom.

---

## 1. Archivos y responsabilidades (con trazabilidad RF / RNF / CL)

### 1.1 Activos estáticos definitivos (copia bit a bit — `RF-1..RF-5`, `CL-6`)
Solo las **9 fotografías finales aprobadas por el usuario** se copian bit a bit (sin recomprimir ni alterar) dentro de `public/assets/solutions/`:

| Archivo destino en el repositorio | Origen exacto aprobado por el usuario | Ruta que lo consume |
|---|---|---|
| `public/assets/solutions/on-grid-1.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087298_9c20e935.jpg` (foto #6) | `/soluciones/on-grid` |
| `public/assets/solutions/on-grid-2.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087302_01e1ba72.jpg` (foto #7) | `/soluciones/on-grid` |
| `public/assets/solutions/on-grid-3.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087304_07a9a2ae.jpg` (foto #8) | `/soluciones/on-grid` |
| `public/assets/solutions/off-grid-1.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087290_6eb6c9d8.jpg` (foto #3) | `/soluciones/off-grid` |
| `public/assets/solutions/off-grid-2.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087292_961cbb99.jpg` (foto #4) | `/soluciones/off-grid` |
| `public/assets/solutions/off-grid-3.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087320_212e7273.jpg` (foto #9) | `/soluciones/off-grid` |
| `public/assets/solutions/hibrido-1.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087272_9e55f470.jpg` (foto #1) | `/soluciones/hibrido` |
| `public/assets/solutions/hibrido-2.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087287_18a88137.jpg` (foto #2) | `/soluciones/hibrido` |
| `public/assets/solutions/hibrido-3.jpg` | `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087294_7c81a2c9.jpg` (foto #5) | `/soluciones/hibrido` |

### 1.2 Módulos de datos y lógica pura
- **`src/lib/solutions-data.ts` (nuevo — `RF-6`, `RF-7`, `RF-8`, `RF-13`, `RF-17`, `RF-18`, `RF-19`, `RNF-1`, `RNF-2`):**
  - Fuente única de verdad tipada e inmutable para las 3 soluciones (`on-grid`, `off-grid`, `hibrido`), reutilizando `SolutionKey` de `src/lib/solutions-canvas-logic.ts` y `HeroSlideItem` de `src/lib/hero-data.ts`.
  - Declara `SOLUTION_KEYS`, `SOLUTIONS_CATALOG` (`Record<SolutionKey, SolutionDetailSpec>`), `SOLUTION_CLOSING_CTA`, `getSolutionByKey(key)`, `getOtherSolutions(key)` y `collectSolutionCopyStrings(key?)` (para validar en tests `0` caracteres `%`, `0` términos prohibidos y `0` menciones a `Solar Wave`).
- **`src/lib/navbar-logic.ts` (modificar — `RF-10`, `RF-11`, `RF-16`, `RF-20`, `CL-2`):**
  - Exportar `HERO_ROUTES = ["/", "/soluciones/on-grid", "/soluciones/off-grid", "/soluciones/hibrido"] as const` y el helper puro `isHeroRoute(pathname: string | null | undefined): boolean` (normalizando barras finales).
  - Actualizar el tipo `SolutionsSubmenuItem["href"]` a `"/soluciones/on-grid" | "/soluciones/off-grid" | "/soluciones/hibrido"` y asignar los 3 `href` exactos en `SOLUTIONS_SUBMENU_ITEMS`.
  - Actualizar `resolveNavbarSurface` para evaluar `isHeroRoute(pathname)` en lugar de `activeKey === "inicio"`, manteniendo `const heroThreshold = Math.max(0, heroHeight - navbarBottomOffset);`.
  - Exportar helper puro `isSolutionsSubmenuItemActive(pathname: string | null | undefined, href: string): boolean` para el cálculo determinista de `aria-current="page"` en subenlaces.
- **`src/lib/home-data.ts` (modificar — `RF-12`, `RF-20`):**
  - Ampliar `HomeSolutionRow["href"]` a `"/soluciones/on-grid" | "/soluciones/off-grid" | "/soluciones/hibrido" | "/financiamiento"`.
  - Actualizar en `HOME_SOLUTIONS.items` las 3 filas (`On-Grid` → `/soluciones/on-grid`, `Off-Grid` → `/soluciones/off-grid`, `Híbrido` → `/soluciones/hibrido`), preservando intacta la 4ª fila (`Financiamiento` → `/financiamiento`).

### 1.3 Componentes de interfaz y estilos
- **`src/components/Navbar.tsx` (modificar — `RF-10`, `RF-11`, `RF-16`, `RF-20`, `RNF-3`, `CL-2`, `CL-3`):**
  - En `computeInitialSurface(pathname)`: reemplazar `heroHeight: pathname === "/" ? 800 : 0` por `heroHeight: isHeroRoute(pathname) ? 800 : 0` para evitar parpadeo inicial en las 3 rutas dedicadas de soluciones.
  - En el dropdown de escritorio (`#sw-solutions-submenu`) y en `.mobile-sublinks`: aplicar `aria-current={isSubActive ? "page" : undefined}` (y clase opcional `is-active`) cuando `isSolutionsSubmenuItemActive(pathname, subItem.href)` sea `true`, manteniendo `aria-current="page"` en el enlace padre `Soluciones`.
- **`src/components/SolutionHero.tsx` (nuevo, Client Component — `RF-13`, `RF-14`, `RF-15`, `RNF-1..RNF-5`, `CL-1`, `CL-3..CL-5`):**
  - Reutiliza `src/components/hero-section.css` (clases `.hero`, `.hero-slides`, `.slide`, `.slide.active`, `.hero-scrim`, `.hero-body`, `.hero-copy`, `.hero-title`, `.oasis-accent`, `.hero-subtitle`, `.hero-right-corner`, `.btn-primary`, `.slide-controls`, `.slide-dots`, `.slide-bar`, `.slide-bar-fill`, `.pause-btn`) **sin añadir ninguna nueva regla de `background-clip: text` en `hero-section.css`**.
  - Reutiliza las funciones puras de `src/lib/hero-data.ts` (`SLIDE_DURATION_MS`, `MAX_FRAME_DT_MS`, `advanceHeroSlideshow`, `computeSlideProgressPercent`, `goToHeroSlide`, `resolveInitialHeroPaused`, `shouldRunHeroSlideshow`) parametrizadas sobre `slides` (longitud `3`).
  - Resetea `currentIndex = 0`, `slideshowRef`, `failedSlides = {}` y sincroniza `fillRefs` cuando cambia `solutionKey` (`CL-3`).
  - Renderiza `loading={index === 0 ? "eager" : "lazy"}`, `alt={slide.alt}` descriptivo, `onError` individual por diapositiva (`data-image-fallback`), `data-navbar-hero="true"`, `data-solution-hero={solutionKey}`, `data-reduced-motion`, `<Link href="/cotizador" className="btn-primary">Cotizar</Link>` con flecha SVG, y `.slide-controls` con 3 `.slide-bar` y `.pause-btn` (`❚❚`/`▶`). Sin `#quoteModal`.
- **`src/components/SolutionDetailPage.tsx` + `src/components/solution-detail-page.css` (nuevos — `RF-13..RF-19`, `RNF-1..RNF-5`, `CL-1..CL-5`):**
  - Ensambla la estructura completa de cada ruta dedicada:
    1. `<Navbar variant="hero" />` (landmark `<header>` único).
    2. `<main>` único que contiene:
       - `<SolutionHero spec={spec} />` (`<h1>` único, full-bleed 100vh/100svh).
       - **Sección de propuesta y 3 beneficios clave** sobre `#ffffff` (`.solution-overview-section`): título `<h2>` (`Cómo funciona`), párrafo `summary` y grilla de 3 tarjetas claras con los 3 beneficios literales de `RF-17` (sin `%`, sin kickers, sin emojis).
       - **Sección protagonista de la maqueta 2.5D** sobre `#ffffff` (`.solution-stage-section`): únicamente `<h2 className="form-section-title flow-stage-title">{spec.stageTitle}</h2>` arriba y `<SolutionCanvasStage solution={spec.id} ariaLabel={...} />` a ancho completo debajo (`RF-18`, 100 % limpia sin textos ni tarjetas laterales).
       - **Bloque de exploración de las otras 2 soluciones** (`.solution-cross-section`): `<h2>` (`Explora otras soluciones`) y grilla de 2 `<Link>` sobre superficie clara `#f8fafc` con borde `1px solid #b6c2cc`, textos `#0f172a` / `#475569`, título, resumen de 1 línea y `"Ver solución →"` (`RF-19`).
       - **Cierre CTA** reutilizando `.cta-closing-banner` de `globals.css` (`#edf1f4`, sin `data-navbar-dark-section`) con `<h2>Calcula tu sistema ideal en minutos</h2>` y `<Link href="/cotizador" className="btn-electric">Simular en el Cotizador</Link>` (`RF-19`).
    3. `<Footer />` compartido (`data-navbar-dark-section="true"`).
  - `solution-detail-page.css`: solo colores Platino & Aqua Volt (`#ffffff`, `#f8fafc`, `#edf1f4`, `#0f172a`, `#475569`, `#0e7490`, `#b6c2cc`, `#64748b`), `0` colores retirados, `0` `background-clip: text`, `0` `text-transform: uppercase`, `0` bordes laterales `> 1px`, responsividad limpia hasta `360 px` y `@media (prefers-reduced-motion: reduce)` acotado únicamente a transiciones propias del módulo.

### 1.4 Rutas App Router y página índice `/soluciones`
- **`src/app/soluciones/on-grid/page.tsx` (nuevo, Server Component — `RF-6`, `RF-7`, `RF-13..RF-19`):** exporta `metadata` literal de `SOLUTIONS_CATALOG["on-grid"].metadata` y renderiza `<SolutionDetailPage solutionKey="on-grid" />`.
- **`src/app/soluciones/off-grid/page.tsx` (nuevo, Server Component — `RF-6`, `RF-7`, `RF-13..RF-19`):** exporta `metadata` literal de `SOLUTIONS_CATALOG["off-grid"].metadata` y renderiza `<SolutionDetailPage solutionKey="off-grid" />`.
- **`src/app/soluciones/hibrido/page.tsx` (nuevo, Server Component — `RF-6`, `RF-7`, `RF-13..RF-19`):** exporta `metadata` literal de `SOLUTIONS_CATALOG["hibrido"].metadata` y renderiza `<SolutionDetailPage solutionKey="hibrido" />`.
- **`src/app/soluciones/page.tsx` + `src/app/soluciones/soluciones.css` (modificar — `RF-8`, `RF-9`, `RF-20`):**
  - Mantiene intacto el bloque superior `.soluciones-hero-split` con el carrusel de 2 paneles (`Renesola 585W` y `Jinko All Black 445W`, 15 s y flechas laterales).
  - Consume `SOLUTIONS_CATALOG` desde `src/lib/solutions-data.ts` (eliminando duplicación y eliminando `"100%"` heredado).
  - Convierte las 3 tarjetas de solución en `<Link href={sol.href} className="solution-selectable-card">` (enlaces nativos reales, retirando `role="button"`, `tabIndex`, `aria-pressed`, `onKeyDown`, `selectedSolution` y `.is-selected`), con pie de tarjeta `"Explorar solución"` + flecha SVG.
  - Retira completamente `.flow-diagram-section` y la importación de `<SolutionCanvasStage />` de `/soluciones/page.tsx` (limpiando también `.solution-selectable-card.is-selected` y `.flow-diagram-section` de `soluciones.css`, ya que la maqueta vive ahora en `SolutionDetailPage`).

### 1.5 Documentación de diseño
- **`DESIGN.md` (modificar — `RNF-2`):**
  - Documentar que la excepción de `.hero .oasis-accent` (`background-clip: text` en `hero-section.css`) cubre Inicio y los 3 Héroes de solución (`/soluciones/on-grid`, `/soluciones/off-grid`, `/soluciones/hibrido`).
  - Documentar `/soluciones` como índice/catálogo (carrusel de 2 paneles + 3 tarjetas `<Link>`) y las 3 rutas dedicadas con `SolutionHero` (carrusel de 3 fotos con Ken Burns), beneficios, `<SolutionCanvasStage />` limpio, navegación cruzada `#f8fafc`, `.cta-closing-banner` y `Navbar` con `isHeroRoute(pathname)`.

---

## 2. Funciones puras y contratos tipados

Todas las funciones puras son deterministas y reciben su estado/parámetros explícitamente (sin lectura directa de reloj, `window` ni DOM):

1. **`isHeroRoute(pathname: string | null | undefined): boolean`** (`src/lib/navbar-logic.ts`):
   - Normaliza `pathname` (trim + retiro de barras finales) y devuelve `true` únicamente para `"/"`, `"/soluciones/on-grid"`, `"/soluciones/off-grid"` y `"/soluciones/hibrido"`.
2. **`isSolutionsSubmenuItemActive(pathname: string | null | undefined, href: string): boolean`** (`src/lib/navbar-logic.ts`):
   - Normaliza ambos argumentos y devuelve `true` cuando son idénticos (evita falsos positivos entre `/soluciones` índice y las subrutas).
3. **`resolveNavbarSurface(input: NavbarSurfaceInput): NavbarSurface`** (`src/lib/navbar-logic.ts`):
   - Recibe `{ pathname, scrollY, heroHeight, navbarBottomOffset = 88, isOverDarkSection }` y calcula `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)` aplicando la lógica de 2 etapas para `isHeroRoute(pathname)`.
4. **`getSolutionByKey(key: SolutionKey): SolutionDetailSpec`** (`src/lib/solutions-data.ts`):
   - Retorna el registro inmutable de la solución solicitada (`metadata`, `hero`, `summary`, `shortSummary`, `highlights`, `stageTitle`, `stageAriaLabel`, `href`).
5. **`getOtherSolutions(key: SolutionKey): readonly [SolutionDetailSpec, SolutionDetailSpec]`** (`src/lib/solutions-data.ts`):
   - Retorna exactamente las otras 2 soluciones en orden canónico (`on-grid`, `off-grid`, `hibrido`), excluyendo `key`.
6. **`collectSolutionCopyStrings(key?: SolutionKey): string[]`** (`src/lib/solutions-data.ts`):
   - Reúne todos los textos visibles y metadatos de una o de las 3 soluciones para auditar en tests `0` símbolos `%`, `0` menciones a `Solar Wave` y `0` términos de `FORBIDDEN_HOME_TERMS`.
7. **Helpers de reloj/carrusel reutilizados sin duplicación desde `src/lib/hero-data.ts`:**
   - `advanceHeroSlideshow(state, deltaMs, slideCount = 3, durationMs = 5200, maxDeltaMs = 100)` (recibe `deltaMs` explícito como parámetro puro).
   - `goToHeroSlide(index, slideCount = 3)`.
   - `computeSlideProgressPercent(slideIndex, currentIndex, elapsedMs, durationMs = 5200)`.
   - `resolveInitialHeroPaused(prefersReducedMotion)`.
   - `shouldRunHeroSlideshow({ isPaused, documentHidden })`.

---

## 3. Algoritmos en pseudocódigo

### 3.1 Resolución de superficie de Navbar (`resolveNavbarSurface`)
```text
FUNCIÓN resolveNavbarSurface({ pathname, scrollY, heroHeight, navbarBottomOffset = 88, isOverDarkSection }):
  SI isOverDarkSection ENTONCES
    RETORNAR "dark-surface"
  FIN SI

  heroThreshold ← MAX(0, heroHeight - navbarBottomOffset)

  SI isHeroRoute(pathname) Y heroHeight > 0 ENTONCES
    SI scrollY < 40 Y scrollY < heroThreshold ENTONCES
      RETORNAR "hero-overlay"
    FIN SI
    SI scrollY < heroThreshold ENTONCES
      RETORNAR "dark-surface"
    FIN SI
  FIN SI

  RETORNAR "light-surface"
FIN FUNCIÓN
```

### 3.2 Máquina de tiempo del carrusel de 3 diapositivas (`SolutionHero`)
```text
AL MONTAR O CAMBIAR solutionKey:
  slides ← spec.hero.slides  // longitud exacta = 3
  slideshowRef ← { currentIndex: 0, elapsedMs: 0 }
  currentIndex ← 0
  failedSlides ← {}
  sincronizarAnchoBarras(0, 0)

AL CAMBIAR prefers-reduced-motion (matchMedia):
  prefersReducedMotion ← mql.matches
  isPaused ← resolveInitialHeroPaused(mql.matches)

AL CAMBIAR visibilitychange:
  documentHidden ← Boolean(document.hidden)

EFECTO rAF (dependencias: isPaused, documentHidden, slides.length, solutionKey):
  SI NO shouldRunHeroSlideshow({ isPaused, documentHidden }) ENTONCES
    DETENER (no programar rAF)
  FIN SI
  lastTick ← null
  tick(now):
    dt ← lastTick == null ? 0 : now - lastTick
    lastTick ← now
    prev ← slideshowRef
    next ← advanceHeroSlideshow(prev, dt, slides.length, 5200, 100)
    slideshowRef ← next
    SI next.currentIndex != prev.currentIndex ENTONCES
      currentIndex ← next.currentIndex
      sincronizarAnchoBarras(next.currentIndex, next.elapsedMs)
    SINO
      fillRefs[next.currentIndex].width ← computeSlideProgressPercent(next.currentIndex, next.currentIndex, next.elapsedMs, 5200) + "%"
    FIN SI
    programar rAF(tick)
  LIMPIEZA: cancelAnimationFrame(rafId)

AL HACER CLIC EN .slide-bar[i]:
  next ← goToHeroSlide(i, slides.length)
  slideshowRef ← next
  currentIndex ← next.currentIndex
  sincronizarAnchoBarras(next.currentIndex, 0)

AL HACER CLIC EN .pause-btn:
  isPaused ← !isPaused

AL DISPARAR onError EN diapositiva slideId:
  failedSlides[slideId] ← true  // oculta únicamente esa <img> manteniendo #0b1526 y .hero-scrim
```

---

## 4. Interfaz y contratos visuales

- **Hero de solución (`SolutionHero`):**
  - `<section className="hero panelios-hero" data-navbar-hero="true" data-solution-hero={spec.id} data-reduced-motion={prefersReducedMotion ? "true" : "false"} aria-label={`Portada ${spec.title}`}>`.
  - `.hero-slides` con exactamente 3 `.slide` (la activa con `.active`), cada `<img>` con `src`, `alt` descriptivo, `loading="eager"` en índice 0 y `"lazy"` en índices 1 y 2.
  - `.hero-scrim` idéntico al de Inicio.
  - `.hero-body` con `.hero-copy` (`<h1 className="hero-title">` usando `<span className="oasis-accent">` y `<p className="hero-subtitle">`) + `.hero-right-corner` (`<Link href="/cotizador" className="btn-primary">` con flecha SVG + `.slide-controls` con 3 `.slide-bar` y `.pause-btn`).
- **Cuerpo bajo el Hero (`SolutionDetailPage`):**
  - Contenedor claro (`background-color: var(--bg-canvas)` = `#ffffff`, `max-width: 1140px` centrado, padding lateral `24px` escritorio / `16px` móvil).
  - **Propuesta y beneficios:** `<h2>` + `<p className="section-prose">` + `<ul className="solution-benefits-grid">` de 3 tarjetas claras (`#f8fafc`, borde `1px solid #b6c2cc`, tinta `#0f172a`, 3 columnas en escritorio, 1 en `<= 768px`).
  - **Maqueta isométrica protagonista:** `<section className="solution-stage-section">` con `<h2 className="form-section-title flow-stage-title">{spec.stageTitle}</h2>` y `<div className="flow-canvas-grid"><SolutionCanvasStage solution={spec.id} ariaLabel={spec.stageAriaLabel} /></div>` (100 % limpio sin tarjetas ni texto dentro de `figure.sw-solution-frame`).
  - **Navegación cruzada:** `<section className="solution-cross-section">` con 2 `<Link className="solution-cross-card">` (`#f8fafc`, borde `1px solid #b6c2cc`, hover borde `#0e7490`, `:focus-visible` `2px solid #0e7490`, `min-height: 44px`), mostrando título (`#0f172a`), resumen de 1 línea (`#475569`) y `"Ver solución →"` (`#0e7490`).
  - **Cierre CTA:** `<section className="cta-closing-banner">` (reutilizando `globals.css`, superficie `#edf1f4`, sin `data-navbar-dark-section`) con `<h2>Calcula tu sistema ideal en minutos</h2>` y `<Link href="/cotizador" className="btn-electric">Simular en el Cotizador</Link>`.
  - **`<Footer />`** con `data-navbar-dark-section="true"`.

---

## 5. Decisiones justificadas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| **3 rutas Server Component explícitas** (`/soluciones/on-grid/page.tsx`, `/off-grid/page.tsx`, `/hibrido/page.tsx`) | Exportan `metadata` estática propia directamente sin necesidad de `generateStaticParams` ni `generateMetadata` dinámico, garantizan 404 automático en cualquier subruta desconocida (`CL-7`) y son triviales de testear en Vitest. | Ruta dinámica `/soluciones/[slug]/page.tsx` con `generateStaticParams` + `notFound()` (más indirección para exactamente 3 rutas cerradas y fijas). |
| **Reutilizar `hero-section.css` y helpers de `hero-data.ts` en `SolutionHero.tsx`** | Garantiza paridad visual 1:1 con Inicio (crossfade `1.35s`, Ken Burns `1.0 → 1.06`, `.hero-scrim`, `.oasis-accent`, responsive `860px`/`560px`) sin duplicar reglas CSS y **sin añadir ningún `background-clip: text` extra** en `hero-section.css` (mantiene verde `HomePage.test.tsx:1069-1085`). | Crear un CSS separado para `SolutionHero` o duplicar `.oasis-accent` (violaría la regla de unicidad de `background-clip: text` y divergiría del Hero de Inicio). |
| **Fuente única de verdad en `src/lib/solutions-data.ts`** | Centraliza metadatos, copy literal del Hero, 3 slides aprobados, beneficios sin `%`, resumen corto y `getOtherSolutions()` para `/soluciones` y las 3 rutas detalle, evitando divergencias y permitiendo auditoría de copy en un único test unitario. | Mantener `SOLUTIONS_DATA` embebido en `src/app/soluciones/page.tsx` y repetir textos en cada subruta. |
| **`isHeroRoute(pathname)` en `navbar-logic.ts` (en lugar de confiar solo en la prop `variant`)** | La función pura `resolveNavbarSurface` y el render inicial SSR/cliente de `Navbar` determinan `hero-overlay` deterministamente solo a partir de `pathname`, sin parpadeo al cargar y cubriendo tanto `/` como las 3 subrutas de solución. | Depender exclusivamente de `variant="hero"` (rompería la pureza de `resolveNavbarSurface` y tests unitarios de `navbar-logic.ts`). |
| **Retirar `.flow-diagram-section` de `/soluciones` índice y usar `<Link>` nativos en las 3 tarjetas** | Evita duplicar la maqueta 2.5D entre índice y rutas detalle, otorga navegación real accesible por teclado/clic/clic-medio y elimina estado innecesario (`selectedSolution`, `aria-pressed`, `.is-selected`). | Mantener selector + canvas en `/soluciones` (generaría doble experiencia confusa y conflicto entre seleccionar tarjeta vs navegar a su ruta). |
| **Copia bit a bit de las 9 fotografías aprobadas en `public/assets/solutions/*.jpg`** | Carga local instantánea sin dependencias externas, trazabilidad exacta contra la aprobación del usuario y `0` imágenes descartadas en el repositorio. | Enlazar URLs externas o convertir/renombrar arbitrariamente las imágenes. |

---

## 6. Estrategia de tests (Vitest + Testing Library + TypeScript + Next Build)

| Suite de tests | Tipo | Cobertura RF / RNF / CL |
|---|---|---|
| `src/lib/__tests__/solutions-data.test.ts` (nueva) | Unitaria + verificación de activos | `RF-1..RF-5`, `RF-7`, `RF-13`, `RF-17`, `RF-19`, `RNF-1`, `RNF-2`, `CL-6` — Verifica que existen exactamente las 9 imágenes en `public/assets/solutions/{on-grid,off-grid,hibrido}-{1,2,3}.jpg` (tamaño > 0), los 3 metadatos/títulos/subtítulos/beneficios literales, `getOtherSolutions()` para cada clave, `0` símbolos `%`, `0` términos prohibidos y `0` menciones a `Solar Wave`. |
| `src/lib/__tests__/navbar-logic.test.ts` (actualizada) | Unitaria pura | `RF-10`, `RF-11`, `RF-16`, `RF-20`, `CL-2` — Prueba `isHeroRoute()` (true en `/` y las 3 subrutas, false en `/soluciones`, `/cotizador`, `/financiamiento`, `/nosotros`), `SOLUTIONS_SUBMENU_ITEMS` con `href` a `/soluciones/*`, `isSolutionsSubmenuItemActive()` y `resolveNavbarSurface()` con `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)` en las 3 subrutas. |
| `src/components/__tests__/Navbar.test.tsx` (actualizada) | Integración DOM | `RF-10`, `RF-11`, `RF-16`, `RF-20`, `RNF-3`, `CL-2`, `CL-3` — Verifica arranque `hero-overlay` y morph `40 px` → `dark-surface` → `light-surface` → `dark-surface` en `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`, y `aria-current="page"` simultáneo en `Soluciones` padre + subenlace exacto tanto en dropdown de escritorio como en `.mobile-sublinks`. |
| `src/components/__tests__/SolutionHero.test.tsx` (nueva) | Integración DOM + timers/rAF | `RF-13`, `RF-14`, `RF-15`, `RNF-1..RNF-5`, `CL-1`, `CL-3..CL-5` — Verifica 3 diapositivas, `alt` descriptivos, `loading="eager"`/`"lazy"`, `<h1>` con `.oasis-accent`, CTA `Cotizar` → `/cotizador` (sin `#quoteModal`), 3 `.slide-bar`, `.pause-btn` (`❚❚`/`▶`, `aria-pressed`), avance `rAF` `5200 ms`, selección manual, pausa en `document.hidden` respetando pausa manual, arranque pausado sin Ken Burns en `prefers-reduced-motion: reduce`, fallback `onError` individual y reseteo limpio al cambiar de solución. |
| `src/components/__tests__/SolutionDetailPage.test.tsx` (nueva) | Integración página completa | `RF-6`, `RF-7`, `RF-13..RF-19`, `RNF-1..RNF-5`, `CL-1..CL-5` — Renderiza las 3 páginas (`on-grid`, `off-grid`, `hibrido`), verifica `metadata` exportada por los 3 Server Components, landmark `<header>`/`<main>`/`<h1>` únicos, beneficios literales sin `%`, `<SolutionCanvasStage />` limpio (0 texto/botones dentro de `figure.sw-solution-frame`), 2 tarjetas cruzadas `#f8fafc` hacia las otras 2 rutas, cierre `.cta-closing-banner` → `/cotizador`, `<Footer />`, y auditoría CSS de `solution-detail-page.css` (0 colores retirados, 0 `background-clip: text`, 0 `uppercase`). |
| `src/app/__tests__/SubpagesPalette.test.tsx` y `src/app/__tests__/subpage-layout-css.test.ts` (actualizadas) | Regresión visual/CSS y comportamiento | `RF-8`, `RF-9`, `RF-20`, `RNF-1`, `RNF-5` — Reflejan `/soluciones` como índice con carrusel de 2 paneles preservado, 3 tarjetas `<Link>` con `"Explorar solución"` (sin `role="button"`, `aria-pressed`, `.is-selected` ni `.flow-diagram-section`), ausencia de reglas universales `prefers-reduced-motion` en `globals.css`, y `0` colores retirados. |
| `src/lib/__tests__/home-data.test.ts` y `src/app/__tests__/HomePage.test.tsx` (actualizadas) | Regresión Inicio | `RF-12`, `RF-20`, `RNF-2` — Actualizan `HOME_SOLUTIONS` (`On-Grid`, `Off-Grid`, `Híbrido` hacia `/soluciones/on-grid`, `/soluciones/off-grid`, `/soluciones/hibrido`, manteniendo `Financiamiento` → `/financiamiento`) y verifican intacta la regla de unicidad de `background-clip: text` en `hero-section.css` (`HomePage.test.tsx:1069-1085`). |
| `src/lib/__tests__/palette-audit.test.ts` + `npm run typecheck` + `npm run build` | Verificación global | `RF-6`, `RNF-1`, `RNF-5` — `0` colores retirados en todo `src/`, `0` errores TypeScript y prerender estático exitoso de `/soluciones`, `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`. |
