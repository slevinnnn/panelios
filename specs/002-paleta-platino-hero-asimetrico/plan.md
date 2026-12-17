# Plan Técnico — Spec 002: Paleta global Platino & Aqua Volt y Hero Asimétrico Pro

Basado en `specs/002-paleta-platino-hero-asimetrico/spec.md` (`Estado: aprobada`).
Stack del proyecto: Next.js 15 (App Router), React 19, TypeScript 5.7, Vitest 5 + Testing Library + jsdom y hojas CSS modulares sin frameworks CSS externos.

---

## 1. Archivos y responsabilidades

### Archivos nuevos a crear

| Archivo | Responsabilidad | RF / RNF cubiertos |
|---|---|---|
| `src/lib/palette-audit.ts` | Catálogo puro `RETIRED_LEGACY_HEX_COLORS` (los 21 códigos hexadecimales heredados a retirar) y funciones puras `stripSolucionesEnergyDiagramSvg(source)` y `findRetiredPaletteMatches(source)` para auditar automáticamente la ausencia total de restos cromáticos en todo `src/` respetando la excepción semántica del diagrama SVG de Soluciones. | RF-2, RNF-2 |
| `src/lib/__tests__/palette-audit.test.ts` | Pruebas unitarias de las utilidades de auditoría y prueba de escaneo integral de todos los archivos `.css`, `.ts` y `.tsx` dentro de `src/` (excluyendo `__tests__` y el propio catálogo) para garantizar 0 apariciones de los 21 colores retirados fuera del bloque `<svg>` del diagrama energético en `src/app/soluciones/page.tsx`. | RF-2, RNF-2 |
| `src/app/__tests__/SubpagesPalette.test.tsx` | Pruebas de integración y no regresión funcional/cromática para `/cotizador`, `/soluciones`, `/financiamiento` y `/nosotros` (fórmulas CLP, bloqueos `Departamento`/`Arrendatario` con alerta roja y botón deshabilitado, autonomía Híbrido, `RoofMapPicker`, botón WhatsApp verde `#15803d`, ausencia de `<Footer />` en Cotizador, carrusel y colores semánticos del diagrama en Soluciones, 3 modalidades de Financiamiento y 3 pilares de Nosotros). | RF-1, RF-2, RF-17, RF-18, RF-19, RNF-1, RNF-2, RNF-5 |

### Archivos existentes a modificar

