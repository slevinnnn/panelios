# Plan Técnico — Spec 010: Rediseño de Inicio, transiciones y pie de página estilo Openbrief

Basado en `specs/010-rediseno-inicio-openbrief/spec.md` (`Estado: aprobada`) y alineado con Next.js (App Router), React 19, TypeScript, Plain CSS, `motion/react`, `lucide-react`, Vitest + Testing Library y la paleta **Platino & Aqua Splash** (`DESIGN.md`).

---

## 1. Archivos y responsabilidades

### Archivos a crear
| Archivo | Responsabilidad | RF / RNF cubiertos |
|---|---|---|
| `src/lib/reveal-logic.ts` | Constantes verificables de revelación Openbrief (`380–600 ms`, stagger `35–55 ms` palabras, `450–650 ms`, stagger `70–110 ms` bloques) y funciones puras para tokenizar textos/segmentos por palabra preservando fragmentos con estilo especial (`.oasis-accent`, `.accent`, `.tabular-num`) sin romper `textContent` ni duplicar lecturas. | RF-1, RF-2, RF-3, CL-4 |
| `src/components/RevealText.tsx` | Componente cliente SSR-safe de revelación palabra por palabra (`blur 8px -> 0px`, `y 12px -> 0`, `opacity 0 -> 1`, una sola vez) para `h1`, `h2`, `h3`, `p`. Soporta modo inmediato sobre el pliegue inicial (`immediate`) para no retrasar LCP y `aria-label` con capa visual `aria-hidden="true"` para lectura íntegra en lectores de pantalla. | RF-1, RF-3, RNF-3, RNF-4, CL-4, CL-7 |
| `src/components/reveal.css` | Estilos Plain CSS para `RevealText` y `ScrollReveal` unificado (curvas cúbicas GPU-composited, escala `0.98 -> 1`, elevación `16px -> 0`, `@media (prefers-reduced-motion: reduce)` localizado, `0` colores retirados). | RF-1, RF-2, RF-3, RNF-1, RNF-4 |
| `src/lib/photo-accordion-logic.ts` | Funciones puras compartidas para el patrón de foto + acordeón de pilares (`PHOTO_ACCORDION_AUTO_MS = 10_000`, `resolveNextAccordionIndex`, `shouldAutoAdvanceAccordion`). | RF-21, RNF-4 |
| `src/components/HomePostventaSection.tsx` | Sección `#postventa` (`data-home-section="postventa"`) en Inicio: titular `<h2>`, párrafo profesional y bloque interactivo de 3 pilares desplegables + 3 fotografías limpias con crossfade, teclado (`ArrowUp`/`ArrowDown`/`Home`/`End`), pausa por hover/foco/viewport/pestaña oculta, rotación cada `10 s` y respaldo `onError`. | RF-20, RF-21, RNF-1, RNF-2, RNF-3, RNF-4, CL-3, CL-5 |
| `src/components/home-postventa-section.css` | Estilos dedicados de `#postventa` sobre `#ffffff` reutilizando la estética limpia de *Tu casa solar en 4 pasos* (foto izquierda `16:11`/cuadrada redondeada sin pills, filas minimalistas derechas con línea de progreso `#2a7d81 -> #85ced1`, foco `#2a7d81`, responsive hasta `360 px`). | RF-21, RNF-1, RNF-3, RNF-4, CL-5 |
| `public/assets/home-solutions/{on-grid,off-grid,hibrido}.jpg` | 3 nuevas fotografías residenciales optimizadas para la vista previa hover de `#soluciones` en Inicio (carpeta separada para preservar el contrato estricto de 9 fotos en `public/assets/solutions/`), integradas **solo tras la compuerta de aprobación visual del usuario**. | RF-15, RF-16, RNF-4, CL-3 |
| `public/assets/postventa/{soporte-dudas,monitoreo-uso,respaldo-continuo}.jpg` | 3 fotografías editoriales residenciales para los 3 pilares de `#postventa`, integradas **solo tras la compuerta de aprobación visual del usuario**. | RF-21, RNF-4, CL-3 |
| `src/lib/__tests__/reveal-logic.test.ts` | Tests unitarios de tokenización palabra por palabra, preservación de segmentos destacados y cotas de tiempos/stagger. | RF-1, RF-2, CL-4 |
| `src/components/__tests__/RevealText.test.tsx` | Tests de `RevealText` y `ScrollReveal`: `aria-label` continuo, preservación de `.oasis-accent`/`.tabular-num`, entrada inmediata en Hero, `prefers-reduced-motion` y fallback sin `IntersectionObserver`. | RF-1, RF-2, RF-3, CL-4, CL-7 |
| `src/components/__tests__/HomePostventaSection.test.tsx` | Tests de `#postventa`: copy exacto, 3 pilares, crossfade, teclado, rotación `10 s`, pausa, `prefers-reduced-motion`, fallback `onError`, 0 términos prohibidos y 0 colores retirados. | RF-21, RNF-1, RNF-2, RNF-3, CL-3 |

