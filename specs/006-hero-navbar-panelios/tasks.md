# Tareas — Spec 006: Reemplazo fiel 1:1 de Hero y Navbar, transición a pastilla glassmorphism y rebranding global a Panelios

Flujo TDD estricto: en cada tarea, escribir o actualizar **primero los tests (en rojo)**, luego implementar el código mínimo necesario para ponerlos en verde y verificar sin regresiones.

---

- [x] **T1. Extraer bit a bit las 6 fotografías WebP del Hero, retirar `brand-icon.png` y crear el logotipo vectorial `PaneliosLogo`.**
  - **Cubre:** RF-2, RF-14, RNF-1, RNF-4
  - **Archivos:**
    - Crear (activos): `public/assets/hero/slide-1.webp`, `public/assets/hero/slide-2.webp`, `public/assets/hero/slide-3.webp`, `public/assets/hero/slide-4.webp`, `public/assets/hero/slide-5.webp`, `public/assets/hero/slide-6.webp` (decodificados bit a bit desde `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1795751625887_0bb7a6c7.html`).
    - Eliminar: `public/assets/plates/brand-icon.png`.
    - Tests primero: `src/components/__tests__/PaneliosLogo.test.tsx` (nuevo).
    - Crear: `src/components/PaneliosLogo.tsx`.
  - **Hecho cuando:** los 6 archivos WebP existen en `public/assets/hero/` con firma binaria `RIFF....WEBP` exacta al HTML entregado, `public/assets/plates/brand-icon.png` ha sido eliminado, `PaneliosLogo` renderiza los 11 `<polygon>` literales en `viewBox="0 0 120 74"` con `fill="currentColor"` y `aria-hidden="true"`, y `npx vitest run src/components/__tests__/PaneliosLogo.test.tsx` pasa en verde.

