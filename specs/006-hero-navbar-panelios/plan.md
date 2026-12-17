# Plan Técnico — Spec 006: Reemplazo fiel 1:1 de Hero y Navbar, transición a pastilla glassmorphism y rebranding global a Panelios

Basado en: `specs/006-hero-navbar-panelios/spec.md` (`Estado: aprobada`).

Fuente de verdad visual y de activos 1:1: `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1795751625887_0bb7a6c7.html`.

---

## 1. Arquitectura, archivos y responsabilidades

### 1.1 Activos estáticos del Hero y retiro del logo heredado (`RF-2`, `RF-14`, `RNF-4`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** (extracción bit a bit) | `public/assets/hero/slide-1.webp` .. `public/assets/hero/slide-6.webp` | Extraer los 6 blobs `data:image/webp;base64,...` de las líneas 725–730 del archivo HTML de referencia, decodificándolos bit a bit en formato binario WebP sin recomprimir ni reescalar, respetando estrictamente el orden 1 a 6. | RF-2, RNF-4 |
| **Eliminar** | `public/assets/plates/brand-icon.png` | Retirar del repositorio el antiguo isotipo rasterizado de Solar Wave y toda referencia a él en código y tests. | RF-14 |

### 1.2 Componente reutilizable del logotipo Helios (`RF-8`, `RF-9`, `RF-14`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/components/PaneliosLogo.tsx` | Componente SVG puro reutilizable (`viewBox="0 0 120 74"`, `fill="currentColor"`, `aria-hidden="true"`, `focusable="false"`) con los **11 `<polygon>` exactos** del HTML de referencia: 7 rayos superiores de la corona solar + 4 segmentos horizontales del panel base. Recibe `width?: number` (por defecto `38`), `height?: number` (por defecto `24`) y `className?: string`. Opera como **Logo 3B** (`#ffffff`) sobre fondos oscuros / Hero / Footer y **Logo 3A** (`#0b1526`) sobre `light-surface` mediante herencia de `color`. | RF-8, RF-9, RF-14, RNF-1 |

