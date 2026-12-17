# Plan Técnico — Spec 001: Rediseño de la página de Inicio y barra de navegación fija

Basado en `specs/001-rediseno-inicio/spec.md` (`Estado: aprobada`).
Stack del proyecto: Next.js 15 (App Router), React 19, TypeScript 5.7 y hojas CSS modulares sin frameworks CSS externos.

---

## 1. Archivos y responsabilidades

### Archivos nuevos a crear

| Archivo | Responsabilidad | RF / RNF cubiertos |
|---|---|---|
| `vitest.config.ts` | Configuración de Vitest con entorno `jsdom`, plugin React y alias `@/*` hacia `./src/*`. | Infraestructura de verificación (RF-1 a RF-24) |
| `src/test/setup.ts` | Inicialización de matchers `@testing-library/jest-dom` y mocks livianos (`matchMedia`, `scrollIntoView`) para pruebas de componentes. | Infraestructura de verificación (RF-13, RNF-5) |
| `src/lib/navbar-logic.ts` | Funciones puras de navegación: resolución de tema visual de la barra fija (`hero-overlay` \| `light-surface` \| `dark-surface`), detección de enlace activo (incluyendo estado activo del botón `Cotizador`), catálogo de enlaces y subopciones `Soluciones`, y utilidades puras de estado de menús. | RF-1, RF-2, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10 |
| `src/lib/footer-data.ts` | Datos oficiales estructurados del pie de página (cobertura `52 comunas · Región Metropolitana`, enlaces de navegación, contacto oficial con normalización `mailto:` y `tel:`, íconos sociales inactivos rotulados) y función pura `formatCopyrightNotice(hoy: Date)`. | RF-19, RF-20, RF-21, RNF-3, RNF-4 |
| `src/lib/home-data.ts` | Contenido editorial original 100 % residencial de la página de Inicio (portada, propósito, 3 cifras reales verificadas, 4 filas de soluciones residenciales, 3 pilares de tecnología y beneficios, propuesta de ahorro y cierre) y validador/helper puro que garantiza ausencia de términos prohibidos. | RF-11, RF-12, RF-14, RF-15, RF-16, RF-17, RF-18, RF-22, RNF-3, RNF-4 |
| `src/components/navbar.css` | Estilos de la barra fija flotante en píldora redondeada (`border-radius: 999px`), efecto vidrio esmerilado (`backdrop-filter`), respaldo `@supports not (backdrop-filter)` sin difuminado, estados de contraste (`hero-overlay`, `light-surface`, `dark-surface`), submenú desplegable `Soluciones`, botón `Cotizador` en Verde Petróleo, vista móvil desde 360 px y soporte `prefers-reduced-motion`. | RF-1, RF-2, RF-3, RF-5, RF-6, RF-7, RF-10, RF-24, RNF-1, RNF-2, RNF-5 |
| `src/components/Footer.tsx` | Componente reutilizable de pie de página sobre fondo oscuro de contraste con marca, cobertura, enlaces de navegación, contacto accionable (`mailto:` / `tel:`), marcadores inactivos de redes sociales y aviso de derechos de autor. Marcado con `data-navbar-dark-section="true"`. | RF-19, RF-20, RF-21, RF-24, RNF-1, RNF-2 |
| `src/components/footer.css` | Estilos responsivos del pie de página sobre fondo oscuro (`#0f141f`), contraste AA, focos visibles de teclado y estado visualmente identificable/inactivo de los íconos sociales. | RF-19, RF-21, RF-24, RNF-1, RNF-2 |
| `public/assets/plates/hero-urban-sunset.jpg` | Nueva fotografía arquitectónica urbana cercana en perspectiva elevada de casa residencial con paneles solares al atardecer, copiada desde el asset aprobado por el usuario (`C:\Users\danie\.gemini\antigravity\brain\594f6f19-bbf9-4573-a098-8fe238d710f8\santiago_solar_house_hero_1795132626517.jpg`). | RF-12, RNF-1 |
| `src/components/SpotlightCard.tsx` | Tarjeta interactiva patrón React Bits (TypeScript + Plain CSS) con foco radial Verde Petróleo reactivo al puntero (`--mouse-x` / `--mouse-y`), que ignora gestos táctiles y desactiva el efecto bajo `prefers-reduced-motion`. | RF-17, RF-25, RNF-5 |
| `src/components/spotlight-card.css` | Estilos de `SpotlightCard` con foco radial suave (`rgba(20, 184, 166, 0.2)`), desactivación automática en `@media (hover: none)` y `@media (prefers-reduced-motion: reduce)`. | RF-17, RF-25, RNF-1, RNF-5 |
| `src/components/SavingsVisual.tsx` | Componente cliente (`"use client"`) con `motion/react` (`motion`, `useReducedMotion`), íconos de `lucide-react` y `SpotlightCard` que presenta el flujo solar residencial animado en 3 etapas conectadas por haces de energía (`Radiación solar` → `Paneles en tu techo` → `Medidor y ahorro en CLP`) en paleta Verde Petróleo, sin métricas/porcentajes inventados ni kickers en mayúsculas. | RF-17, RF-22, RF-25, RNF-3, RNF-4, RNF-5 |
| `src/components/savings-visual.css` | Estilos arquitectónicos de la pieza visual interactiva de "Propuesta de ahorro" (paleta `#0f766e`, `#14b8a6`, `#042f2e`, `#f0fdfa`, `#161925`, haces animados continuos, sin texto con gradiente, sin bordes laterales > 1px, responsive 360 px–1440 px+ y estado estático en `prefers-reduced-motion`). | RF-17, RF-25, RNF-1, RNF-2, RNF-5 |
| `src/components/__tests__/SavingsVisual.test.tsx` | Pruebas de componente para las 3 etapas del flujo solar, ausencia de `%` y términos prohibidos, foco interactivo al mover puntero (`pointerType: "mouse"`), no interferencia en táctil (`pointerType: "touch"`) y modo estático bajo `prefers-reduced-motion`. | RF-17, RF-22, RF-25, RNF-4, RNF-5 |
| `src/app/home.css` | Estilos dedicados de la página de Inicio sobre base blanca luminosa (`#ffffff`), acentos Verde Petróleo (`#0f766e` / `#14b8a6`), portada `min-height: 100svh` con velo ligero localizado únicamente detrás del bloque de texto izquierdo (sin oscurecer el atardecer ni la casa) y respaldo oscuro ante fallo de imagen, compensación `scroll-margin-top` para `#soluciones`, grillas adaptables (360 px, 768–1023 px, >= 1024 px, baja altura), cierre oscuro y `prefers-reduced-motion`. | RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-23, RF-24, RNF-1, RNF-2, RNF-5 |
| `src/lib/__tests__/navbar-logic.test.ts` | Pruebas unitarias de funciones puras de navegación, contraste al scroll y estado activo. | RF-2, RF-6, RF-8, RF-9 |
| `src/lib/__tests__/footer-data.test.ts` | Pruebas unitarias de datos de contacto (`mailto:`, `tel:`), íconos sociales inactivos y `formatCopyrightNotice(hoy)`. | RF-19, RF-20, RF-21 |
| `src/lib/__tests__/home-data.test.ts` | Pruebas unitarias del contenido editorial de Inicio (cifras exactas, 4 filas de soluciones, 3 tarjetas de beneficios, cero términos prohibidos/métricas inventadas). | RF-14, RF-15, RF-16, RF-17, RF-22, RNF-3, RNF-4 |
| `src/components/__tests__/Navbar.test.tsx` | Pruebas de componente para barra fija, submenú `Soluciones` (hover, clic directo, teclado, Escape, clic fuera, cambio de ruta), estado activo por ruta (incluido `/cotizador`) y menú móvil + resize. | RF-1, RF-2, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-24 |
| `src/components/__tests__/Footer.test.tsx` | Pruebas de componente para enlaces, `mailto:`, `tel:+56965919089`, horario, 52 comunas RM, copyright e íconos sociales inactivos sin navegación ni errores. | RF-19, RF-20, RF-21, RF-24 |
| `src/app/__tests__/HomePage.test.tsx` | Pruebas de componente para las 7 secciones en orden, portada limpia con `Explorar` y CTA a `/cotizador`, ausencia de contenido prohibido (empresas/industria, testimonios, estrellas, portafolio, formularios, WhatsApp) y resiliencia ante error de carga de imagen. | RF-11 a RF-19, RF-22, RF-23, RF-24 |