| Archivo | Cambios concretos | RF / RNF cubiertos |
|---|---|---|
| `src/lib/navbar-logic.ts` | Retirar `DARK_ROUTE_KEYS` (`/cotizador`, `/financiamiento`, `/nosotros`), de modo que `resolveNavbarSurface` devuelva `"light-surface"` por defecto en las 4 subpáginas claras y solo cambie a `"dark-surface"` cuando `isOverDarkSection === true` (o `"hero-overlay"` en `/` sobre la portada). | RF-1, RF-5, RF-6 |
| `src/lib/home-data.ts` | Mantener intactos `HOME_HERO.headline` y `HOME_HERO.subcopy` (Spec 001); añadir la constante `HOME_HERO_SOLUTIONS_PANEL` (`heading: "Soluciones residenciales"`, 3 accesos `On-Grid · Red`, `Off-Grid · Batería`, `Híbrido · Respaldo` hacia `/soluciones`) e incorporarla a `collectHomeCopyStrings()`. | RF-9, RF-11, RF-16 |
| `src/app/globals.css` | Reemplazar todos los tokens heredados (parchment, twilight, amber, teal previo) por los tokens oficiales **Platino & Aqua Volt** (`--bg-canvas: #ffffff`, `--bg-platinum-soft: #edf1f4`, `--bg-carbon: #0c1317`, `--bg-carbon-elevated: #142026`, `--border-platinum: #b6c2cc`, `--border-control: #64748b`, `--accent-electric: #0e7490`, `--accent-electric-hover: #155e75`, `--accent-electric-tint: #ecfeff`, `--accent-aqua: #2dd4bf`, `--accent-aqua-hover: #4de3d0`, `--accent-aqua-active: #1fb6a5`, `--ink-on-aqua: #04262b`, `--ink-primary: #0f172a`, `--ink-secondary: #475569`, `--ink-on-dark: #f8fafc`, `--ink-on-dark-muted: #cbd5e1`, `--semantic-error: #dc2626`, `--semantic-error-bg: #fef2f2`, `--semantic-whatsapp: #15803d`, `--semantic-whatsapp-hover: #166534`). Migrar `html`, `body`, `::selection`, `caret-color`, `::-webkit-scrollbar`, `:focus-visible`, `.subpage-shell` (fondo claro `#ffffff`/`#edf1f4`), `.cotizador-card`, `.form-input`, `.form-select`, `.choice-pill`, `.blocker-banner`, `.aesthetic-slider-wrap`, `.contact-sidebar-card`, `.quote-result-ledger`, `.cta-closing-banner`, `.btn-electric`, `.btn-secondary-light` y `.btn-whatsapp`. Acotar `@media (prefers-reduced-motion: reduce)` en `globals.css` para no congelar las animaciones del diagrama ni el carrusel de Soluciones (RNF-4). | RF-1, RF-2, RF-3, RF-4, RF-18, RF-19, RF-20, RNF-1, RNF-2, RNF-4 |
| `src/components/navbar.css` | Actualizar los tres estados (`hero-overlay`, `light-surface`, `dark-surface`) y `@supports not (backdrop-filter)` a Platino & Aqua Volt con **glassmorphism notablemente más transparente y ligero**: `backdrop-filter: blur(20px) saturate(165%)` (y `160%`), borde `1px solid #b6c2cc`, brillo interior superior blanco (`inset 0 1px 0 rgba(255, 255, 255, 0.28)` en `hero-overlay`), fondos translúcidos ligeros (`rgba(12, 19, 23, 0.28)` en `hero-overlay` con `text-shadow` sutil sobre fotografía, `rgba(255, 255, 255, 0.58)` en `light-surface` y `rgba(12, 19, 23, 0.44)` en `dark-surface`), respaldo sólido/alta opacidad en `@supports not`, enlace activo `#2dd4bf` y botón `Cotizador` en `#2dd4bf` + tinta `#04262b` (`#4de3d0` hover / `#1fb6a5` active) sobre portada y oscuro, y texto `#0f172a`, activo `#0e7490` y botón `Cotizador` en `#0e7490` + `#ffffff` (`#155e75` hover/active) sobre superficie clara. Foco visible `#0e7490` (claro) y `#2dd4bf` (oscuro). | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-12, RF-20, RNF-1, RNF-2, RNF-3, RNF-4 |
| `src/components/footer.css` | Migrar el pie de página oscuro a fondo carbono `#0c1317`, línea superior `1px solid #b6c2cc` con línea/acento eléctrico `#0e7490` / `#2dd4bf`, insignia de cobertura en `#142026` con borde `#b6c2cc` y punto/texto `#2dd4bf`, tintas `#f8fafc` / `#cbd5e1` y foco visible `#2dd4bf`. | RF-1, RF-2, RF-3, RF-4, RF-7, RF-20, RNF-1, RNF-2 |
| `src/components/SpotlightCard.tsx` y `src/components/spotlight-card.css` | Cambiar el foco radial por defecto de `rgba(20, 184, 166, 0.22)` / `rgba(15, 118, 110, 0.08)` a Aqua Volt `rgba(45, 212, 191, 0.22)` y Eléctrico `rgba(14, 116, 144, 0.08)`. | RF-2, RF-15, RNF-2 |
| `src/components/SavingsVisual.tsx` y `src/components/savings-visual.css` | Migrar el módulo oscuro interactivo de `Propuesta de ahorro` a superficie carbono `#0c1317` / `#142026`, borde metálico `1px solid #b6c2cc` + línea interior superior `1px` blanca semitransparente, insignia `Estimación en CLP` en `#ecfeff` con tinta `#04262b` y borde `#2dd4bf`, haces/íconos/barra de progreso y foco en `#2dd4bf` (con `#04262b` en el ícono activo), actualizando el prop `spotlightColor` a `rgba(45, 212, 191, 0.22)`. | RF-1, RF-2, RF-3, RF-4, RF-15, RF-20, RNF-1, RNF-2, RNF-4 |
| `src/app/page.tsx` | Implementar la composición Hero `Asimétrico Pro` dentro de `.home-hero-inner`: conservar exactamente titular y bajada de Spec 001, renderizar flecha decorativa `<span aria-hidden="true">↗</span>` en `Cotizar mi casa`, y agregar la columna inferior derecha `<aside className="home-hero-panel" aria-labelledby="home-hero-panel-heading">` con el encabezado `Soluciones residenciales` y las 3 filas `<Link href="/soluciones">` (`On-Grid · Red`, `Off-Grid · Batería`, `Híbrido · Respaldo`) con `<span aria-hidden="true">↗</span>`. | RF-8, RF-9, RF-10, RF-11, RF-13, RF-15, RF-16, RF-20 |
| `src/app/home.css` | Migrar las 7 secciones de Inicio a Platino & Aqua Volt (`#ffffff`, `#edf1f4`, `#0c1317`, `#142026`, `#b6c2cc`, `#0e7490`, `#155e75`, `#2dd4bf`, `#4de3d0`, `#1fb6a5`, `#04262b`, `#ecfeff`); maquetar la grilla asimétrica del Hero (`>= 1024px`), panel translúcido carbono con borde platino `1px` + línea interior superior `1px` blanca semitransparente + respaldo `@supports not (backdrop-filter)`, filas táctiles `min-height: 44px`, apilamiento limpio en tableta (`768–1023px`), móvil vertical (`360×640`) con velo vertical AA y pantallas de baja altura u orientación horizontal. | RF-1 a RF-4, RF-8 a RF-16, RF-20, RNF-1 a RNF-4 |
| `src/app/soluciones/page.tsx` | Reemplazar únicamente los estilos inline heredados fuera del `<svg>` del diagrama (ficha de panel y 3 tarjetas seleccionables: `#d8cfc4` → `#cbd5e1`, `#f6efe6` → `#f8fafc`, `#f3a46b` → `#2dd4bf`, borde divisorio cálido → platino). **No tocar ni una sola línea de la máquina de estados, el carrusel de 15 s ni el `<svg>` del diagrama energético (líneas 588–1476).** | RF-1, RF-2, RF-17, RNF-2, RNF-5 |
| `src/app/soluciones/soluciones.css` | Migrar las reglas de fachada de Soluciones a Platino & Aqua Volt: título `#0f172a`, flechas laterales del carrusel sobre claro con borde interactivo `#64748b` / `#0e7490` (`>= 3:1`) y hover `#0e7490` + `#ffffff`, `.panel-showcase-stage` y `.solution-selectable-card` en carbono `#0c1317` / `#142026` con borde `1px solid #b6c2cc` + línea superior interna luminosa de `1px` y estado `.is-selected` en `#2dd4bf`, `.solution-selectable-card .form-section-title` en `#f8fafc`, y contenedor `.flow-diagram-section` con borde `#b6c2cc` y título `#0f172a`. Conservar intactas todas las `@keyframes` y reglas de animación del diagrama. | RF-1, RF-2, RF-3, RF-4, RF-17, RF-20, RNF-1, RNF-2, RNF-4, RNF-5 |
| `src/app/cotizador/page.tsx` | Reemplazar únicamente los estilos inline y clases heredadas (`.btn-amber` → `.btn-electric`, botón de WhatsApp → `.btn-whatsapp`, botón de correo → `.btn-secondary-light`, recuadro condicional Híbrido → `.hybrid-autonomy-box` en `#ecfeff` + `#0e7490`, textos `#dfd6cd`/`#cfc4b8`/`#e6dcd2`/`#f8efe6`/`#d8cfc4`/`#f3a46b` → clases/variables de tinta oscura `#0f172a`/`#475569` y acento `#0e7490`, checkbox `accentColor` → `#0e7490`). **Preservar 100 % intactos todos los estados, fórmulas, validaciones, bloqueos, textos, envío API y ausencia de `<Footer />`.** | RF-1, RF-2, RF-3, RF-4, RF-18, RF-20, RNF-1, RNF-2, RNF-5 |
| `src/components/RoofMapPicker.tsx` | Reemplazar todos los trazos cálidos/ámbar heredados del mapa aéreo (`#ca6829`, `#e87a2e`, `#f3a46b`, `#161925`, `#f8efe6`, `#dfd6cd`, `#2d2624`, `#5d4940`, etc.) por carbono `#0c1317` / `#142026`, grilla y techos en pizarra/platino `#64748b` / `#b6c2cc`, techo destacado, pin, etiqueta (`#2dd4bf` + tinta `#04262b`) y coordenadas en Aqua Volt `#2dd4bf`, y controles de zoom en carbono con borde `#b6c2cc` y texto `#f8fafc`. Preservar intacta la lógica de clic, teclado, zoom y cálculo de coordenadas. | RF-1, RF-2, RF-3, RF-18, RNF-1, RNF-2, RNF-5 |
| `src/app/financiamiento/page.tsx` | Eliminar estilos inline cálidos (`#dfd6cd`, `#f8efe6`, `#d8cfc4`) y sustituir `.btn-amber` por `.btn-electric`, heredando base clara `#ffffff`/`#edf1f4`, tarjetas claras con borde `1px` `#b6c2cc`, bloque de cierre sobre `#edf1f4` y `<Footer />` oscuro. Preservar todos los textos y enlaces. | RF-1, RF-2, RF-3, RF-4, RF-19, RF-20, RNF-1, RNF-2, RNF-5 |
| `src/app/nosotros/page.tsx` | Eliminar estilos inline cálidos (`#dfd6cd`, `#f8efe6`, `#d8cfc4`) y sustituir `.btn-amber` por `.btn-electric`, heredando base clara `#ffffff`/`#edf1f4`, tarjetas claras con borde `1px` `#b6c2cc`, bloque de cierre sobre `#edf1f4` y `<Footer />` oscuro. Preservar todos los textos y enlaces. | RF-1, RF-2, RF-3, RF-4, RF-19, RF-20, RNF-1, RNF-2, RNF-5 |
| `src/lib/__tests__/navbar-logic.test.ts`, `src/lib/__tests__/home-data.test.ts`, `src/components/__tests__/Navbar.test.tsx`, `src/components/__tests__/Footer.test.tsx`, `src/components/__tests__/SavingsVisual.test.tsx`, `src/app/__tests__/HomePage.test.tsx` | Actualizar aserciones de colores previos (Verde Petróleo / Twilight) a **Platino & Aqua Volt**, actualizar expectativas de `resolveNavbarSurface` (`light-surface` por defecto en `/cotizador`, `/financiamiento`, `/nosotros`) y añadir aserciones del nuevo Hero `Asimétrico Pro` (11 enlaces interactivos en `main`, panel `Soluciones residenciales`, altura táctil `44px`, flechas `aria-hidden="true"`, velo vertical móvil y respaldo `@supports not`). | RF-1 a RF-20, RNF-1 a RNF-5 |
| `DESIGN.md` | Actualizar el sistema de diseño oficial de Solar Wave a la paleta **Platino & Aqua Volt**, arquitectura unificada sobre fondo claro en las 5 páginas, los 6 módulos oscuros de contraste, reglas WCAG AA de bordes interactivos (`#64748b`/`#0e7490`) vs. decorativos (`#b6c2cc`) y la composición Hero `Asimétrico Pro`. | Coherencia documental |