### 1.3 Lógica pura y portada Hero 1:1 en Inicio (`RF-1` a `RF-7`, `RF-13`, `RF-18`, `CL-1` a `CL-3`, `CL-8`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Crear** | `src/lib/hero-data.ts` | Define `SLIDE_DURATION_MS = 5200`, `MAX_FRAME_DT_MS = 100`, `HERO_SLIDES` (6 objetos con `id`, `src: "/assets/hero/slide-N.webp"`, `alt` literal del HTML y `label: "Foto N"`), `HERO_COPY` (`titlePrefix: "Tu hogar, un "`, `titleAccent: "oasis"`, `titleSuffix: " de luz."`, `headline: "Tu hogar, un oasis de luz."`, `subtitle` literal, `cta: { label: "Cotizar", href: "/cotizador" }`) y funciones puras con parámetros de tiempo explícitos: `resolveInitialHeroPaused`, `advanceHeroSlideshow`, `goToHeroSlide`, `computeSlideProgressPercent`, `shouldRunHeroSlideshow`. | RF-2, RF-4, RF-5, RF-6, RF-7, RF-18 |
| **Crear** | `src/components/HeroSection.tsx` | Componente cliente que renderiza `<section className="panelios-hero" data-home-section="hero" data-navbar-hero="true" aria-label="Portada principal">` (dentro de `<main>`, evitando duplicar landmark `<header>`/`banner`). Contiene: `.hero-slides` (`aria-hidden="true"`) con las 6 `.slide` y respaldo `onError` individual (`CL-1`, ocultando la imagen fallida sobre fondo `#0b1526`), `.hero-scrim` (`aria-hidden="true"`), `.hero-body` con `h1.hero-title` (`Tu hogar, un <span className="oasis-accent">oasis</span> de luz.`), `p.hero-subtitle`, `<Link href="/cotizador" className="btn-primary">` (con ícono SVG flecha derecha `aria-hidden="true"`, sin `#quoteModal`), y `.slide-controls` (`6` botones `.slide-bar` con `.slide-bar-fill` + `.pause-btn` `❚❚`/`▶`, `aria-label` dinámico y `aria-pressed={isPaused}`). Gestiona bucle `requestAnimationFrame`, `visibilitychange` (`document.hidden`), `matchMedia("(prefers-reduced-motion: reduce)")` inicial y en vivo, y limpieza completa al desmontar. | RF-2 a RF-7, RF-13, RNF-1, RNF-2, RNF-4, CL-1, CL-2, CL-3, CL-8 |
| **Crear** | `src/components/hero-section.css` | Port literal 1:1 del CSS del Hero del HTML de referencia: `min-height: 100vh; min-height: 100svh; background: #0b1526;`, `.slide` (`opacity 1.35s cubic-bezier(0.4, 0, 0.2, 1)`), `.slide img` (`object-fit: cover; object-position: center 48%; transform: scale(1.0); transition: transform 7s ease-out;`), `.slide.active img` (`transform: scale(1.06);`), `.hero-scrim` con los dos degradados y stops literales, `.hero-body` (`max-width: 1260px`, despeje superior `>= 96px` en móvil `360×640`), `.oasis-accent` (`linear-gradient(120deg, #fde68a 0%, #fbbf24 55%, #f59e0b 100%)` con `background-clip: text`), `.btn-primary` (`#ffffff` / `#0b1526`, hover `#f1f5f9`), `.slide-controls`, `.slide-bar` (`30px`/`44px` escritorio, `20px`/`32px` en `<= 560px`), `.pause-btn` (`28×28` visuales con `:focus-visible` de alto contraste), `@media (max-width: 860px)`, `@media (max-width: 560px)` y `@media (prefers-reduced-motion: reduce)` (`transform: none !important; transition: none !important;`). `0` colores retirados. | RF-2 a RF-7, RNF-1, RNF-2, RNF-3, CL-2, CL-8 |