- [x] **T2. Implementar la lógica pura (`hero-data.ts`) y la portada Hero 1:1 (`HeroSection.tsx` + `hero-section.css`).**
  - **Cubre:** RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-13, RF-18, RNF-1, RNF-2, RNF-3, RNF-4, CL-1, CL-2, CL-3, CL-8
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/hero-data.test.ts` (nuevo), `src/components/__tests__/HeroSection.test.tsx` (nuevo).
    - Crear: `src/lib/hero-data.ts`, `src/components/HeroSection.tsx`, `src/components/hero-section.css`.
  - **Hecho cuando:** `HeroSection` renderiza `<section data-home-section="hero" data-navbar-hero="true">` con las 6 `.slide` dentro de `.hero-slides` (`aria-hidden="true"`) y sus 6 `alt` literales, `.hero-scrim` con sus stops exactos, `h1` `Tu hogar, un oasis de luz.` con gradiente dorado `120deg` en `.oasis-accent`, subtítulo literal, CTA `Cotizar` → `/cotizador` (sin modal), carrusel `5200 ms` + Ken Burns `scale(1.06)` + 6 `.slide-bar` + `.pause-btn` (`❚❚`/`▶`, `aria-label` dinámico y `aria-pressed`), pausa por `document.hidden` respetando pausa manual, soporte determinista inicial y en vivo de `prefers-reduced-motion: reduce`, respaldo `onError` individual, despeje móvil `>= 96 px` y limpieza al desmontar; y `npx vitest run src/lib/__tests__/hero-data.test.ts src/components/__tests__/HeroSection.test.tsx src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T3. Actualizar la lógica pura de la barra fija (`navbar-logic.ts`) con umbral `NAVBAR_MORPH_SCROLL_PX = 40`, catálogo Panelios y placeholder `Tecnologías`.**
  - **Cubre:** RF-8, RF-9, RF-10, RF-11, RF-12, CL-4, CL-6, CL-7
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/navbar-logic.test.ts` (actualizar).
    - Editar: `src/lib/navbar-logic.ts`.
  - **Hecho cuando:** `NAVBAR_MORPH_SCROLL_PX === 40`, `NAVBAR_BREAKPOINT_PX === 860`, `PRIMARY_NAV_ITEMS` expone en orden `Soluciones`, `Tecnologías` (`isPlaceholder: true`, `href: "#tecnologias-proximamente"`, `title: "Próximamente"`, `ariaLabel: "Tecnologías (próximamente)"`), `Financiamiento` y `Nosotros` (sin `Inicio`), `SOLUTIONS_SUBMENU_ITEMS` incluye las 3 descripciones literales hacia `/soluciones`, `NAVBAR_CTA_ITEM.label === "Cotizar"`, `resolveNavbarSurface` distingue deterministamente `hero-overlay` (`scrollY < 40` en `/`), `dark-surface` (`40 <= scrollY < heroBottom` o `isOverDarkSection`) y `light-surface`, y `npx vitest run src/lib/__tests__/navbar-logic.test.ts` pasa en verde.

- [x] **T4. Implementar la barra fija de dos estados (`Navbar.tsx` + `navbar.css`) con morph a pastilla glassmorphism, `PaneliosLogo`, desplegable único de `Soluciones` y cajón móvil fiel al HTML.**
  - **Cubre:** RF-8, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-17, RNF-1, RNF-2, RNF-3, RNF-4, CL-2, CL-4, CL-5, CL-6, CL-7, CL-8
  - **Archivos:**
    - Tests primero: `src/components/__tests__/Navbar.test.tsx` (actualizar).
    - Editar: `src/components/Navbar.tsx`, `src/components/navbar.css`.
  - **Hecho cuando:** `Navbar` es el único `<header>` (`role="banner"`), muestra `<PaneliosLogo width={38} height={24} />` + `PANELIOS` (`aria-label="Panelios — Inicio"`, sin `aria-current`), reproduce 1:1 `.navbar` del HTML en `data-surface="hero-overlay"` (`scrollY < 40` en `/`), muta suavemente a pastilla glassmorphism (`dark-surface` / `light-surface` con Logo 3B/3A, CTA `Cotizar` sin `↗` y respaldos `@supports not`) al bajar y en las 4 subpáginas, renderiza `Soluciones` como enlace único con chevron y desplegable de 3 descripciones literales, bloquea `Tecnologías` con `preventDefault()` (`aria-disabled="true"`), despliega `.mobile-drawer` fiel al HTML sin `"Navegación"` ni `"Cerrar"` interno cerrando por `Escape`/clic fuera/ruta/cruce de `860 px`, y `npx vitest run src/components/__tests__/Navbar.test.tsx src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T5. Rebrandear `Footer` con `PaneliosLogo` (`34×21`), wordmark `PANELIOS` y actualizar los metadatos literales en `layout.tsx`.**
  - **Cubre:** RF-14, RF-15, RF-16, RF-17, RNF-1, RNF-3
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/footer-data.test.ts` (actualizar), `src/components/__tests__/Footer.test.tsx` (actualizar).
    - Editar: `src/lib/footer-data.ts`, `src/components/Footer.tsx`, `src/components/footer.css`, `src/app/layout.tsx`.
  - **Hecho cuando:** `Footer` usa `<PaneliosLogo width={34} height={21} />` (`#ffffff`) + wordmark `PANELIOS` (desde `FOOTER_BRAND.name = "Panelios"`), copyright `"© {año} Panelios. Todos los derechos reservados."`, datos reales de contacto intactos y `0` referencias a `brand-icon.png` o `Solar Wave`; `layout.tsx` preserva `Inter` (`400/500/600/700`) intacto con `<title>` y `<meta name="description">` literales de RF-15.1; y `npx vitest run src/lib/__tests__/footer-data.test.ts src/components/__tests__/Footer.test.tsx src/app/__tests__/typography.test.ts src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T6. Integrar `<HeroSection />` en Inicio (`page.tsx`), limpiar estilos y datos del Hero anterior y actualizar `home-data` y `HomePage.test.tsx`.**
  - **Cubre:** RF-1, RF-13, RF-15, RF-16, RF-18, RNF-1, RNF-2, RNF-3
  - **Archivos:**
    - Tests primero: `src/lib/__tests__/home-data.test.ts` (actualizar), `src/app/__tests__/HomePage.test.tsx` (actualizar).
    - Editar: `src/lib/home-data.ts`, `src/app/page.tsx`, `src/app/home.css`.
  - **Hecho cuando:** Inicio renderiza las 10 secciones en orden exacto con `<HeroSection />` como Sección 1 y `#pilares`..`Footer` intactos, `HOME_PURPOSE` y el `aria-label` de métricas mencionan `Panelios`, `home.css` no conserva reglas obsoletas del Hero anterior, `HomePage.test.tsx` valida `1` solo `<header>` (`banner`), morph `hero-overlay` → `dark-surface` → `light-surface` → `dark-surface`, `9` enlaces enfocables en `<main>`, `0` botones en `#resiliencia`, exclusión de `▶`/`❚❚`/`↗` en el chequeo de emojis de `<main>`, las dos únicas excepciones aprobadas de `background-clip: text` y `0` menciones a `Solar Wave`; y `npx vitest run src/lib/__tests__/home-data.test.ts src/app/__tests__/HomePage.test.tsx src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T7. Completar el rebranding global a `Panelios` y folio `PNL-` en subpáginas, API `/api/cotizaciones`, documentación y pruebas base.**
  - **Cubre:** RF-14, RF-15, RF-16, RNF-3, RNF-5
  - **Archivos:**
    - Tests primero: `src/app/api/cotizaciones/__tests__/route.test.ts` (nuevo — validar folio `PNL-` y validaciones sin regresión), `src/test/environment.test.tsx` (actualizar).
    - Editar: `src/app/api/cotizaciones/route.ts`, `src/app/cotizador/page.tsx`, `src/app/financiamiento/page.tsx`, `src/app/nosotros/page.tsx`, `DESIGN.md`, `PRODUCT.md` (y verificar `src/app/soluciones/page.tsx`).
  - **Hecho cuando:** `/api/cotizaciones` y `/cotizador` generan folios `PNL-` y reemplazan todas las menciones y mensajes prellenados de `Solar Wave` por `Panelios` sin alterar fórmulas ni las 37 comunas; `/financiamiento`, `/nosotros`, `DESIGN.md`, `PRODUCT.md` y `src/test/environment.test.tsx` reflejan 100 % `Panelios`; y `npx vitest run src/app/api/cotizaciones/__tests__/route.test.ts src/test/environment.test.tsx src/app/__tests__/typography.test.ts src/lib/__tests__/palette-audit.test.ts` pasa en verde.

- [x] **T8. Puerta final de verificación integral, barrido de marca y comprobación visual escritorio/móvil.**
  - **Cubre:** RF-1 a RF-18, RNF-1 a RNF-5, CL-1 a CL-8
  - **Archivos:** solo lectura / verificación (sin cambios de código salvo correcciones detectadas en el cierre).
  - **Hecho cuando:**
    1. `npm test` pasa 100 % en verde (incluyendo `palette-audit.test.ts` con `0` colores retirados y `typography.test.ts` con `Inter 400/500/600/700`).
    2. `npm run typecheck` y `npm run build` terminan con código de salida `0` sin errores ni advertencias bloqueantes.
    3. El barrido sobre `src/`, `DESIGN.md` y `PRODUCT.md` devuelve **`0` apariciones** de `Solar Wave` (insensible a mayúsculas) y **`0` referencias** a `brand-icon.png` (y `public/assets/plates/brand-icon.png` no existe).
    4. La inspección visual en navegador confirma: en `/` a `scrollY = 0` (`1440×900` y `360×640`), Hero y Navbar son 1:1 con el HTML entregado (sin desborde horizontal y con despeje móvil `>= 96 px`); al hacer scroll `>= 40 px` y en `/soluciones`, `/cotizador`, `/financiamiento` y `/nosotros`, la Navbar hace morph limpio a pastilla glassmorphism (`dark-surface` / `light-surface`); `Tecnologías` no navega ni provoca 404; ambos botones `Cotizar` navegan a `/cotizador`; y `#pilares`, `#cobertura` y `#resiliencia` no presentan regresiones.