### Archivos explícitamente NO modificados

- `src/app/api/cotizaciones/route.ts`: fuera de alcance, sin cambios.
- `src/components/Navbar.tsx`: conserva exactamente su estructura JSX, accesibilidad y algoritmo de detección `[data-navbar-hero]` / `[data-navbar-dark-section]`; el cambio de superficie por defecto en subpáginas fluye automáticamente desde `src/lib/navbar-logic.ts` y los estilos desde `src/components/navbar.css`.
- `src/components/Footer.tsx` y `src/lib/footer-data.ts`: su estructura y función pura `formatCopyrightNotice(hoy: Date)` siguen vigentes y sin cambios.
- `public/assets/plates/hero-urban-sunset.jpg` y assets de paneles: sin cambios.

---

## 2. Funciones puras de lógica

### A. `src/lib/navbar-logic.ts` (RF-5, RF-6)

```ts
/**
 * Determina el estado de contraste de la barra fija flotante sobre la arquitectura unificada
 * de 5 páginas claras:
 * - Si solapa un bloque oscuro ([data-navbar-dark-section], p. ej. #cierre o Footer): "dark-surface"
 * - Si está en "/" y scrollY < heroHeight - navbarBottomOffset: "hero-overlay"
 * - En cualquier otro caso (secciones claras de "/" y estado por defecto de /soluciones,
 *   /cotizador, /financiamiento y /nosotros): "light-surface"
 */
export function resolveNavbarSurface(input: NavbarSurfaceInput): NavbarSurface {
  const {
    pathname,
    scrollY,
    heroHeight,
    navbarBottomOffset = DEFAULT_NAVBAR_BOTTOM_OFFSET_PX,
    isOverDarkSection,
  } = input;

  if (isOverDarkSection) {
    return "dark-surface";
  }

  const activeKey = getActiveNavKey(pathname);
  if (activeKey === "inicio" && scrollY < heroHeight - navbarBottomOffset) {
    return "hero-overlay";
  }

  return "light-surface";
}
```