### 1.4 Barra de navegación de dos estados (`RF-8` a `RF-13`, `CL-4` a `CL-8`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Editar** | `src/lib/navbar-logic.ts` | Incorporar `NAVBAR_MORPH_SCROLL_PX = 40`, actualizar `NAVBAR_BREAKPOINT_PX = 860`, mantener `NavRouteKey` (`"inicio" | "soluciones" | "financiamiento" | "nosotros" | "cotizador"`) para compatibilidad con `Footer`, agregar `NavItemKey = "soluciones" | "tecnologias" | "financiamiento" | "nosotros"` y soporte de `isPlaceholder`, `placeholderTitle`, `placeholderAriaLabel` en `NavLinkItem`. Actualizar `PRIMARY_NAV_ITEMS` (4 enlaces en orden: `Soluciones` con `hasSubmenu: true`, `Tecnologías` con `href: "#tecnologias-proximamente"`, `isPlaceholder: true`, `placeholderTitle: "Próximamente"`, `placeholderAriaLabel: "Tecnologías (próximamente)"`, `Financiamiento`, `Nosotros`; sin `Inicio`). Añadir `description` literal del HTML a cada ítem de `SOLUTIONS_SUBMENU_ITEMS`. Actualizar `NAVBAR_CTA_ITEM.label = "Cotizar"`. Actualizar `resolveNavbarSurface` con la regla de umbral `scrollY < NAVBAR_MORPH_SCROLL_PX` (`hero-overlay`) vs `scrollY >= NAVBAR_MORPH_SCROLL_PX` dentro del Hero o sobre bloque oscuro (`dark-surface`) vs claro (`light-surface`). | RF-8, RF-9, RF-10, RF-11, RF-12, CL-4, CL-6, CL-7 |
| **Editar** | `src/components/Navbar.tsx` | Único `<header ref={headerRef} className="sw-navbar" data-surface={surface}>` (landmark `banner`). Reemplazar `brand-icon.png` + `Solar Wave` por `<PaneliosLogo width={38} height={24} />` + `<span className="sw-navbar-brand-name">PANELIOS</span>` enlazando a `/` con `aria-label="Panelios — Inicio"` (sin `aria-current="page"`). En escritorio (`> 860px`): renderizar `Soluciones` como **único `<Link href="/soluciones">`** con chevron SVG rotatorio interno (`aria-expanded`, `aria-haspopup="true"`, `aria-controls="sw-solutions-submenu"`), abriendo el desplegable `.dropdown-menu` con título + descripción literal de las 3 opciones por hover, focus-within y teclado (`ArrowDown`), cerrando con `Escape` (devolviendo foco al enlace `Soluciones`), clic fuera, selección de enlace, cambio de ruta o cruce de `860px`. Renderizar `Tecnologías` como `<a href="#tecnologias-proximamente" aria-disabled="true" title="Próximamente" aria-label="Tecnologías (próximamente)" onClick={(e) => e.preventDefault()}>` en escritorio y móvil. Renderizar CTA `Cotizar` sin flecha `↗` (`aria-current="page"` en `/cotizador`). Renderizar `.mobile-drawer` fiel al HTML (sin cabecera `"Navegación"` ni botón `"Cerrar"` interno; el botón hamburguesa alterna apertura/cierre). | RF-8 a RF-14, RNF-1, RNF-2, RNF-4, CL-4, CL-6, CL-7 |
| **Editar** | `src/components/navbar.css` | Definir estilos exactos de los dos estados visuales y tres superficies (`data-surface="hero-overlay" | "dark-surface" | "light-surface"`):<br>• `hero-overlay`: `top: 0`, ancho `100%`, interior `.sw-navbar-pill` `max-width: 1260px`, padding `22px clamp(20px, 4vw, 48px)`, `background: transparent`, `border: 1px solid transparent`, `border-radius: 0`, `box-shadow: none`, marca blanca `PANELIOS` (`1.08rem`, `font-weight: 600`, `letter-spacing: 0.22em`, `text-transform: uppercase`), `.nav-links a` (`font-weight: 450`, `rgba(248, 250, 252, 0.86)` hover `#ffffff`), `.nav-cta` glass (`border: 1px solid rgba(255, 255, 255, 0.34)`, `background: rgba(255, 255, 255, 0.14)`, `backdrop-filter: blur(12px)`, hover `#ffffff` / `#0b1526`), `.dropdown-menu` (`rgba(10, 18, 32, 0.90)`, borde `rgba(255, 255, 255, 0.16)`), `.mobile-drawer` (`rgba(11, 21, 38, 0.94)`, borde `rgba(255, 255, 255, 0.14)`).<br>• `dark-surface` y `light-surface`: morph suave a pastilla flotante (`top: 16px`, `.sw-navbar-pill` `width: min(1160px, calc(100% - 24px))`, `border-radius: 999px`, `backdrop-filter: blur(20px) saturate(160%)`, respaldos `@supports not (backdrop-filter: blur(1px))`). En `dark-surface`: fondo `rgba(11, 21, 38, 0.56)`, borde `rgba(255, 255, 255, 0.16)`, texto `#ffffff` / `rgba(255, 255, 255, 0.90)` (activo `#2dd4bf`), CTA glass. En `light-surface`: fondo `rgba(255, 255, 255, 0.72)`, borde `rgba(182, 194, 204, 0.65)`, Logo 3A + marca + enlaces en `#0b1526` (activo `#0e7490`), CTA fondo `#0b1526` texto `#ffffff` hover `#1e293b`, dropdown/drawer claros `rgba(255, 255, 255, 0.96)` borde `rgba(182, 194, 204, 0.75)` texto `#0b1526`.<br>• Enlace `Tecnologías` con `[aria-disabled="true"] { cursor: default; }`, breakpoints `860px` y `560px`, foco `:focus-visible` de alto contraste y `@media (prefers-reduced-motion: reduce)` anulando transiciones. `0` colores retirados. | RF-8 a RF-12, RF-17, RNF-1, RNF-2, RNF-3, CL-2, CL-4, CL-5, CL-8 |