### Archivos a modificar
| Archivo | Responsabilidad / cambio concreto | RF / RNF cubiertos |
|---|---|---|
| `src/lib/page-transition-logic.ts` | Retirar constantes/cálculos de Iris (`IRIS_EXPAND_MS`, `IRIS_CONTRACT_MS`, `computeIrisRadius`, `IrisOrigin`) y definir `ROUTE_EXIT_MS = 160`, `ROUTE_ENTER_MS = 300`, `LOADING_LOGO_DELAY_MS = 180`, `NAVIGATION_SAFETY_TIMEOUT_MS = 6000`, `RouteTransitionPhase`, `didRouteResolve` y `shouldInterceptLinkClick` completo. | RF-4 a RF-10, CL-1, CL-2, CL-8 |
| `src/components/PageTransitionProvider.tsx` | Reemplazar cortina circular Iris por envoltorio `.sw-page-stage` con crossfade + desplazamiento vertical (`exiting` → `router.push` → `waiting` con umbral `180 ms` para `PaneliosLoadingMark` sobre velo ligero → `entering` → `idle`). Exponer `navigateTo(href)` en contexto. Garantizar `0` duplicación de loaders con `loading.tsx` (también en `prefers-reduced-motion`). | RF-4 a RF-10, CL-1, CL-2, CL-8 |
| `src/components/page-transition.css` | Eliminar `.sw-iris-overlay` y `.sw-iris-circle`; definir `.sw-page-stage` (`transform: none` en `idle` para no romper `position: fixed` de `Navbar`) y `.sw-route-loader-backdrop` ligero traslúcido, conservando `.sw-route-loading-screen` y `.sw-loading-mark`. | RF-4 a RF-7, RNF-1, RNF-4 |
| `src/components/SolutionCrossCarousel.tsx` | Reemplazar `navigateWithIris(href, origin)` por `navigateTo(href)` y eliminar estado de coordenadas de clic de Iris. | RF-4, RF-5 |
| `src/components/ScrollReveal.tsx` | Evolucionar al contrato unificado Openbrief (`opacity: 0 -> 1`, `translateY(16px) -> 0`, `scale(0.98) -> 1`, `duration: 540ms`, soporte de `staggerIndex` × `90ms`, visibilidad inmediata si el elemento ya está sobre o dentro del viewport al montar, y `prefers-reduced-motion`). | RF-2, RF-3, CL-7 |
| `src/lib/home-data.ts` | Actualizar `HOME_PURPOSE` (etiqueta `"Quiénes somos"`, dos tramos sin `"exclusivamente"` y segundo tramo exacto), reducir `HOME_SOLUTIONS` a 3 ítems (`on-grid`, `off-grid`, `hibrido`) con `previewImageSrc` en `/assets/home-solutions/` y titular/bajada sin financiamiento ni `"plan de inversión"`, actualizar `HOME_SEISMIC_RESILIENCE` con Idea 2 aprobada, retirar `HOME_SAVINGS` y `HOME_CLOSING`, añadir `HOME_POSTVENTA`, y actualizar `collectHomeCopyStrings()`. | RF-11 a RF-21, RF-24, RNF-2 |
| `src/app/page.tsx` y `src/app/home.css` | Rediseñar `#proposito` en 2 columnas asimétricas estilo *Who we are* con línea superior platino, `<h2>` de dos tonos (`#0f172a` + `#64748b`) y fila de 3 métricas con divisores verticales finos; actualizar `#soluciones` a 3 filas con miniatura `148×96 px` (`16:10`, radio `12 px`, `alt=""`) a la izquierda de la flecha en hover/foco sobre `(hover: hover) and (pointer: fine)` y oculta en `(hover: none)`; reemplazar `#ahorro` por `<HomePostventaSection />`; eliminar `#cierre`; integrar `RevealText` y `ScrollReveal`. | RF-1, RF-2, RF-11 a RF-17, RF-20, RF-21, RF-24, RNF-1 a RNF-4, CL-3, CL-5 |
| `src/components/HeroSection.tsx`, `src/components/HomePillarsSection.tsx`, `src/components/SeismicResilienceSection.tsx` | Integrar `RevealText` (con `immediate` en Hero y preservando `.oasis-accent` / `.accent`) y `ScrollReveal` escalonado en tarjetas y especificaciones; `SeismicResilienceSection` consume el nuevo encabezado antisísmico de `HOME_SEISMIC_RESILIENCE`. | RF-1, RF-2, RF-18, RF-19 |
| `src/lib/footer-data.ts`, `src/components/Footer.tsx`, `src/components/footer.css` | Implementar el Pie de página panorámico estilo Openbrief: `FOOTER_CTA` (insignia `"Energía solar residencial en Santiago"`, H2, bajada, CTA `"Cotizar mi casa"` → `/cotizador`, correo `gmromanivan@gmail.com`, fondo `/assets/seismic/seismic-twilight-cta.jpg`), `FOOTER_SOLUTION_LINKS` (`On-Grid`, `Off-Grid`, `Híbrido`), `formatCopyrightParts(hoy)` (`© {año} Panelios` + `Todos los derechos reservados`) manteniendo `formatCopyrightNotice(hoy)` retrocompatible si se requiere o evolucionando limpiamente su helper; panel glassmorphism (`24 px`, fallback `@supports not`), contenedor panorámico (`32 px`, márgenes laterales `16–24 px`), 3 columnas `<h3>` en capitalización normal y marca monumental `PANELIOS` en `#ffffff` sólido (`aria-hidden="true"`, sin gradiente). | RF-22, RF-23, RF-25, RNF-1, RNF-3, RNF-5, CL-3, CL-5, CL-6, CL-8 |
| `src/components/SolutionDetailPage.tsx`, `src/components/SolutionHero.tsx`, `src/components/solution-detail-page.css`, `src/lib/solutions-data.ts` | Retirar `.solution-closing-photo-cta` (y `SOLUTION_CLOSING_CTA` / sus estilos muertos) para evitar repetir `/assets/seismic/seismic-twilight-cta.jpg` antes del Footer; integrar `RevealText` (preservando `.oasis-accent` en `SolutionHero`) y `ScrollReveal` unificado; migrar `.sw-scroll-reveal` a `reveal.css`. | RF-1, RF-2, RF-24 |
| `src/app/soluciones/page.tsx`, `src/app/financiamiento/page.tsx`, `src/app/nosotros/page.tsx` | Retirar `.cta-closing-banner` en `/financiamiento` y `/nosotros`; envolver encabezados y tarjetas en `RevealText` y `ScrollReveal` unificado. | RF-1, RF-2, RF-24 |
| `DESIGN.md` | Documentar Spec 010: 9 secciones de Inicio, módulos oscuros vigentes (tras retirar `SavingsVisual` y `#cierre`), nuevos radios `24 px` y `32 px`, transición Openbrief sin Iris, `#proposito`, `#soluciones` (3 caminos), `#postventa` y Footer panorámico unificado. | Criterios de finalización |