### B. `src/lib/home-data.ts` (RF-9, RF-11, RF-16)

```ts
export interface HomeHeroSolutionShortcut {
  id: "on-grid" | "off-grid" | "hibrido";
  label: string;
  href: "/soluciones";
}

export const HOME_HERO_SOLUTIONS_PANEL: {
  readonly heading: string;
  readonly items: readonly HomeHeroSolutionShortcut[];
};

// collectHomeCopyStrings() añade HOME_HERO_SOLUTIONS_PANEL.heading y los labels de sus 3 filas
// para que findForbiddenHomeTerms() valide también todo el texto del panel derecho del Hero.
```

### C. `src/lib/palette-audit.ts` (RF-2, RNF-2)

```ts
export const RETIRED_LEGACY_HEX_COLORS = [
  "#ca6829", "#e87a2e", "#f3a46b", "#dda07f",
  "#0f766e", "#14b8a6", "#042f2e", "#5eead4", "#f0fdfa",
  "#f7f2ea", "#efe7da", "#161925", "#1f2333", "#262b3d",
  "#f8efe6", "#f6efe6", "#d8cfc4", "#18171b", "#5a524c",
  "#111827", "#0f141f",
] as const;

/**
 * Elimina únicamente el bloque <svg> del diagrama energético animado de Soluciones
 * (excepción semántica documentada en Spec 002) antes de ejecutar la auditoría de paleta.
 */
export function stripSolucionesEnergyDiagramSvg(source: string): string;

/**
 * Busca coincidencias insensibles a mayúsculas de cualquiera de los 21 colores retirados
 * (en formato hexadecimal completo #xxxxxx o equivalentes rgb/rgba exactos para los acentos
 * retirados ámbar y verde petróleo) y devuelve la lista deduplicada de hallazgos.
 */
export function findRetiredPaletteMatches(source: string): string[];
```

> Nota: `formatCopyrightNotice(hoy: Date)` en `src/lib/footer-data.ts` conserva la fecha `hoy` como parámetro explícito sin cambios.

---

## 3. Algoritmos en pseudocódigo

### A. Resolución de contraste de barra fija sobre 5 páginas claras (RF-5, RF-6)

```text
FUNCION actualizarSuperficieNavbar(pathname):
  scrollY = window.scrollY
  heroEl = document.querySelector("[data-navbar-hero]")
  heroHeight = heroEl ? heroEl.getBoundingClientRect().height : 0
  navBottom = 88

  isOverDarkSection = FALSO
  PARA CADA seccion EN document.querySelectorAll("[data-navbar-dark-section]"):
    rect = seccion.getBoundingClientRect()
    SI rect.top <= navBottom Y rect.bottom >= 16:
      isOverDarkSection = VERDADERO
      ROMPER

  superficie = resolveNavbarSurface({
    pathname,
    scrollY,
    heroHeight,
    navbarBottomOffset: navBottom,
    isOverDarkSection
  })
  // En /cotizador (sin Footer) -> siempre "light-surface"
  // En /soluciones, /financiamiento, /nosotros -> "light-surface" y cambia a "dark-surface" al llegar a Footer
  // En / -> "hero-overlay" en portada -> "light-surface" en secciones 2-5 -> "dark-surface" en #cierre y Footer
  establecerSuperficie(superficie)
```