### 1.5 Integración en Inicio y limpieza del Hero anterior (`RF-1`, `RF-15`, `RF-16`, `RF-18`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Editar** | `src/app/page.tsx` | Reemplazar el antiguo `<section className="home-hero" ...>` (Hero Asimétrico Pro + panel `Soluciones residenciales` + `Explorar`) por `<HeroSection />` como Sección 1 de `<main>`. Eliminar el estado `heroImageFailed` y el manejador `handleExploreClick` ya innecesarios. Actualizar `aria-label` de métricas en `#proposito` de `"Cifras reales de respaldo de Solar Wave"` a `"Cifras reales de respaldo de Panelios"`. Conservar intactas las secciones 2 a 10 (`#pilares`, `#proposito`, `#cobertura`, `#soluciones`, `#resiliencia`, `#beneficios`, `#ahorro`, `#cierre`, `Footer`). | RF-1, RF-13, RF-15, RF-16, RF-18 |
| **Editar** | `src/lib/home-data.ts` | Retirar las exportaciones obsoletas del Hero anterior (`HomeHeroContent`, `HomeHeroSolutionShortcut`, `HomeHeroSolutionsPanelContent`, `HOME_HERO`, `HOME_HERO_SOLUTIONS_PANEL`). Actualizar `HOME_PURPOSE.paragraphs[0]` reemplazando `"En Solar Wave..."` por `"En Panelios..."`. Integrar `HERO_COPY` y los 6 `alt` de `HERO_SLIDES` (importados desde `@/lib/hero-data`) dentro de `collectHomeCopyStrings()` para que la auditoría editorial cubra las 10 secciones de Inicio sin brechas. | RF-1, RF-15, RF-18 |
| **Editar** | `src/app/home.css` | Eliminar únicamente las reglas CSS obsoletas del antiguo Hero (`.home-hero`, `.home-hero-media`, `.home-hero-img`, `.home-hero-veil`, `.home-hero-inner`, `.home-hero-copy`, `.home-hero-headline`, `.home-hero-subcopy`, `.home-hero-actions`, `.home-btn-secondary`, `.home-hero-panel*` y sus media queries). Preservar intactos `.home-btn-primary`, `.home-btn-primary--aqua`, `.home-cta-arrow`, `#pilares`, `#proposito`, `#cobertura`, `#soluciones`, `#resiliencia`, `#beneficios`, `#ahorro` y `#cierre`. | RF-1, RF-16, RNF-3 |

### 1.6 Rebranding integral en Footer, layout, subpáginas, API y documentación (`RF-14`, `RF-15`, `RF-16`, `RF-17`)