### Archivos existentes a modificar

| Archivo | Cambios concretos | RF / RNF cubiertos |
|---|---|---|
| `package.json` | Añadir `devDependencies` de testing (`vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`), `dependencies` para la visual interactiva (`motion`, `lucide-react`) y scripts `"test": "vitest run"` y `"typecheck": "tsc --noEmit"`. | Infraestructura de tests, RF-17, RF-25, RNF-5 |
| `src/components/Navbar.tsx` | Rediseñar completamente como barra fija flotante en píldora transparente difuminada unificada para todo el sitio (manteniendo prop opcional `variant?: "hero" \| "subpage"` por compatibilidad para no tener que editar `cotizador/page.tsx`). Incorpora adaptación de contraste al scroll, submenú `Soluciones` con clic directo + hover/teclado, botón destacado `Cotizador` en Verde Petróleo y menú móvil colapsable. | RF-1, RF-2, RF-3, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-24, RNF-1, RNF-2, RNF-5 |
| `src/lib/home-data.ts` | Actualizar `HOME_HERO.imageSrc` a `/assets/plates/hero-urban-sunset.jpg` y su texto alternativo descriptivo de la fotografía arquitectónica urbana cercana en perspectiva elevada al atardecer; mantener el catálogo de etapas de `SavingsVisual` libre de `%` y términos prohibidos. | RF-12, RF-17, RF-22, RNF-3, RNF-4 |
| `src/app/page.tsx` | Reemplazar el diseño anterior (tarjetas superpuestas, continuación y grilla de 6 techos) por las 7 secciones definidas sobre base blanca luminosa, portada a pantalla completa con `/assets/plates/hero-urban-sunset.jpg` y velo ligero localizado tras el bloque de texto izquierdo, botón `Explorar` hacia `#soluciones`, `SavingsVisual` interactivo/animado, cierre oscuro (`data-navbar-dark-section="true"`) y `<Footer />`. | RF-11 a RF-19, RF-22, RF-23, RF-24, RF-25 |
| `src/app/globals.css` | Añadir tokens Verde Petróleo (`--accent-teal: #0f766e`, `--accent-teal-bright: #14b8a6`, `--accent-teal-ink: #042f2e`, `--navbar-fixed-clearance: 112px`) manteniendo intactos los tokens usados por `/cotizador`. Ajustar `padding-top` de `.subpage-container` (`120px` escritorio / `104px` móvil) para despejar la barra fija en todas las subpáginas (incluido `/cotizador`). Añadir modificador `.has-site-footer` para que el pie de página cierre a ras del borde inferior en Soluciones, Financiamiento y Nosotros. Limpiar estilos obsoletos exclusivos del hero/cards antiguos sin tocar ninguna clase utilizada por `/cotizador`, `/soluciones`, `/financiamiento` o `/nosotros`. | RF-1, RF-4, RF-11, RNF-1, RNF-2 |
| `src/app/soluciones/page.tsx` | Añadir `<Footer />` al final dentro de `.soluciones-white-shell` (con clase `has-site-footer`) sin alterar el carrusel de paneles ni el diagrama animado de flujo energético. | RF-4, RF-19 |
| `src/app/soluciones/soluciones.css` | Ajustar `min-height` de `.soluciones-hero-split` para convivir limpiamente con el `padding-top` compensado de la barra fija y el pie de página al final. | RF-4, RNF-2 |
| `src/app/financiamiento/page.tsx` | Añadir `<Footer />` al final dentro de `.subpage-shell` (con clase `has-site-footer`) sin alterar las tarjetas ni contenido existente. | RF-4, RF-19 |
| `src/app/nosotros/page.tsx` | Añadir `<Footer />` al final dentro de `.subpage-shell` (con clase `has-site-footer`) sin alterar los pilares ni contenido existente. | RF-4, RF-19 |
| `DESIGN.md` | Actualizar documentación del sistema de diseño reflejando las 3 decisiones aprobadas (Inicio blanco luminoso, acento Verde Petróleo `#0f766e` / `#14b8a6`, barra fija flotante con 3 estados de contraste y pie de página oscuro con datos oficiales en Inicio, Soluciones, Financiamiento y Nosotros). | Coherencia documental |