### B. Auditoría automatizada de cero restos cromáticos (RF-2, RNF-2)

```text
FUNCION auditarPaletaEnCodigoFuente(raizSrc):
  archivos = recolectarArchivos(raizSrc, extensiones=[".css", ".ts", ".tsx"])
  hallazgos = []

  PARA CADA archivo EN archivos:
    SI archivo está en "__tests__" O archivo termina en "palette-audit.ts":
      CONTINUAR

    contenido = leerTexto(archivo)
    SI archivo termina en "src/app/soluciones/page.tsx":
      contenido = stripSolucionesEnergyDiagramSvg(contenido)

    coincidencias = findRetiredPaletteMatches(contenido)
    SI coincidencias.length > 0:
      hallazgos.agregar({ archivo, coincidencias })

  RETORNAR hallazgos // El test exige hallazgos === []
```

---

## 4. Interfaz, contratos de tokens CSS y componentes

### Matriz de tokens Platino & Aqua Volt (`src/app/globals.css`) — RF-1 a RF-4, RNF-1

| Token CSS | Valor | Uso exacto | Contraste WCAG 2.1 AA |
|---|---|---|---|
| `--bg-canvas` | `#ffffff` | Fondo base claro de las 5 páginas | Base |
| `--bg-platinum-soft` | `#edf1f4` | Banda suave de beneficios, tarjetas de métricas, bloque de cierre claro (`Financiamiento`/`Nosotros`) y estado deshabilitado | `15,5:1` con `#0f172a`; `6,7:1` con `#475569` |
| `--bg-carbon` | `#0c1317` | Los 6 módulos oscuros de contraste (cierre Inicio, Footer, barra sobre oscuro/portada, panel Hero, tarjetas de Soluciones, mapa de techo) | `17,8:1` con `#f8fafc`; `12,4:1` con `#cbd5e1` |
| `--bg-carbon-elevated` | `#142026` | Tarjetas/cajas internas elevadas sobre carbono oscuro | `15,4:1` con `#f8fafc`; `10,7:1` con `#cbd5e1` |
| `--border-platinum` | `#b6c2cc` | Borde decorativo `1 px` de tarjetas, contenedores, paneles y barra flotante (NO como único borde de controles sobre claro) | Decorativo + línea interna `1px` `rgba(255,255,255,0.16)` en módulos oscuros |
| `--border-control` | `#64748b` | Borde en reposo de campos, selectores, píldoras y botones secundarios sobre fondo claro | `4,76:1` sobre `#ffffff`; `4,2:1` sobre `#edf1f4` (`>= 3:1`) |
| `--accent-electric` | `#0e7490` | Botones principales sobre claro (con `#ffffff`), borde/texto activo y foco sobre claro | `5,36:1` con `#ffffff` (`>= 4,5:1`) |
| `--accent-electric-hover` | `#155e75` | Hover y estado presionado de botones principales sobre claro (con `#ffffff`) | `7,18:1` con `#ffffff` (`>= 4,5:1`) |
| `--accent-electric-tint` | `#ecfeff` | Fondo suave de confirmación/resultado listo, recuadro Híbrido y hover de filas sobre claro | `5,15:1` con `#0e7490`; `16,8:1` con `#0f172a` |
| `--accent-aqua` | `#2dd4bf` | Textos/flechas/activos/foco sobre carbono y relleno de botones principales sobre oscuro (siempre con `--ink-on-aqua`) | `10,8:1` sobre `#0c1317`; `8,56:1` con `#04262b` |
| `--accent-aqua-hover` | `#4de3d0` | Hover de botones Aqua Volt sobre oscuro (con `#04262b`) | `10,0:1` con `#04262b` |
| `--accent-aqua-active` | `#1fb6a5` | Estado presionado de botones Aqua Volt sobre oscuro (con `#04262b`) | `6,30:1` con `#04262b` |
| `--ink-on-aqua` | `#04262b` | Tinta oscura obligatoria sobre `#2dd4bf`, `#4de3d0` y `#1fb6a5` | Nunca se usa `#ffffff` sobre Aqua Volt |
| `--semantic-error` / `--semantic-error-bg` | `#dc2626` / `#fef2f2` | Alertas de bloqueo (`Departamento`/`Arrendatario`) y validación en `Cotizador` sobre fondo claro | `4,95:1` (`>= 4,5:1`) |
| `--semantic-whatsapp` / `--semantic-whatsapp-hover` | `#15803d` / `#166534` | Botón de envío por WhatsApp en resultado de `Cotizador` con texto `#ffffff` | `5,13:1` / `7,13:1` (`>= 4,5:1`) |

### Contrato de glassmorphism ligero de la barra fija (`src/components/navbar.css`) — RF-5, RF-6, RF-12, RNF-1