| Acción | Ruta | Responsabilidad / Detalle | RF / RNF |
|---|---|---|---|
| **Editar** | `src/lib/footer-data.ts` | Cambiar `FOOTER_BRAND.name` a `"Panelios"`, `formatCopyrightNotice(hoy: Date)` a `` `© ${year} Panelios. Todos los derechos reservados.` ``, y los `ariaLabel` de `FOOTER_SOCIAL_ITEMS` a `"... de Panelios (inactivo por el momento)"`. Mantener intactos `FOOTER_CONTACT` (`gmromanivan@gmail.com`, `+569 65919089`, `Lunes a Viernes de 9:00 a 18:00 hrs`), `FOOTER_BRAND.coverageBadge` y `FOOTER_NAV_LINKS`. | RF-14, RF-15, RF-16 |
| **Editar** | `src/components/Footer.tsx` + `src/components/footer.css` | Reemplazar `<img src="/assets/plates/brand-icon.png" ... />` por `<PaneliosLogo width={34} height={21} className="sw-footer-brand-icon" />` en `#ffffff` junto al wordmark alimentado desde `FOOTER_BRAND.name` (`"Panelios"`) estilizado en mayúsculas (`text-transform: uppercase; letter-spacing: 0.22em; font-weight: 600`). Actualizar `aria-label` del `<footer>` a `"Pie de página de Panelios"` y del enlace de marca a `"Panelios — Inicio"`. | RF-14, RF-15, RNF-1 |
| **Editar** | `src/app/layout.tsx` | Mantener intacta la configuración `Inter` (`weight: ["400", "500", "600", "700"]`, `variable: "--font-inter"`, `subsets: ["latin"]`, `display: "swap"`). Actualizar `metadata.title` al literal `"PANELIOS — Energía Solar Residencial y Respaldo Inteligente"` y `metadata.description` al literal `"Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos."`. | RF-15, RF-17 |
| **Editar** | `src/app/cotizador/page.tsx` y `src/app/api/cotizaciones/route.ts` | Reemplazar todas las apariciones de `Solar Wave` por `Panelios` (encabezado, aviso de departamentos, consentimiento, mensajes de validación/error, loader, resultado final, `aria-label`, textos prellenados de WhatsApp y `mailto:`) y actualizar el prefijo del folio de cotización de `SW-` a `PNL-` en ambos archivos, sin alterar la fórmula CLP ni las 37 comunas. | RF-15, RF-16 |
| **Editar** | `src/app/financiamiento/page.tsx` y `src/app/nosotros/page.tsx` (y revisar `src/app/soluciones/page.tsx`) | Reemplazar las apariciones de `Solar Wave` por `Panelios` (modalidad transferencia bancaria en `/financiamiento`, introducción y `aria-label` de pilares en `/nosotros`, y verificar que `/soluciones` no conserve ninguna mención). | RF-15, RF-16 |
| **Editar** | `DESIGN.md`, `PRODUCT.md`, `src/test/environment.test.tsx` | Actualizar marca y logotipo a **Panelios** (Logo vectorial Helios 3A/3B, Hero 1:1 con 6 WebP y excepción `oasis`, Navbar de dos estados `NAVBAR_MORPH_SCROLL_PX = 40`, retiro de `brand-icon.png`) en `DESIGN.md`, sustituir las 5 menciones en `PRODUCT.md`, y actualizar `"Panelios"` en `src/test/environment.test.tsx`. | RF-14, RF-15, RNF-3 |

---

## 2. Funciones puras y algoritmos en pseudocódigo

Todas las funciones de tiempo y lógica de estado reciben sus insumos (`deltaMs`, `scrollY`, `hoy: Date`, flags) como parámetros explícitos para garantizar pruebas deterministas sin depender del reloj real.

### 2.1 `resolveNavbarSurface` (`src/lib/navbar-logic.ts`)

```ts
export const NAVBAR_MORPH_SCROLL_PX = 40;
export const NAVBAR_BREAKPOINT_PX = 860;
export const DEFAULT_NAVBAR_BOTTOM_OFFSET_PX = 88;
export const DEFAULT_SCROLL_COMPENSATION_PX = 104;
```

```text
función resolveNavbarSurface({ pathname, scrollY, heroHeight, navbarBottomOffset = 88, isOverDarkSection }):
  si isOverDarkSection es true:
    retornar "dark-surface"

  activeKey = getActiveNavKey(pathname)
  heroThreshold = heroHeight - navbarBottomOffset

  si activeKey === "inicio" y heroHeight > 0:
    si scrollY < NAVBAR_MORPH_SCROLL_PX y scrollY < heroThreshold:
      retornar "hero-overlay"   // Estado 1: barra plana transparente 1:1 del HTML
    si scrollY < heroThreshold:
      retornar "dark-surface"   // Estado 2 sobre fotografía Hero: pastilla oscura glassmorphism

  retornar "light-surface"      // Estado 2 sobre secciones claras de "/" y default en 4 subpáginas
```

### 2.2 Lógica pura del carrusel Hero (`src/lib/hero-data.ts`)