### Archivos a eliminar (cero código muerto — RF-20)
| Archivo eliminado | Motivo |
|---|---|
| `src/components/SavingsVisual.tsx` | Reemplazado por `HomePostventaSection` (`RF-20`). |
| `src/components/savings-visual.css` | Estilos exclusivos de `SavingsVisual` (`RF-20`). |
| `src/components/SpotlightCard.tsx` | Usado exclusivamente por `SavingsVisual` (`RF-20`). |
| `src/components/spotlight-card.css` | Estilos exclusivos de `SpotlightCard` (`RF-20`). |
| `src/components/__tests__/SavingsVisual.test.tsx` | Tests exclusivos de los componentes eliminados (`RF-20`). |

---

## 2. Funciones puras

1. **`src/lib/page-transition-logic.ts`** (RF-4 a RF-10, CL-1, CL-2, CL-8):
   - `normalizePathname(pathname: string): string`
   - `shouldInterceptLinkClick(input: LinkInterceptionInput): LinkInterceptionResult | null` — filtra `defaultPrevented`, `button !== 0`, `metaKey`/`ctrlKey`/`shiftKey`/`altKey`, `hasDownload`, `target !== "_self"`, `#hash`, `mailto:`, `tel:`, `javascript:`, origen externo y misma ruta normalizada.
   - `didRouteResolve(currentPathname: string, startPathname: string): boolean` — retorna `normalizePathname(currentPathname) !== normalizePathname(startPathname)`, resolviendo tanto llegadas exactas como redirecciones del servidor (`/admin -> /administrador`, `/administrador -> /ingresar`, `/ingresar -> /administrador`).
   - `shouldRevealDelayedLoader(phase: RouteTransitionPhase, elapsedWaitingMs: number, delayMs?: number): boolean` — retorna `phase === "waiting" && elapsedWaitingMs >= delayMs` (por defecto `LOADING_LOGO_DELAY_MS = 180`).