- **Píldora base (`.sw-navbar-pill`):** `backdrop-filter: blur(20px) saturate(165%)` (con prefijo `-webkit-backdrop-filter`), `border-radius: 999px` y borde metálico platino `1px solid #b6c2cc` (en versiones translúcidas ajustado con brillo interior superior para aspecto cristalino ligero).
- **`data-surface="hero-overlay"` (portada de Inicio):**
  - Píldora: `background: rgba(12, 19, 23, 0.28)` (en rango `0.26–0.32`), `border: 1px solid rgba(182, 194, 204, 0.58)`, `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 12px 32px rgba(12, 19, 23, 0.22)`.
  - Texto y enlaces: `#f8fafc` con `text-shadow: 0 1px 8px rgba(12, 19, 23, 0.45)` para conservar contraste WCAG 2.1 AA sobre zonas luminosas del cielo al atardecer; activo `#2dd4bf`; botón `Cotizador` en `#2dd4bf` + tinta `#04262b` (`#4de3d0` hover / `#1fb6a5` active).
- **`data-surface="light-surface"` (secciones claras de Inicio y estado por defecto de las 4 subpáginas):**
  - Píldora: `background: rgba(255, 255, 255, 0.58)` (en rango `0.54–0.62`), `backdrop-filter: blur(20px) saturate(160%)`, `border: 1px solid #b6c2cc`, `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 10px 28px rgba(12, 19, 23, 0.08)`.
  - Texto `#0f172a`, activo `#0e7490`, botón `Cotizador` en `#0e7490` + `#ffffff` (`#155e75` hover/active).
- **`data-surface="dark-surface"` (al solapar `#cierre` o `Footer` oscuro):**
  - Píldora: `background: rgba(12, 19, 23, 0.44)` (en rango `0.42–0.48`), `backdrop-filter: blur(20px) saturate(160%)`, `border: 1px solid rgba(182, 194, 204, 0.48)`, `box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 12px 32px rgba(12, 19, 23, 0.3)`.
  - Texto `#f8fafc`, activo `#2dd4bf`, botón `Cotizador` en `#2dd4bf` + tinta `#04262b` (`#4de3d0` hover / `#1fb6a5` active).
- **Submenú desplegable y panel móvil:** mantienen la misma estética translúcida difuminada (`blur(22px) saturate(165%)`) con opacidad ligeramente superior (`0.76–0.84`) para asegurar lectura nítida cuando se despliegan encima de contenido variado.
- **Respaldo `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))`:** cambia cada superficie a fondo de alta opacidad (`rgba(12, 19, 23, 0.95)` en `hero-overlay` y `dark-surface`, `rgba(255, 255, 255, 0.98)` en `light-surface`) garantizando WCAG 2.1 AA sin difuminado.

### Contrato visual del Hero `Asimétrico Pro` (`src/app/page.tsx` + `src/app/home.css`) — RF-8 a RF-14, RNF-3

- **Escritorio (`>= 1024 px`):** `.home-hero-inner` usa `display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 340px); gap: 40px; align-items: end;`.
  - Columna izquierda (`.home-hero-content`): titular y bajada exactos de Spec 001 (`HOME_HERO.headline`, `HOME_HERO.subcopy`), CTA principal `Cotizar mi casa` + `<span className="home-cta-arrow" aria-hidden="true">↗</span>` en `#2dd4bf` + `#04262b` (`#4de3d0` hover / `#1fb6a5` active) y CTA secundario `Explorar` translúcido carbono `rgba(12, 19, 23, 0.64)` con borde `1px solid #b6c2cc` y texto `#f8fafc`.
  - Columna inferior derecha (`.home-hero-panel`): `background: rgba(12, 19, 23, 0.72); backdrop-filter: blur(16px) saturate(135%); border: 1px solid #b6c2cc; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 18px 42px rgba(12, 19, 23, 0.36);`. Respaldo `@supports not`: `rgba(12, 19, 23, 0.95)`.
  - Filas del panel (`.home-hero-panel-row`): `min-height: 44px; padding: 10px 12px;` (`>= 44px` táctil), texto `#f8fafc`, flecha decorativa `<span className="home-hero-panel-arrow" aria-hidden="true">↗</span>` en `#2dd4bf`, foco visible `2px solid #2dd4bf`.
- **Tableta (`768–1023 px`):** `.home-hero-inner` reorganiza a `1` columna (`grid-template-columns: 1fr; align-items: start; gap: 28px;`) con `.home-hero-panel` limitado a `max-width: 460px` para evitar que el titular izquierdo quede comprimido o colisione.
- **Móvil vertical (`<= 767 px`, probado en `360×640`):** columna izquierda arriba, panel `Soluciones residenciales` a ancho completo debajo, velo vertical `.home-hero-veil` en `180deg` cubriendo ambos bloques con contraste WCAG AA y `padding-top >= 104px`.
- **Pantallas bajas / horizontal (`@media (max-height: 680px)` / `620px`):** `min-height: auto` con padding superior compensado para impedir recortes o choque con la barra fija.

---

## 5. Decisiones técnicas justificadas

1. **Retirar `DARK_ROUTE_KEYS` de `resolveNavbarSurface` vs. añadir excepciones por ruta en `Navbar.tsx`:**
   - *Decisión:* Simplificar `resolveNavbarSurface` en `src/lib/navbar-logic.ts` para que todas las subpáginas claras usen `"light-surface"` por defecto y solo pasen a `"dark-surface"` al solapar `[data-navbar-dark-section="true"]`.
   - *Alternativa descartada:* Mantener listas de rutas oscuras o pasar props manuales por página; duplicaría estado y desincronizaría la detección dinámica del pie de página oscuro.