```ts
export const SLIDE_DURATION_MS = 5200;
export const MAX_FRAME_DT_MS = 100;

export interface HeroSlideshowState {
  readonly currentIndex: number;
  readonly elapsedMs: number;
}
```

```text
función resolveInitialHeroPaused(prefersReducedMotion: boolean):
  retornar prefersReducedMotion   // true => inicia pausado en foto 1 con ▶ (RF-7, CL-2)

función shouldRunHeroSlideshow({ isPaused, documentHidden }):
  retornar !isPaused y !documentHidden

función advanceHeroSlideshow(state, deltaMs, slideCount, durationMs = 5200, maxDeltaMs = 100):
  si slideCount <= 0:
    retornar { currentIndex: 0, elapsedMs: 0 }
  dt = clamp(deltaMs, 0, maxDeltaMs)
  nextElapsed = state.elapsedMs + dt
  si nextElapsed >= durationMs:
    retornar {
      currentIndex: (state.currentIndex + 1) % slideCount,
      elapsedMs: 0,
    }
  retornar {
    currentIndex: state.currentIndex,
    elapsedMs: nextElapsed,
  }

función goToHeroSlide(index, slideCount):
  si slideCount <= 0:
    retornar { currentIndex: 0, elapsedMs: 0 }
  normalized = ((index % slideCount) + slideCount) % slideCount
  retornar { currentIndex: normalized, elapsedMs: 0 }

función computeSlideProgressPercent(slideIndex, currentIndex, elapsedMs, durationMs = 5200):
  si slideIndex < currentIndex: retornar 100
  si slideIndex > currentIndex: retornar 0
  retornar clamp((elapsedMs / durationMs) * 100, 0, 100)
```

### 2.3 Aviso de copyright determinista (`src/lib/footer-data.ts`)

```text
función formatCopyrightNotice(hoy: Date):
  year = hoy.getUTCFullYear()
  retornar "© " + year + " Panelios. Todos los derechos reservados."
```

---

## 3. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Extraer bit a bit los 6 WebP del HTML hacia `public/assets/hero/slide-1.webp`..`slide-6.webp` y servirlos como `<img>` estáticos (con `loading="eager"` en slide 1 y `decoding="async"`). | Preserva 100 % fidelidad visual del archivo entregado evitando incrustar cientos de KB de base64 dentro del bundle JS/HTML inicial, protegiendo LCP y caché HTTP (`RF-2`, `RNF-4`). | Mantener los `data:image/webp;base64,...` inline en un componente React (engrosaría el bundle JS y degradaría LCP/hidratación). |
| Encapsular el Hero en `<section data-home-section="hero" data-navbar-hero="true">` dentro de `<main>`, dejando a `Navbar` como único `<header>` (`role="banner"`). | Evita duplicar el landmark `banner` en accesibilidad (`RF-13`, WCAG) mientras reproduce al píxel la visual de `.hero` del HTML entregado. | Usar `<header className="hero">` además del `<header className="sw-navbar">`, duplicando landmarks `banner` y rompiendo `getByRole("banner")`. |
| Unificar el morph de la barra en 3 valores de `data-surface` (`hero-overlay`, `dark-surface`, `light-surface`) con constante explícita `NAVBAR_MORPH_SCROLL_PX = 40`. | Permite que en `/` con `scrollY < 40` la barra sea 100 % idéntica al HTML (plana, `top: 0`, sin pastilla) y al bajar (`scrollY >= 40`) mute suavemente a pastilla glassmorphism oscura sobre la foto del Hero y luego clara sobre `#pilares`, manteniendo coherencia con `#cobertura`, `#cierre`, `Footer` y subpáginas (`RF-8`, `RF-9`, `CL-7`). | Mantener la pastilla visible desde `scrollY = 0` en `/` (violaría la fidelidad 1:1 inicial) o esperar hasta salir del Hero para activar la pastilla (no se transformaría al empezar a bajar). |
| Implementar `PaneliosLogo` como componente SVG inline con los 11 `<polygon>` y `fill="currentColor"`, eliminando `public/assets/plates/brand-icon.png`. | Renderizado nítido a cualquier DPR, transición instantánea de color entre Logo 3B (`#ffffff`) y Logo 3A (`#0b1526`) en la misma instancia DOM sin peticiones de red adicionales ni cambio de `src` (`RF-14`). | Generar dos archivos PNG/SVG separados (`logo-light` / `logo-dark`) o mantener `brand-icon.png` como fallback. |
| Renderizar `Soluciones` como un único `<Link href="/soluciones">` con chevron interno y apertura por hover + focus-within + teclado, y `Tecnologías` como `<a href="#tecnologias-proximamente" aria-disabled="true" title="Próximamente" aria-label="Tecnologías (próximamente)">` con `preventDefault()`. | Fidelidad 1:1 con la estructura visual del HTML sin botones extra junto a `Soluciones`, manteniendo navegación directa a `/soluciones`, acceso completo por teclado (`RF-10`, `RNF-1`) y un placeholder seguro sin 404 para `Tecnologías` (`RF-11`, `CL-4`). | Mantener un `<button>` hermano separado para `Soluciones` (desvía la estructura del HTML) o enlazar `Tecnologías` a `/tecnologias` (provocaría un 404). |
| Mantener intacta la configuración `Inter` `weight: ["400", "500", "600", "700"]` en `src/app/layout.tsx` mientras `.nav-links a` preserva `font-weight: 450`. | Respeta el contrato estricto de `typography.test.ts` y `RF-17` sin cargar pesos no utilizados (`800`), conservando el CSS exacto de navegación del HTML. | Agregar peso `800` o variable font en `layout.tsx`, rompiendo el contrato tipográfico vigente. |