2. **`src/lib/reveal-logic.ts`** (RF-1, RF-2, CL-4):
   - `REVEAL_WORD_DURATION_MS = 480` (en `[380, 600]`), `REVEAL_WORD_STAGGER_MS = 45` (en `[35, 55]`), `REVEAL_WORD_BLUR_PX = 8` (en `[6, 10]`), `REVEAL_WORD_OFFSET_Y_PX = 12` (`<= 14`).
   - `REVEAL_BLOCK_DURATION_MS = 540` (en `[450, 650]`), `REVEAL_BLOCK_STAGGER_MS = 90` (en `[70, 110]`), `REVEAL_BLOCK_OFFSET_Y_PX = 16` (en `[12, 20]`), `REVEAL_BLOCK_SCALE_INITIAL = 0.98`.
   - `tokenizeRevealSegments(segments: readonly RevealSegment[]): readonly RevealWordToken[]` — convierte segmentos de texto (con `className` opcional y `atomic?: boolean`) en tokens palabra por palabra preservando espacios exactos y manteniendo intactos spans con gradiente (`.oasis-accent`, `.accent` con `atomic: true` para que `background-clip: text` abarque `"oasis de luz"` sin quiebres) y `.tabular-num` (`37`).
   - `computeStaggerDelayMs(index: number, stepMs: number, baseDelayMs?: number, maxDelayMs?: number): number` — calcula retardos acotados para evitar colas largas en titulares extensos.
3. **`src/lib/photo-accordion-logic.ts`** (RF-21):
   - `PHOTO_ACCORDION_AUTO_MS = 10_000`.
   - `resolveNextAccordionIndex(currentIndex: number, key: string, total: number): number | null` — navegación por teclado `ArrowDown`/`ArrowRight`, `ArrowUp`/`ArrowLeft`, `Home`, `End`.
   - `shouldAutoAdvanceAccordion(input: { isPaused: boolean; prefersReducedMotion: boolean; documentHidden: boolean; isInViewport: boolean }): boolean`.
4. **`src/lib/footer-data.ts`** (RF-23, CL-6):
   - `formatCopyrightParts(hoy: Date): { readonly left: string; readonly right: string }` — toma `hoy: Date` explícito (UTC) y retorna `{ left: "© {año} Panelios", right: "Todos los derechos reservados" }`.
   - `formatCopyrightNotice(hoy: Date): string` — conservada en base a `formatCopyrightParts(hoy)` para consistencia.
   - `buildMailtoHref(email: string)` y `buildTelHref(displayPhone: string)` — preservadas.

---

## 3. Algoritmos en pseudocódigo