### Archivos explícitamente NO modificados

- `src/app/cotizador/page.tsx`: **No se edita ninguna línea.** Hereda automáticamente la nueva `Navbar` fija flotante (gracias a mantener compatible `variant="subpage"`) y el nuevo `padding-top` de `.subpage-container` desde `globals.css` (RF-1, RF-4), conservando intactos su calculadora, lógica, datos de contacto actuales y ausencia del nuevo pie de página.
- `src/components/RoofMapPicker.tsx` y `src/app/api/cotizaciones/route.ts`: fuera de alcance, sin cambios.

---

## 2. Funciones puras de lógica

Todas las decisiones deterministas se extraen a funciones puras sin efectos secundarios en `src/lib/` para probarlas primero en rojo y luego en verde:

### `src/lib/navbar-logic.ts` (RF-2, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10)

```ts
export type NavbarSurface = "hero-overlay" | "light-surface" | "dark-surface";
export type NavRouteKey = "inicio" | "soluciones" | "financiamiento" | "nosotros" | "cotizador";

export interface NavbarSurfaceInput {
  pathname: string;
  scrollY: number;
  heroHeight: number;
  navbarBottomOffset?: number; // default 88
  isOverDarkSection: boolean;
}

/**
 * Determina el estado de contraste de la barra fija flotante.
 * - En "/" sobre la portada (scrollY < heroHeight - navbarBottomOffset): "hero-overlay"
 * - Si el área de la barra solapa un bloque oscuro (cierre o footer) o estamos en rutas oscuras
 *   (/cotizador, /financiamiento, /nosotros): "dark-surface"
 * - En "/" tras superar el hero (sobre secciones blancas) o en "/soluciones" sobre fondo blanco: "light-surface"
 */
export function resolveNavbarSurface(input: NavbarSurfaceInput): NavbarSurface;

/**
 * Resuelve qué sección debe marcarse como activa según el pathname actual.
 * Garantiza que en "/cotizador" solo el botón Cotizador reciba estado activo,
 * y en "/soluciones" se marque "soluciones".
 */
export function getActiveNavKey(pathname: string | null | undefined): NavRouteKey | null;

/**
 * Indica si un cambio de ancho cruzó el umbral entre móvil (< 900px) y escritorio (>= 900px)
 * para cerrar automáticamente submenús/menú móvil y evitar estados descuadrados (RF-9).
 */
export function didCrossViewportBreakpoint(
  previousWidth: number,
  nextWidth: number,
  breakpoint?: number // default 900
): boolean;

/**
 * Calcula la posición vertical de destino para el botón "Explorar" compensando la altura
 * de la barra fija flotante y un respiro editorial (RF-13).
 */
export function computeCompensatedScrollTop(
  sectionTopInDocument: number,
  navbarOffsetPx?: number // default 104
): number;
```