---

## 4. Estrategia de tests (TDD — Vitest + React Testing Library)

Flujo estricto **rojo → verde** en cada tarea:

1. **Logotipo vectorial (`src/components/__tests__/PaneliosLogo.test.tsx` — nuevo):** verifica `viewBox="0 0 120 74"`, exactamente `11` `<polygon>` con coordenadas literales del HTML, `fill="currentColor"`, `aria-hidden="true"`, dimensiones por defecto (`38×24`) y personalizadas (`34×21`), y existencia física de los 6 WebP (`public/assets/hero/slide-1..6.webp`) + ausencia de `public/assets/plates/brand-icon.png`.
2. **Lógica y componente Hero (`src/lib/__tests__/hero-data.test.ts` y `src/components/__tests__/HeroSection.test.tsx` — nuevos):**
   - Lógica pura: `SLIDE_DURATION_MS = 5200`, `MAX_FRAME_DT_MS = 100`, avance cíclico `0..5 → 0`, acotado `dt <= 100`, `goToHeroSlide`, `computeSlideProgressPercent` (`100` / progreso / `0`), `resolveInitialHeroPaused`, `shouldRunHeroSlideshow`, 6 rutas WebP + 6 `alt` literales y `0` términos prohibidos / `%`.
   - Componente: `<section data-home-section="hero" data-navbar-hero="true">`, `.hero-slides` con `aria-hidden="true"`, `.hero-scrim`, `h1` literal `Tu hogar, un oasis de luz.` con `<span class="oasis-accent">oasis</span>`, subtítulo literal, CTA `Cotizar` → `/cotizador` (sin `#quoteModal`), 6 `.slide-bar` (`Foto 1`..`Foto 6`) con selección manual, `.pause-btn` alternando `❚❚`/`▶`, `aria-pressed` y `aria-label` dinámico, pausa por `document.hidden` respetando pausa manual (`CL-3`), comportamiento determinista bajo `prefers-reduced-motion: reduce` inicial y en vivo (`CL-2`), respaldo `onError` individual sin romper UI (`CL-1`), limpieza de `rAF` y listeners al desmontar (`RNF-4`), y auditoría CSS de `hero-section.css` (stops exactos de `.hero-scrim`, gradiente `120deg` de `.oasis-accent`, `min-height: 100svh`, despeje móvil `>= 96px`, `0` colores retirados).