### A. Transición entre rutas estilo Openbrief sin efecto Iris (RF-4 a RF-10, CL-1, CL-2)
```text
estado: phase ∈ {"idle", "exiting", "waiting", "entering"}, showLoader = false

al activar enlace interno válido (o navigateTo(href)):
  parsed = shouldInterceptLinkClick(...)
  si !parsed -> retornar (comportamiento nativo)

  cancelar timers y rAF previos
  startPathname = normalizePathname(pathnameActual)
  hasReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches

  si hasReducedMotion:
    phase = "waiting"
    showLoader = false
    router.push(parsed.destinationUrl)
    programar timer(180 ms):
      si phase == "waiting" y no existe [data-route-loading="true"] en DOM:
        showLoader = true
    programar timer seguridad(6000 ms): resetToIdle()
    retornar

  phase = "exiting"                  // .sw-page-stage -> opacity: 0, translateY(8px) en 160ms
  showLoader = false
  programar timer(ROUTE_EXIT_MS = 160 ms):
    phase = "waiting"
    router.push(parsed.destinationUrl)
    programar timer(LOADING_LOGO_DELAY_MS = 180 ms):
      si phase == "waiting" y no existe [data-route-loading="true"] en DOM:
        showLoader = true            // velo ligero + PaneliosLoadingMark
    programar timer seguridad(NAVIGATION_SAFETY_TIMEOUT_MS = 6000 ms):
      si phase == "waiting": resetToIdle()

al cambiar pathname:
  si phase == "waiting" y didRouteResolve(pathname, startPathname):
    cancelar timers previos
    showLoader = false
    si hasReducedMotion:
      resetToIdle()
    si no:
      phase = "entering"             // .sw-page-stage -> de opacity 0 / y 14px a opacity 1 / y 0 en 300ms
      programar timer(ROUTE_ENTER_MS = 300 ms):
        resetToIdle()                // transform: none en idle (no afecta position: fixed de Navbar)

en evento popstate:
  si phase != "idle": resetToIdle()
```

### B. Revelación editorial palabra por palabra `RevealText` SSR-safe (RF-1, RF-3, CL-4, CL-7)
```text
render inicial (SSR e hidratación):
  tokens = tokenizeRevealSegments(segments)
  fullText = texto plano concatenado exacto
  <Tag aria-label={fullText} data-reveal-state={state}>
    <span className="sw-reveal-visual" aria-hidden="true">
      para cada token:
        <span className={token.className + " sw-reveal-word"} style={--word-delay}>
          {token.text}
        </span> + espacio si corresponde
    </span>
  </Tag>

efecto cliente al montar:
  si reducedMotion o !IntersectionObserver:
    state = "visible"; retornar
  si immediate (Hero above-the-fold):
    disparar transición desde frame 1 (sin ocultar en SSR, aplicando animación CSS de entrada no bloqueante)
    state = "visible"; retornar
  rect = node.getBoundingClientRect()
  si rect.top < window.innerHeight * 0.92:
    state = "visible"; retornar       // CL-7: anclas o recarga a mitad de página nunca quedan ocultas
  state = "hidden"
  observar con IntersectionObserver(threshold: 0.12, rootMargin: "0px 0px -32px 0px"):
    al intersectar -> state = "visible"; disconnect()
```

### C. Patrón interactivo `#postventa` (RF-21, CL-3)
```text
estado: activeIndex = 0, isPaused = false, isInViewport = true, failedImages = {}
observar sección con IntersectionObserver -> actualizar isInViewport
escuchar visibilitychange -> actualizar documentHidden

si shouldAutoAdvanceAccordion({ isPaused, prefersReducedMotion, documentHidden, isInViewport }):
  intervalo 10_000 ms -> activeIndex = (activeIndex + 1) % 3

al clic en fila i o teclado (ArrowUp/Down/Home/End):
  activeIndex = i (y mover foco si fue teclado)
al mouseEnter / focus -> isPaused = true
al mouseLeave / blur externo -> isPaused = false
si imagen de pilar i dispara onError -> failedImages[i] = true (respaldo carbono/platino sin ícono roto)
```

---

## 4. Interfaz y sistema visual