### `src/lib/footer-data.ts` (RF-19, RF-20, RF-21)

```ts
/**
 * Construye el enlace tel: normalizando espacios y manteniendo el prefijo +56.
 * Ej: "+569 65919089" -> "tel:+56965919089"
 */
export function buildTelHref(displayPhone: string): string;

/**
 * Construye el enlace mailto: limpio.
 * Ej: "gmromanivan@gmail.com" -> "mailto:gmromanivan@gmail.com"
 */
export function buildMailtoHref(email: string): string;

/**
 * Genera el aviso legal usando "hoy" (Date) como parámetro explícito para determinismo en tests.
 */
export function formatCopyrightNotice(hoy: Date): string;
```

### `src/lib/home-data.ts` (RF-14, RF-15, RF-16, RF-17, RF-22, RNF-3, RNF-4)

```ts
/**
 * Reúne en un solo arreglo los textos visibles de Inicio para validar en tests
 * la ausencia de términos prohibidos (industrial, empresas, WhatsApp, testimonios,
 * reseñas, portafolio o porcentajes de ahorro inventados).
 */
export function collectHomeCopyStrings(): string[];
```

### `src/components/SpotlightCard.tsx` — helper puro de foco (RF-25, RNF-5)

```ts
/**
 * Calcula las coordenadas locales (x, y) dentro de la tarjeta para el foco radial.
 * Retorna null si el puntero es táctil o el efecto está deshabilitado por movimiento reducido.
 */
export function computeSpotlightCoords(input: {
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
  pointerType: string;
  reducedMotion: boolean;
}): { x: number; y: number } | null;
```

---

## 3. Algoritmos en pseudocódigo

### A. Adaptación de contraste de la barra fija al hacer scroll (RF-2, RF-3)

```text
FUNCION actualizarSuperficieNavbar(pathname):
  scrollY = window.scrollY
  heroEl = document.querySelector("[data-navbar-hero]")
  heroHeight = heroEl ? heroEl.getBoundingClientRect().height : 0
  navBottom = 88

  darkSections = document.querySelectorAll("[data-navbar-dark-section]")
  isOverDarkSection = FALSO
  PARA CADA seccion EN darkSections:
    rect = seccion.getBoundingClientRect()
    SI rect.top <= navBottom Y rect.bottom >= 16:
      isOverDarkSection = VERDADERO
      ROMPER

  nuevaSuperficie = resolveNavbarSurface({
    pathname,
    scrollY,
    heroHeight,
    navbarBottomOffset: navBottom,
    isOverDarkSection
  })
  establecerEstadoSuperficie(nuevaSuperficie)
```

- Se ejecuta al montar, al cambiar `pathname`, en `scroll` (con `passive: true` y sincronizado vía `requestAnimationFrame` si corresponde) y en `resize`.

### B. Gestión de submenú `Soluciones` y menú móvil (RF-7, RF-8, RF-9, RF-10, RF-24)

```text
ESTADOS:
  isSolutionsOpen: booleano = FALSO
  isMobileMenuOpen: booleano = FALSO
  ultimoAncho: numero = window.innerWidth

EVENTOS ESCRITORIO:
  AL mouseEnter en contenedor Soluciones -> isSolutionsOpen = VERDADERO
  AL mouseLeave en contenedor Soluciones -> isSolutionsOpen = FALSO
  AL clic en enlace "Soluciones" -> cerrarMenus(); navegar a "/soluciones"
  AL clic o Enter/Espacio en botón indicador/toggle teclado de Soluciones -> alternar isSolutionsOpen
  AL seleccionar "On-Grid" | "Off-Grid" | "Híbrido" -> cerrarMenus(); navegar a "/soluciones"

EVENTOS GLOBALES DE CIERRE Y REAJUSTE:
  AL cambiar pathname -> cerrarMenus()
  AL clic en enlace que apunta al pathname actual -> cerrarMenus()
  AL clic fuera de headerRef -> cerrarMenus()
  AL presionar tecla "Escape" -> cerrarMenus() y devolver foco al disparador correspondiente
  AL resize de ventana:
    SI didCrossViewportBreakpoint(ultimoAncho, window.innerWidth, 900):
      cerrarMenus()
    ultimoAncho = window.innerWidth
```

### C. Desplazamiento compensado del botón `Explorar` (RF-13, RNF-5)

```text
AL activar botón "Explorar":
  objetivo = document.getElementById("soluciones")
  SI objetivo NO existe -> retornar
  prefiereMovimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  topDestino = computeCompensatedScrollTop(
    objetivo.getBoundingClientRect().top + window.scrollY,
    104
  )
  window.scrollTo({
    top: topDestino,
    behavior: prefiereMovimientoReducido ? "auto" : "smooth"
  })
  // Además el enlace mantiene href="#soluciones" y la sección tiene scroll-margin-top: 104px
  // como mejora progresiva.
```