2. **Crear `src/lib/palette-audit.ts` + test automatizado de escaneo de `src/` vs. revisión manual por grep:**
   - *Decisión:* Codificar los 21 colores retirados en un módulo puro testeado por Vitest que escanea todo `src/` (excluyendo únicamente el `<svg>` del diagrama energético en `src/app/soluciones/page.tsx`).
   - *Alternativa descartada:* Confiar solo en inspecciones manuales puntuales, propensas a dejar escapar un `rgba(...)`, `caret-color`, `::selection`, `scrollbar` o estilo inline en `/cotizador` o `RoofMapPicker`.
3. **Reemplazar `.btn-amber` por clases semánticas `.btn-electric`, `.btn-secondary-light` y `.btn-whatsapp` vs. sobreescribir el color dentro de `.btn-amber`:**
   - *Decisión:* Renombrar a clases semánticas claras acordes a la paleta Platino & Aqua Volt y a la excepción semántica de WhatsApp (`#15803d`), eliminando deuda nominal del esquema ámbar retirado.
   - *Alternativa descartada:* Mantener `.btn-amber` pintando azul eléctrico confundiría el mantenimiento futuro y obligaría a usar estilos inline para diferenciar el botón de WhatsApp y el botón secundario de correo en `Cotizador`.
4. **Acotar `@media (prefers-reduced-motion: reduce)` en `globals.css` excluyendo el diagrama/carrusel de `Soluciones` vs. mantener el selector universal `*`:**
   - *Decisión:* Aplicar `prefers-reduced-motion` a transiciones de interfaz global y de `Inicio`/`Navbar`/`Footer`/`SavingsVisual` sin desactivar la secuencia animada ni el carrusel de `Soluciones`, cumpliendo estrictamente RNF-4.
   - *Alternativa descartada:* Dejar `* { animation-duration: 0.01ms !important }` en `globals.css` contradiría la exclusión explícita de RNF-4 para el diagrama energético de Soluciones.
5. **Usar `#4de3d0` (hover) y `#1fb6a5` (active) para botones Aqua Volt `#2dd4bf` vs. reutilizar `#5eead4` o `#14b8a6`:**
   - *Decisión:* Emplear `#4de3d0` (`10,0:1` con `#04262b`) y `#1fb6a5` (`6,30:1` con `#04262b`), ambos fuera de la lista de 21 colores retirados de Verde Petróleo previo (`#5eead4`, `#14b8a6`).
   - *Alternativa descartada:* Reutilizar `#5eead4` o `#14b8a6` violaría RNF-2 y fallaría la auditoría automatizada de paleta cero-restos.

---

## 6. Estrategia de tests coherente con el stack

1. **Pruebas unitarias puras (`npm test` -> Vitest):**
   - `src/lib/__tests__/navbar-logic.test.ts`: verifica `"light-surface"` por defecto en `/soluciones`, `/cotizador`, `/financiamiento` y `/nosotros`, `"dark-surface"` al solapar `isOverDarkSection: true`, y `"hero-overlay"` en portada de `/`.
   - `src/lib/__tests__/home-data.test.ts`: verifica preservación literal de `HOME_HERO.headline` y `HOME_HERO.subcopy`, las 3 filas exactas de `HOME_HERO_SOLUTIONS_PANEL` (`On-Grid · Red`, `Off-Grid · Batería`, `Híbrido · Respaldo` hacia `/soluciones`) y cero términos prohibidos/porcentajes.
   - `src/lib/__tests__/palette-audit.test.ts`: valida `stripSolucionesEnergyDiagramSvg` y `findRetiredPaletteMatches`, y audita todos los archivos `.css`/`.ts`/`.tsx` de `src/` asegurando 0 restos de los 21 colores retirados.
2. **Pruebas de componentes y páginas (`npm test` -> Vitest + Testing Library + userEvent):**
   - `src/components/__tests__/Navbar.test.tsx`: actualiza contratos de superficie clara en las 4 subpáginas y contrato CSS Platino & Aqua Volt en `navbar.css`.
   - `src/components/__tests__/Footer.test.tsx`: actualiza contrato CSS en `footer.css` (`#0c1317`, `#b6c2cc`, `#0e7490`, `#2dd4bf`).
   - `src/components/__tests__/SavingsVisual.test.tsx`: actualiza contrato CSS en `spotlight-card.css` y `savings-visual.css` (`#0c1317`, `#142026`, `#b6c2cc`, `#2dd4bf`, `#04262b`, `#ecfeff`).
   - `src/app/__tests__/HomePage.test.tsx`: verifica la nueva composición `Asimétrico Pro` (panel `Soluciones residenciales`, 3 enlaces a `/soluciones`, flechas `↗` con `aria-hidden="true"`, 11 enlaces enfocables en `main`, contrato CSS en `home.css` con Platino & Aqua Volt, `min-height: 44px`, `@supports not` y breakpoints `1023px`/`767px`/`480px`/`max-height`).
   - `src/app/__tests__/SubpagesPalette.test.tsx`: verifica no regresión funcional y migración a base clara en `Cotizador` (cálculo $60.000 CLP → 6 paneles / $4.130.000 CLP, bloqueos `Departamento`/`Arrendatario` con botón deshabilitado, campo Híbrido, `RoofMapPicker`, WhatsApp `.btn-whatsapp`, sin `<Footer />`), `Soluciones` (carrusel de 2 paneles, 3 tarjetas seleccionables, preservación de colores semánticos del diagrama y `<Footer />`), `Financiamiento` y `Nosotros`.