- **Tipografía:** 100 % **Host Grotesk** (`--font-host-grotesk`), cifras con `.tabular-num` (`+5`, `+100`, `37`, `+569 65919089`), `0` kickers en mayúsculas (`0` `text-transform: uppercase` en `home.css`, `footer.css`, `home-postventa-section.css`, `reveal.css`).
- **Paleta:** exclusivamente **Platino & Aqua Splash** (`#ffffff`, `#edf1f4`, `#0c1317`, `#142026`, `#0b1526`, `#1e293b`, `#b6c2cc`, `#64748b`, `#2a7d81`, `#216468`, `#eef8f9`, `#85ced1`, `#9edcdf`, `#6bbec2`, `#04262b`, `#0f172a`, `#475569`, `#f8fafc`, `#cbd5e1`). `0` apariciones de los 21 colores retirados en `palette-audit.test.ts`.
- **Sección `#proposito`:** borde superior `1px solid #b6c2cc`; grid `minmax(160px, 220px) minmax(0, 1fr)` en escritorio (`1fr` en `<= 899px`); columna izquierda con `<p className="home-purpose-label">Quiénes somos</p>` (`#475569`, capitalización normal); columna derecha con `<h2 className="home-purpose-statement">` (tramo 1 `#0f172a`, tramo 2 `#64748b`) y `<ul className="home-metrics-list">` en 3 columnas separadas por `border-left: 1px solid #b6c2cc` en escritorio y `border-top: 1px solid #b6c2cc` en móvil.
- **Sección `#soluciones`:** 3 filas `<Link>` con grid `minmax(170px, 220px) minmax(0, 1fr) 148px 40px` en escritorio (espacio reservado de `148×96 px` para que la aparición de la miniatura `aspect-ratio: 16 / 10; border-radius: 12px` a la izquierda de la flecha jamás cause saltos de altura ni desplace filas vecinas); en `@media (hover: none)` o `<= 899px` el slot de miniatura se oculta (`display: none`) para navegación de un solo toque sin obstrucciones.
- **Sección `#postventa`:** sobre `#ffffff`, encabezado editorial + split 2 columnas (`minmax(0, 1.05fr) minmax(0, 1fr)`, apilado en `<= 900px`): foto limpia con radio `20px` y crossfade a la izquierda, 3 filas minimalistas con `+` rotatorio y barra de progreso `10s` a la derecha, sin CTA adicional para evitar duplicación con el Footer inmediato.
- **Pie de página panorámico (`.sw-footer`):** `data-navbar-dark-section="true"`, contenedor con márgenes laterales `16–24px` sobre `#ffffff`, radio superior `32px`, fotografía `/assets/seismic/seismic-twilight-cta.jpg` (`object-fit: cover`) con velo oscuro y respaldo `#0c1317`; zona CTA centrada (pill translúcida + `<h2>` + bajada + botón pill Aqua Splash `#85ced1`/`#04262b` + botón correo translúcido); panel glassmorphism inferior (`backdrop-filter: blur(24px)`, `@supports not` respaldo `rgba(12, 19, 23, 0.92)`, radio `24px`, borde `1px solid rgba(255, 255, 255, 0.16)`), barra superior copyright dividida, 4 zonas de información (`marca + 3 columnas <h3>`), y palabra monumental `PANELIOS` (`#ffffff`, `aria-hidden="true"`, recortada con `overflow: hidden`, sin gradiente).

---

## 5. Decisiones justificadas y alternativas descartadas

| Decisión | Alternativa descartada | Justificación |
|---|---|---|
| **Guardar las 3 fotos de `#soluciones` en `public/assets/home-solutions/` y las 3 de `#postventa` en `public/assets/postventa/`.** | Colocarlas dentro de `public/assets/solutions/`. | `solutions-data.test.ts` blinda `public/assets/solutions/` a exactamente 9 JPEG de las portadas de solución (Spec 008). Separar directorios protege ese contrato y mantiene orden semántico por dominio. |
| **Aplicar `transform` en `.sw-page-stage` únicamente durante `exiting` y `entering`, y `transform: none` en `idle`.** | Usar un `motion.div` con `transform` persistente o `AnimatePresence` alrededor de `RootLayout`. | Un ancestro con `transform` distinto de `none` rompe `position: fixed` en `<Navbar />`. Mantener `transform: none` en `idle` preserva el `Navbar` fijo y ofrece crossfade + desplazamiento vertical sin fallos. |
| **Usar `aria-label={fullText}` + `<span aria-hidden="true">` en `RevealText`, con `atomic: true` en `.accent` (`"oasis de luz"`).** | Duplicar un `.sr-only` hermano o dividir `"oasis de luz"` en 3 spans con `background-clip: text` padre. | Duplicar `.sr-only` duplicaría `textContent` rompiendo aserciones y scraping; `background-clip: text` no propaga filtros/transforms a hijos `inline-block` en todos los motores. `aria-label` + tokens atómicos en highlights resuelve `CL-4`, `textContent` y los gradientes simultáneamente. |
| **Extraer lógica pura en `photo-accordion-logic.ts` y crear `HomePostventaSection.tsx` propio en vez de acoplar `SolutionInstallSteps.tsx`.** | Parametrizar `SolutionInstallSteps.tsx` con props condicionales para Inicio y Soluciones. | `SolutionDetailPage.test.tsx` depende de clases y atributos específicos de 4 pasos de solución. Compartir la lógica pura y la estética en un componente dedicado mantiene ambos módulos simples, sin props booleanas ni riesgo de regresión. |
| **Reutilizar `/assets/seismic/seismic-twilight-cta.jpg` en el Footer y retirar `.solution-closing-photo-cta` + `.cta-closing-banner` de subpáginas.** | Mantener banners de cierre en subpáginas con una variante "compacta" del Footer sin CTA. | El usuario confirmó unificar el CTA final dentro del Footer panorámico en todo el sitio público. Retirar los banners redundantes elimina 100 % la repetición de fotografía y de CTAs en las 7 rutas. |