### D. Iluminación interactiva y flujo animado en `SavingsVisual` (RF-17, RF-25, RNF-5)

```text
ESTADOS:
  prefersReducedMotion = useReducedMotion() // de motion/react
  activeStageIndex: numero | null = null

AL pointerMove en SpotlightCard(evento):
  coords = computeSpotlightCoords({
    clientX: evento.clientX,
    clientY: evento.clientY,
    rectLeft: cardRef.getBoundingClientRect().left,
    rectTop: cardRef.getBoundingClientRect().top,
    pointerType: evento.pointerType,
    reducedMotion: Boolean(prefersReducedMotion)
  })
  SI coords ES null -> retornar (no interfiere con touch ni movimiento reducido)
  actualizar "--mouse-x" = coords.x + "px", "--mouse-y" = coords.y + "px"

RENDERIZADO DE HACES DE ENERGÍA (Etapa 1 -> Etapa 2 -> Etapa 3):
  SI prefersReducedMotion ES VERDADERO:
    mostrar conectores estáticos con contraste limpio y data-reduced-motion="true"
  SINO:
    animar pulso continuo de energía con motion (repeat: Infinity, ease: "linear")
    y resaltar suavemente la etapa bajo puntero o foco de teclado
```

---

## 4. Interfaz, componentes y tokens de diseño

### Paleta y verificación WCAG AA (RNF-1)

| Token / Superficie | Color | Uso | Contraste verificado |
|---|---|---|---|
| `--home-bg` | `#ffffff` | Fondo principal luminoso de Inicio | Base |
| `--home-surface-soft` | `#f8fafc` | Superficie secundaria sutil (tarjetas de beneficios / esquema) | > 14:1 con `#0f172a` |
| `--home-ink` | `#0f172a` | Títulos y texto principal sobre fondo blanco | **17.4:1** sobre `#ffffff` |
| `--home-ink-muted` | `#475569` | Bajadas y descripciones sobre fondo blanco | **7.58:1** sobre `#ffffff` |
| `--accent-teal` | `#0f766e` | Botones principales (`Cotizador`, `Cotizar mi casa`), texto de enlace activo en fondo claro | **5.47:1** con `#ffffff` (texto blanco sobre botón o texto teal sobre blanco) |
| `--accent-teal-bright` | `#14b8a6` | Interacción hover en botones (emparejado con texto `#042f2e`), texto/subrayado activo sobre fondos oscuros y foco visible | **5.86:1** con `#042f2e` en botones; **6.86:1** sobre `#161925` / `#0f141f` |
| `--home-dark-band` | `#161925` | Bloque de cierre final oscuro en Inicio | **15.8:1** con `#f8fafc` |
| `--footer-bg` | `#0f141f` | Fondo oscuro del pie de página | **17.1:1** con `#f8fafc`; **10.9:1** con `#cbd5e1` |

> **Nota crítica de contraste:** Dado que texto blanco `#ffffff` sobre `#14b8a6` solo logra `2.49:1` (por debajo de AA), los botones principales usan fondo `#0f766e` + texto `#ffffff` (`5.47:1`) en reposo, y en hover pasan a fondo `#14b8a6` + texto oscuro `#042f2e` (`5.86:1`), cumpliendo WCAG AA `>= 4.5:1` en ambos estados y preservando exactamente los dos tonos aprobados por el usuario.

### Barra fija flotante (`Navbar.tsx` + `navbar.css`) — RF-1 a RF-10

- Posición `position: fixed; top: 16px; left: 50%; transform: translateX(-50%); width: min(1160px, calc(100% - 24px)); z-index: 100;`.
- Forma píldora redondeada (`border-radius: 999px`) con `backdrop-filter: blur(18px) saturate(145%)` y respaldo `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` con opacidad alta (`0.95` / `0.96`).
- Escritorio (`>= 900px`): Marca (`brand-icon.png` + `Solar Wave`) a la izquierda · Enlaces centrados (`Inicio`, `Soluciones` con chevron + submenú `On-Grid`, `Off-Grid`, `Híbrido`, `Financiamiento`, `Nosotros`) · Botón destacado `Cotizador ↗` en Verde Petróleo a la derecha.
- Móvil (`< 900px`, validado hasta `360px`): una sola fila compacta con Marca (tipografía escalada), botón `Cotizador` siempre visible y botón hamburguesa/cierre (`aria-expanded`, `aria-controls`). Al abrirse, despliega un panel flotante redondeado debajo de la píldora con `Inicio`, `Soluciones` + sublista directa (`On-Grid`, `Off-Grid`, `Híbrido`), `Financiamiento` y `Nosotros`.
- En `/cotizador`, el botón `Cotizador` exhibe borde/anillo luminoso activo (`aria-current="page"`) y ningún otro enlace se marca activo.

### Estructura de las 7 secciones de Inicio (`page.tsx` + `home.css`) — RF-11 a RF-25