3. **Lógica y componente Navbar (`src/lib/__tests__/navbar-logic.test.ts` y `src/components/__tests__/Navbar.test.tsx` — actualizados):**
   - `NAVBAR_MORPH_SCROLL_PX = 40`, `NAVBAR_BREAKPOINT_PX = 860`, transición exacta `scrollY = 0..39` (`hero-overlay`) → `scrollY = 40..heroBottom-1` (`dark-surface`) → `scrollY >= heroBottom` (`light-surface`) → sección oscura (`dark-surface`) → regreso a `scrollY < 40` (`hero-overlay`), más `light-surface` por defecto en las 4 subpáginas.
   - Marca `PANELIOS` con `<PaneliosLogo />` (`11` polígonos, `0` `brand-icon.png`), `aria-label="Panelios — Inicio"`, sin `aria-current="page"`.
   - 4 enlaces (`Soluciones`, `Tecnologías`, `Financiamiento`, `Nosotros`; sin `Inicio`), único `<Link>` `Soluciones` con chevron + dropdown con las 3 descripciones literales hacia `/soluciones`, `Tecnologías` placeholder (`href="#tecnologias-proximamente"`, `aria-disabled="true"`, `title="Próximamente"`, `aria-label="Tecnologías (próximamente)"`, `onClick` prevenido sin navegar), CTA `Cotizar` sin `↗` hacia `/cotizador`, `.mobile-drawer` fiel al HTML sin `"Navegación"` ni botón `"Cerrar"` interno, cierres por `Escape`, clic fuera, cambio de ruta y cruce de `860px`, y auditoría CSS de `navbar.css` (`0` colores retirados, `@supports not`, `prefers-reduced-motion`).
4. **Footer y metadatos (`src/lib/__tests__/footer-data.test.ts` y `src/components/__tests__/Footer.test.tsx` — actualizados):**
   - `FOOTER_BRAND.name === "Panelios"`, `formatCopyrightNotice(new Date("2026-05-01T00:00:00Z"))` → `"© 2026 Panelios. Todos los derechos reservados."`, redes sociales de `Panelios`, `<PaneliosLogo width={34} height={21} />` (`0` `brand-icon.png`), `aria-label` actualizado y datos de contacto reales intactos.
5. **Inicio integral (`src/lib/__tests__/home-data.test.ts` y `src/app/__tests__/HomePage.test.tsx` — actualizados):**
   - `10` secciones en orden, Hero de Panelios en Sección 1, `#pilares`..`Footer` intactos, `9` enlaces enfocables en `<main>`, `0` botones en `#resiliencia`, exclusión explícita de `▶`/`❚❚`/`↗` en el chequeo de emojis de `<main>` (`RF-18`), cifras verificadas `{5, 100, 37, 24, 7}`, `0` menciones a `Solar Wave`, `home.css` limpio de reglas del Hero anterior y verificación de las dos únicas excepciones aprobadas de `background-clip: text` (`.oasis-accent` en `hero-section.css` y `.statement-quote .accent` en `seismic-resilience-section.css`).
6. **API, subpáginas, tipografía, paleta y entorno (`src/app/api/cotizaciones/__tests__/route.test.ts` — nuevo, `src/test/environment.test.tsx` — actualizado, `src/app/__tests__/typography.test.ts` y `src/lib/__tests__/palette-audit.test.ts` — verificados):**
   - Validar prefijo `PNL-` en `/api/cotizaciones`, `Panelios` en metadatos/subpáginas/docs/entorno, `Inter` (`400/500/600/700`) intacto y `0` colores retirados en todo `src/`.
7. **Puerta final de verificación (`T8`):** `npm test`, `npm run typecheck`, `npm run build`, barrido exhaustivo de `0` apariciones de `Solar Wave` y `brand-icon.png`, y revisión visual en escritorio (`1440×900`) y móvil (`360×640`).