3. **Verificación de tipos, compilación de producción y revisión visual:**
   - `npm test`, `npm run typecheck` (`tsc --noEmit`) y `npm run build` (`next build`) en verde al cierre.
   - Inspección visual en navegador (escritorio `1440px`, tableta `834px`, móvil `360×640` y baja altura) + auditoría `impeccable` en Fase 5 Validación.
4. **Flujo TDD estricto por tarea:** En cada tarea (`T1`–`T8`), escribir o actualizar primero los tests (verificar rojo), aplicar los cambios mínimos de código y dejar toda la suite en verde antes de marcar la tarea.

---

## 7. Matriz de trazabilidad (RF y RNF)

| Requisito | Cubierto en |
|---|---|
| RF-1 | `globals.css`, `navbar-logic.ts`, `navbar.css`, `footer.css`, `home.css`, `savings-visual.css`, `soluciones.css`, `cotizador/page.tsx`, `financiamiento/page.tsx`, `nosotros/page.tsx` (T1–T7) |
| RF-2 | Todos los CSS/TSX migrados + `palette-audit.ts` + `palette-audit.test.ts` (T1–T8) |
| RF-3 | `globals.css`, `navbar.css`, `home.css`, `savings-visual.css`, `soluciones.css`, `RoofMapPicker.tsx` (T2–T7) |
| RF-4 | `globals.css`, `navbar.css`, `footer.css`, `home.css`, `savings-visual.css`, `soluciones.css` (T2–T6) |
| RF-5 | `navbar-logic.ts`, `navbar.css`, `Navbar.test.tsx` (T1, T3) |
| RF-6 | `navbar-logic.ts`, `Navbar.tsx` (heredado), `navbar.css`, `navbar-logic.test.ts`, `Navbar.test.tsx` (T1, T3) |
| RF-7 | `footer.css`, `Footer.test.tsx` (T3) |
| RF-8 | `page.tsx`, `home.css`, `HomePage.test.tsx` (T5) |
| RF-9 | `home-data.ts`, `page.tsx`, `home.css`, `home-data.test.ts`, `HomePage.test.tsx` (T1, T5) |
| RF-10 | `page.tsx`, `home.css`, `HomePage.test.tsx` (T5) |
| RF-11 | `home-data.ts`, `page.tsx`, `HomePage.test.tsx` (T1, T5) |
| RF-12 | `navbar.css`, `home.css` (`@supports not (backdrop-filter)`), `Navbar.test.tsx`, `HomePage.test.tsx` (T3, T5) |
| RF-13 | `page.tsx`, `home.css`, `HomePage.test.tsx` (T5) |
| RF-14 | `home.css` (breakpoints `1023px`, `767px`, `480px`, `max-height`), `HomePage.test.tsx` (T5) |
| RF-15 | `page.tsx`, `home.css`, `SpotlightCard.tsx`, `spotlight-card.css`, `SavingsVisual.tsx`, `savings-visual.css` (T4, T5) |
| RF-16 | `home-data.ts`, `home-data.test.ts`, `HomePage.test.tsx` (T1, T5) |
| RF-17 | `soluciones/page.tsx`, `soluciones/soluciones.css`, `SubpagesPalette.test.tsx` (T6) |
| RF-18 | `globals.css`, `cotizador/page.tsx`, `RoofMapPicker.tsx`, `SubpagesPalette.test.tsx` (T2, T7) |
| RF-19 | `globals.css`, `financiamiento/page.tsx`, `nosotros/page.tsx`, `SubpagesPalette.test.tsx` (T2, T7) |
| RF-20 | `globals.css`, `navbar.css`, `footer.css`, `home.css`, `savings-visual.css`, `soluciones.css`, `page.tsx` (T2–T7) |
| RNF-1 | Tokens WCAG AA (`#0e7490`/`#ffffff`, `#155e75`/`#ffffff`, `#2dd4bf`/`#04262b`, `#4de3d0`/`#04262b`, `#1fb6a5`/`#04262b`, `#64748b`/`#0e7490` bordes, `#dc2626`/`#fef2f2`, `#15803d`/`#ffffff`) (T2–T8) |
| RNF-2 | `palette-audit.ts`, `palette-audit.test.ts` (T1, T8) |
| RNF-3 | Breakpoints 360×640 / 768–1023 / >=1024 / baja altura y `min-height: 44px` en filas del panel Hero (T3, T5, T6, T7) |
| RNF-4 | `globals.css` (acotado sin congelar Soluciones), `navbar.css`, `footer.css`, `home.css`, `savings-visual.css`, `spotlight-card.css` (T2–T6) |
| RNF-5 | `SubpagesPalette.test.tsx`, `HomePage.test.tsx`, `Navbar.test.tsx`, `Footer.test.tsx`, `SavingsVisual.test.tsx`, `npm run typecheck`, `npm run build` (T1–T8) |