1. **Portada a pantalla completa luminosa (`data-navbar-hero="true"`):** `min-height: 100svh`, fondo de respaldo `#111827` (RF-23), `<img src="/assets/plates/hero-urban-sunset.jpg" ... />` con `object-fit: cover` (fotografía arquitectónica urbana cercana en perspectiva elevada que resalta los paneles solares al atardecer). En lugar de un velo oscuro global, `.home-hero-veil` aplica un **velo ligero localizado exclusivamente tras la columna izquierda de texto** (`linear-gradient(96deg, rgba(11, 18, 28, 0.72) 0%, rgba(11, 18, 28, 0.48) 38%, rgba(11, 18, 28, 0.14) 56%, transparent 72%)` en escritorio y un degradado localizado sobre la zona de texto en móvil `< 768px`), conservando luminosos el atardecer y la vivienda mientras asegura contraste WCAG 2.1 AA en el título, bajada y botones. `padding-top: clamp(112px, 14vh, 148px)`. Sin tarjetas, sin reseñas, sin estrellas.
2. **Propósito y trayectoria:** 2 columnas (`1.2fr 1fr` en escritorio, 1 columna en `< 900px`), descripción 100 % residencial + grilla de 3 métricas reales (`+5` años de experiencia, `+100` instalaciones, `52` comunas · Región Metropolitana) en `tabular-nums`.
3. **Soluciones (`id="soluciones"`):** `scroll-margin-top: 104px`, encabezado y lista vertical de 4 filas anchas (`<Link>`) con separadores limpios, título, descripción residencial concisa y flecha direccional: `On-Grid` (`/soluciones`), `Off-Grid` (`/soluciones`), `Híbrido` (`/soluciones`) y `Financiamiento` (`/financiamiento`).
4. **Tecnología y beneficios:** encabezado + grilla de 3 tarjetas (`repeat(3, 1fr)` en `>= 1024px`, 2/1 columnas en tableta/móvil) cubriendo los 3 pilares: alto rendimiento solar residencial, integración estética invisible respetando la arquitectura del techo y energía limpia con ahorro real en CLP.
5. **Propuesta de ahorro:** 2 columnas (`1fr 1fr` escritorio, apiladas móvil): narrativa de ahorro residencial y cotización transparente en CLP + botón `Ir al Cotizador` (`/cotizador`) a la izquierda; `<SavingsVisual />` interactivo y animado (`motion/react` + `lucide-react` + `SpotlightCard` estilo React Bits) a la derecha con 3 etapas conectadas (`Radiación solar` → `Paneles en tu techo` → `Medidor y ahorro en CLP`) en paleta Verde Petróleo (`#0f766e`, `#14b8a6`, `#042f2e`, `#f0fdfa`, `#161925`), sin porcentajes ni cifras inventadas, sin kickers en mayúsculas sobre títulos, sin texto con gradiente, sin bordes laterales > 1px y sin emojis.
6. **Cierre / CTA final (`data-navbar-dark-section="true"`):** banda destacada de ancho completo o contenedor oscuro (`#161925`), texto centrado invitando a calcular la estimación en línea en CLP y botón en Verde Petróleo hacia `/cotizador`.
7. **Pie de página (`<Footer />`, `data-navbar-dark-section="true"`):** fondo oscuro `#0f141f`, columnas para marca + cobertura (`52 comunas · Región Metropolitana`), enlaces de navegación, contacto oficial accionable (`mailto:`, `tel:+56965919089`, horario `Lunes a Viernes de 9:00 a 18:00 hrs`), barra inferior con aviso legal (`formatCopyrightNotice(new Date())`) y 3 íconos sociales inactivos (`Instagram`, `LinkedIn`, `Facebook`) con `aria-disabled="true"` y `onClick={(e) => e.preventDefault()}`.

---

## 5. Decisiones técnicas justificadas

1. **Mantener `<Navbar />` montada por página con prop `variant` opcional retrocompatible vs. moverla a `src/app/layout.tsx`:**
   - *Decisión:* Unificar el diseño y comportamiento fijo dentro de `src/components/Navbar.tsx` preservando `variant?: "hero" | "subpage"` sin requerir cambios en `src/app/cotizador/page.tsx`.
   - *Alternativa descartada:* Mover `<Navbar />` a `src/app/layout.tsx` obligaría a editar `src/app/cotizador/page.tsx` para eliminar su llamada `<Navbar variant="subpage" />`, violando la decisión de no tocar la lógica ni el archivo del cotizador.
2. **Adoptar Vitest + Testing Library + jsdom vs. `node:test` puro o solo Playwright:**
   - *Decisión:* Instalar Vitest + `@testing-library/react` + `@testing-library/user-event` + `jsdom` como `devDependencies`.
   - *Alternativa descartada:* `node:test` sin DOM no permite verificar interacciones reales de teclado, `Escape`, `hover`, apertura/cierre de menús ni estructura renderizada de JSX; Playwright requiere levantar navegador/servidor en cada tarea y ralentizaría el ciclo corto de 20-30 min por tarea TDD. Vitest resuelve TS/JSX/`@/*` instantáneamente y se complementa con `tsc --noEmit` y `next build`.