---

## 6. Estrategia de tests (Vitest + Testing Library)

- **Nuevos tests:**
  - `src/lib/__tests__/reveal-logic.test.ts`: tokenización, spans destacados atómicos, constantes dentro de cotas de `RF-1`/`RF-2`.
  - `src/components/__tests__/RevealText.test.tsx`: `aria-label`, `textContent`, `.oasis-accent`/`.tabular-num`, modo `immediate`, `ScrollReveal` con `IntersectionObserver`, `prefers-reduced-motion` y fallback sin `IntersectionObserver`.
  - `src/components/__tests__/HomePostventaSection.test.tsx`: copy exacto (`RF-21`), 3 tabs, crossfade, teclado, rotación `10 s`, pausa en hover/foco/viewport/hidden, `prefers-reduced-motion`, fallback `onError`, 0 términos prohibidos, 0 `%`, 0 colores retirados.
- **Tests existentes actualizados por evolución explícita de Specs 005/006/008:**
  - `src/lib/__tests__/page-transition-logic.test.ts` y `src/components/__tests__/PageTransitionProvider.test.tsx`: actualizados de Iris a transición Openbrief (`160 ms` salida → `router.push` → `180 ms` umbral Helios → `300 ms` entrada, `6000 ms` resguardo, redirecciones, no duplicación con `loading.tsx`, `prefers-reduced-motion` y `navigateTo` desde carrusel 3D).
  - `src/components/__tests__/SeismicResilienceSection.test.tsx`: actualizar aserción de `<h2>` a `"Ingeniería antisísmica sobre tu techo."` y subtítulo aprobado (`RF-18`).
  - `src/lib/__tests__/footer-data.test.ts` y `src/components/__tests__/Footer.test.tsx`: actualizar a nuevo Footer panorámico (fotografía crepuscular + fallback, CTA `"Cotizar mi casa"` + correo, panel glassmorphism, copyright dividido dinámico `formatCopyrightParts`, 3 columnas `<h3>` en capitalización normal sin `text-transform: uppercase`, `PANELIOS` blanco sólido decorativo sin gradiente y ausencia en `/cotizador`, `/ingresar`, `/administrador`).
  - `src/components/__tests__/SolutionDetailPage.test.tsx`, `src/lib/__tests__/solutions-data.test.ts` y `src/app/__tests__/SubpagesPalette.test.tsx`: actualizar para validar ausencia de banners de cierre redundantes en `/soluciones/*`, `/financiamiento` y `/nosotros` y presencia del Footer panorámico unificado (conservando el blindaje estricto de las 9 fotos en `public/assets/solutions/`).
  - `src/app/__tests__/HomePage.test.tsx`: actualizar al orden de **9 secciones** (8 en `<main>` + Footer), **6 enlaces** enfocables en `<main>`, `#proposito` *Who we are* sin `"exclusivamente"`, `#soluciones` con 3 filas y preview en `/assets/home-solutions/`, `#resiliencia` con nuevo encabezado, `#postventa` interactivo, ausencia de `#ahorro`/`#cierre`/`SavingsVisual`/`SpotlightCard`, y cifras verificadas (`+5`, `+100`, `37`, `24/7`).
- **Tests eliminados:** `src/components/__tests__/SavingsVisual.test.tsx` (sus componentes dejan de existir por `RF-20`).
- **Validaciones globales finales:** `npm test` (incluyendo `palette-audit.test.ts` con `0` colores retirados), `npm run typecheck`, `npm run build` y verificación visual en navegador real (`360 px` y `1440 px`, con y sin `prefers-reduced-motion`).