3. **Estilos CSS modulares dedicados (`navbar.css`, `footer.css`, `home.css`, `spotlight-card.css`, `savings-visual.css`) vs. introducir Tailwind CSS:**
   - *Decisión:* Seguir el patrón ya establecido en el repositorio (`globals.css` + `soluciones.css`).
   - *Alternativa descartada:* Instalar Tailwind agregaría configuración y dependencias nuevas ajenas al resto del proyecto y riesgo de colisiones con estilos existentes de `/cotizador` y `/soluciones`.
4. **Nueva fotografía arquitectónica urbana cercana (`hero-urban-sunset.jpg`) + velo ligero localizado tras texto izquierdo vs. reutilizar `hero-bg.png` con velo oscuro global:**
   - *Decisión:* Incorporar el asset aprobado `public/assets/plates/hero-urban-sunset.jpg` y restringir `.home-hero-veil` a un degradado ligero detrás de la columna de texto izquierda.
   - *Alternativa descartada:* Mantener `hero-bg.png` con doble velo oscuro conservaba parches difuminados visibles y apagaba la luminosidad del atardecer.
5. **Componente interactivo `SavingsVisual` (`motion` + `lucide-react` + `SpotlightCard` patrón React Bits en Plain CSS) vs. SVG estático anterior o instalar paquetes externos de UI:**
   - *Decisión:* Instalar únicamente `motion` y `lucide-react`, e implementar `SpotlightCard` como código fuente modular en Plain CSS (patrón React Bits), respetando `useReducedMotion()` e ignorando eventos táctiles en el foco radial.
   - *Alternativa descartada:* El SVG estático anterior no transmitía dinamismo ni interacción; por otro lado, usar librerías pesadas de componentes con Tailwind rompería la arquitectura CSS modular del proyecto.
6. **Contraste de botón hover en `#14b8a6` con texto `#042f2e` vs. texto blanco sobre `#14b8a6`:**
   - *Decisión:* Emparejar `#0f766e` con `#ffffff` (`5.47:1`) en reposo y `#14b8a6` con `#042f2e` (`5.86:1`) en hover.
   - *Alternativa descartada:* Texto blanco sobre `#14b8a6` solo obtiene `2.49:1`, incumpliendo RNF-1 (WCAG 2.1 AA).

---

## 6. Estrategia de tests coherente con el stack

1. **Pruebas unitarias puras (`npm test` -> Vitest):**
   - `navbar-logic.test.ts`: cubre los 3 contextos de `resolveNavbarSurface`, `getActiveNavKey` para las 5 rutas (incluido `/cotizador` y `/soluciones`), `didCrossViewportBreakpoint` y `computeCompensatedScrollTop`.
   - `footer-data.test.ts`: cubre `buildMailtoHref`, `buildTelHref` (`+569 65919089` → `tel:+56965919089`), metadatos de íconos sociales inactivos y `formatCopyrightNotice(new Date("2026-05-01T12:00:00Z"))`.
   - `home-data.test.ts`: valida `HOME_HERO.imageSrc === "/assets/plates/hero-urban-sunset.jpg"`, exactamente 3 métricas (`+5`, `+100`, `52`), 4 filas de soluciones (`On-Grid`, `Off-Grid`, `Híbrido`, `Financiamiento`), 3 tarjetas de beneficios y ausencia total de palabras prohibidas (`industrial`, `empresas`, `whatsapp`, `testimonio`, `reseña`, `portafolio`, `%`).
2. **Pruebas de componentes e interacción (`npm test` -> Vitest + Testing Library + userEvent):**
   - `Navbar.test.tsx`: verifica forma fija, enlaces de escritorio, botón `Cotizador`, estado activo en cada ruta (mock de `usePathname`), hover/teclado en `Soluciones`, clic directo a `/soluciones`, cierre por `Escape`, clic fuera, cambio de ruta y resize entre 375 px y 1280 px, y estructura del menú móvil.
   - `Footer.test.tsx`: verifica cobertura `52 comunas`, 5 enlaces, `mailto:gmromanivan@gmail.com`, `tel:+56965919089`, horario `Lunes a Viernes de 9:00 a 18:00 hrs`, aviso legal e íconos sociales inactivos (`aria-disabled="true"` sin `href` ni error al clicar).
   - `SavingsVisual.test.tsx`: verifica el helper `computeSpotlightCoords`, las 3 etapas del flujo (`Radiación solar`, `Paneles en tu techo`, `Medidor y ahorro en CLP`), ausencia de `%` y términos prohibidos, actualización de `--mouse-x`/`--mouse-y` ante movimiento de puntero (`pointerType: "mouse"`), no interferencia ante `pointerType: "touch"` y estado estático `data-reduced-motion="true"` cuando `prefers-reduced-motion: reduce` está activo.
   - `HomePage.test.tsx`: verifica el orden de las 7 secciones, imagen de portada `/assets/plates/hero-urban-sunset.jpg` sin tarjetas superpuestas ni estrellas, botones `Cotizar mi casa` y `Explorar` (scroll compensado y respeto de `prefers-reduced-motion`), `SavingsVisual` interactivo, ausencia de formularios/WhatsApp/empresas/testimonios y resiliencia si falla la carga de la imagen (`fireEvent.error`).
3. **Verificación de tipos y compilación de producción:**
   - `npm run typecheck` (`tsc --noEmit`) y `npm run build` (`next build`) al cierre, validando que `/`, `/cotizador`, `/soluciones`, `/financiamiento` y `/nosotros` compilan sin errores ni advertencias de tipos.
4. **Flujo TDD por tarea:** En cada tarea (T2–T7 y tareas de cambio T9–T10), el implementador escribirá o actualizará primero los tests de los RF asignados (verificando fallo en rojo), implementará el código mínimo necesario y verificará toda la suite en verde antes de marcar la tarea.

---

## 7. Matriz de trazabilidad (RF y RNF)

| Requisito | Cubierto en |
|---|---|
| RF-1 | `Navbar.tsx`, `navbar.css`, `globals.css` (T3, T4) |
| RF-2 | `navbar-logic.ts`, `Navbar.tsx`, `navbar.css` (T2, T3) |
| RF-3 | `navbar.css` (`@supports not (backdrop-filter)`) (T3) |
| RF-4 | `globals.css` (`.subpage-container`), `soluciones.css` (T4) |
| RF-5 | `navbar-logic.ts`, `Navbar.tsx`, `navbar.css` (T2, T3) |
| RF-6 | `navbar-logic.ts`, `Navbar.tsx`, `navbar.css` (T2, T3) |
| RF-7 | `Navbar.tsx`, `navbar.css` (T3) |
| RF-8 | `Navbar.tsx` (T3) |
| RF-9 | `navbar-logic.ts`, `Navbar.tsx` (T2, T3) |
| RF-10 | `Navbar.tsx`, `navbar.css` (T3) |
| RF-11 | `page.tsx`, `home.css`, `globals.css` (T7) |
| RF-12 | `public/assets/plates/hero-urban-sunset.jpg`, `home-data.ts`, `page.tsx`, `home.css` (T6, T7, T9) |
| RF-13 | `navbar-logic.ts`, `page.tsx`, `home.css` (T2, T7) |
| RF-14 | `home-data.ts`, `page.tsx`, `home.css` (T6, T7) |
| RF-15 | `home-data.ts`, `page.tsx`, `home.css` (T6, T7) |
| RF-16 | `home-data.ts`, `page.tsx`, `home.css` (T6, T7) |
| RF-17 | `home-data.ts`, `SpotlightCard.tsx`, `SavingsVisual.tsx`, `savings-visual.css`, `page.tsx` (T6, T7, T10) |
| RF-18 | `home-data.ts`, `page.tsx`, `home.css` (T6, T7) |
| RF-19 | `footer-data.ts`, `Footer.tsx`, `footer.css`, `page.tsx`, `soluciones/page.tsx`, `financiamiento/page.tsx`, `nosotros/page.tsx` (T2, T5, T7) |
| RF-20 | `footer-data.ts`, `Footer.tsx` (T2, T5) |
| RF-21 | `footer-data.ts`, `Footer.tsx`, `footer.css` (T2, T5) |
| RF-22 | `home-data.ts`, `SavingsVisual.tsx`, `page.tsx`, `HomePage.test.tsx`, `SavingsVisual.test.tsx` (T6, T7, T10) |
| RF-23 | `page.tsx`, `home.css`, `HomePage.test.tsx` (T7, T9) |
| RF-24 | `Navbar.tsx`, `navbar.css`, `Footer.tsx`, `footer.css`, `page.tsx`, `home.css`, `SavingsVisual.tsx` (T3, T5, T7, T10) |
| RF-25 | `SpotlightCard.tsx`, `spotlight-card.css`, `SavingsVisual.tsx`, `savings-visual.css`, `SavingsVisual.test.tsx` (T10) |
| RNF-1 | Tokens WCAG AA y velo localizado en `globals.css`, `navbar.css`, `footer.css`, `home.css`, `savings-visual.css` (T3, T5, T7, T8, T9, T10) |
| RNF-2 | Breakpoints 360 px / 768–1023 px / >= 1024 px / baja altura en `navbar.css`, `footer.css`, `home.css`, `savings-visual.css`, `globals.css` (T3, T4, T5, T7, T9, T10) |
| RNF-3 | `home-data.ts`, `footer-data.ts`, `SavingsVisual.tsx` (T2, T6, T10) |
| RNF-4 | `home-data.ts`, `SavingsVisual.tsx`, `home-data.test.ts`, `SavingsVisual.test.tsx` (T6, T10) |
| RNF-5 | `navbar.css`, `home.css`, `page.tsx`, `SpotlightCard.tsx`, `spotlight-card.css`, `SavingsVisual.tsx`, `savings-visual.css` (T3, T7, T10) |
