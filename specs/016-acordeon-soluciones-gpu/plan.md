# Plan Técnico — Spec 016: Rediseño GPU-only de los acordeones fotográficos (`#soluciones` y `/tecnologias`)

Spec de referencia: [spec.md](./spec.md) (`Estado: aprobada`)

---

## 1. Arquitectura general y mapa de archivos

La arquitectura sustituye por completo el motor Flexbox/Grid (`flex-grow` + `grid-template-rows` + `border-color` + `box-shadow` animados) de ambos acordeones por un **escenario fijo 100 % componible en GPU** gobernado por un módulo de geometría y estado puro compartido.

| Archivo | Acción | Responsabilidad | RF / RNF cubiertos |
| :--- | :--- | :--- | :--- |
| `src/lib/gpu-accordion-logic.ts` | **Crear** | Módulo puro y determinista (sin acceso a `window`, `document` ni reloj) que calcula las proporciones, expresiones CSS `calc(a% + bpx)` para `clip-path: inset(...)` y traslaciones GPU `translate3d(...)`, resolución de `expandedIndex` único, parseo seguro de `clip-path` computado y fallback geométrico en JSDOM. | RF-1..RF-5, RF-9..RF-11, RNF-1, RNF-3, CL-1..CL-3 |
| `src/lib/__tests__/gpu-accordion-logic.test.ts` | **Crear** | Suite unitaria exhaustiva del módulo puro: invariantes de suma `100 %`, brecha constante `14 px`/`12 px` en todo `t ∈ [0, 1]`, parseo de `clip-path` en `px`, `%` y `calc(...)`, fallback JSDOM y prioridad determinista de `expandedIndex`. | RF-1..RF-5, RF-9..RF-11, CL-1..CL-3 |
| `src/lib/hero-morph-logic.ts` | **Modificar** | Alinear `HERO_MORPH_PREVIEW_RADIUS_PX` y `HERO_MORPH_ROW_RADIUS_PX` a `20` (radio real de las tarjetas de `#soluciones`, Nota QA #1) y permitir radio configurable coherente al resolver el origen del morph. | RF-10, CL-3 |
| `src/__tests__/hero-morph-logic.test.ts` | **Modificar** | Actualizar las aserciones heredadas de radio (`12` / `10` → `20`, líneas 75–76 y tests de `resolveMorphOriginRect`) conservando todos los contratos de Spec 012. | RF-10, CL-3 |
| `src/app/page.tsx` | **Modificar** | Integrar el estado único `expandedIndex` (`pointerenter`/`pointerleave` en contenedor, `focus`/`blur` con distinción `:focus-visible`, reseteo en `popstate`/morph), inyectar variables CSS de geometría GPU por tarjeta y capturar el rectángulo visible recortado mediante `resolveVisibleAccordionSlotRect` en `handleSolutionRowClick`. | RF-1..RF-10, RF-12..RF-15, CL-1..CL-8 |
| `src/app/home.css` | **Modificar** | Reemplazar el acordeón Flexbox de `#soluciones` por capas `position: absolute; inset: 0` en `@media (min-width: 900px) and (hover: hover)`, tarjetas limpias sin `border` ni `box-shadow` animado, anillo `:focus-visible` concéntrico dual-tono sin recorte, coreografía vertical pura por `translate3d`, `ScrollReveal` vertical-only (`0 ms` retardo en hover), pila estática en `@media (max-width: 899px), (hover: none)` y modo estable en `prefers-reduced-motion: reduce`. | RF-1..RF-10, RF-12..RF-15, RNF-1..RNF-5 |
| `src/app/__tests__/HomePage.test.tsx` | **Modificar** | Reemplazar las aserciones CSS heredadas de Flexbox (`flex: 1 1 0%`, `flex-grow: 1.85`, `max-width: 768px`) por contratos GPU-only (`clip-path`, `translate3d`, `0` `flex-grow`/`grid-template-rows`/`box-shadow`, `min-width: 900px` + `hover: hover`, tarjetas sin borde exterior) y añadir pruebas de interacción de `expandedIndex`, brechas y teclado. | RF-1..RF-10, RF-12..RF-15, RNF-1..RNF-5 |
| `src/__tests__/hero-morph-transition.test.tsx` | **Modificar** | Actualizar contratos de origen (radio `20 px`, captura de `clip-path` computado a mitad de expansión y fallback determinista por `expandedIndex` en JSDOM, limpieza de estado tras `popstate`) y aserciones CSS GPU de `#soluciones`. | RF-10, CL-3, CL-4 |
| `src/components/TecnologiasLab.tsx` | **Modificar** | Integrar el mismo patrón de `expandedIndex` único sobre las 4 tarjetas (`tablist`/`tab` + `ArrowLeft`/`ArrowRight`/`Home`/`End`), separar el ancla del punto indicador superior derecho (`translate3d(-R_i, 0, 0)`) e inyectar variables CSS GPU por tarjeta sin alterar el simulador ni el `ScrollReveal` envolvente. | RF-1..RF-8, RF-11..RF-15, CL-1, CL-2, CL-4..CL-8 |
| `src/components/tecnologias.css` | **Modificar** | Migrar `.sw-tech-tablist` y `.sw-tech-tab` al escenario GPU-only de 4 ranuras (`12 px` brecha, `18 px` radio, sin `border` ni `box-shadow` animado), anchos independientes para título y descripción (Nota QA #2), punto indicador sincronizado vía `translate3d(-R_i, 0, 0)`, anillo `:focus-visible` concéntrico sin recorte, grilla `2×2` en `@media (max-width: 899px), (hover: none)` y modo estable en `prefers-reduced-motion: reduce`. | RF-1..RF-8, RF-11..RF-15, RNF-1..RNF-5 |
| `src/components/__tests__/TecnologiasLab.test.tsx` | **Modificar** | Añadir pruebas unitarias/UI y de contrato CSS del acordeón GPU de 4 tarjetas (estado único, cruce de brecha, teclado `Arrow*`/`Home`/`End` + `:focus-visible` vs clic de ratón, `onError` en tarjetas del acordeón, `0` `flex-grow`/`grid-template-rows`/`box-shadow`, corte `900 px`/`hover: none`, `0` colores retirados). | RF-1..RF-8, RF-11..RF-15, RNF-1..RNF-5 |

---

## 2. Diseño del módulo puro (`src/lib/gpu-accordion-logic.ts`)

Todas las funciones son **puras y deterministas** (no acceden a `window`, `document` ni `Date.now()`).

### 2.1 Configuraciones inmutables

```ts
export interface GpuAccordionConfig {
  readonly count: number;
  readonly gapPx: number;
  readonly borderRadiusPx: number;
  readonly expandedWeight: number;
  readonly compressedWeight: number;
}

export const GPU_ACCORDION_DESKTOP_MIN_PX = 900;
export const GPU_ACCORDION_DURATION_MS = 950;
export const GPU_ACCORDION_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export const GPU_ACCORDION_DETAILS_ENTER_DELAY_MS = 150; // rango 140–160 ms
export const GPU_ACCORDION_DETAILS_ENTER_MS = 720;       // rango 680–760 ms
export const GPU_ACCORDION_DETAILS_EXIT_MS = 360;        // rango 320–420 ms, retardo 0 ms

export const SOLUTIONS_ACCORDION_CONFIG: GpuAccordionConfig = {
  count: 3,
  gapPx: 14,
  borderRadiusPx: 20,
  expandedWeight: 1.85,
  compressedWeight: 0.78,
};

export const TECNOLOGIAS_ACCORDION_CONFIG: GpuAccordionConfig = {
  count: 4,
  gapPx: 12,
  borderRadiusPx: 18,
  expandedWeight: 2.35,
  compressedWeight: 0.76,
};
```

### 2.2 Algoritmo exacto de ranuras y expresiones CSS GPU (`RF-1`, `RF-4`, `RF-5`, `RF-9`, `RF-11`)

Para una configuración `(N, g, r, wE, wC)` y un índice activo `expandedIndex ∈ [0, N-1] | null`:

```text
totalGapPx = (N - 1) * g
Si expandedIndex === null:
  share[i] = 1 / N   para todo i en 0..N-1
Si no:
  totalWeight = wE + (N - 1) * wC
  share[i] = (i === expandedIndex) ? (wE / totalWeight) : (wC / totalWeight)

Para cada tarjeta i en 0..N-1:
  leftShare  = sum_{j < i} share[j]
  widthShare = share[i]
  rightShare = 1 - leftShare - widthShare

  leftPct  = leftShare * 100
  leftPx   = i * g - leftShare * totalGapPx
  rightPct = rightShare * 100
  rightPx  = (N - 1 - i) * g - rightShare * totalGapPx

  // Sintaxis homogénea `calc(A% + Bpx)` en TODOS los bordes y estados
  // para garantizar interpolación sub-píxel GPU idéntica en Chromium/Firefox/WebKit:
  leftExpr  = formatLinearCalc(leftPct, leftPx)
  rightExpr = formatLinearCalc(rightPct, rightPx)

  // Centro de la fotografía: desplazamiento ΔX desde el 50 % del escenario
  // ΔX_i = (L_i - R_i) / 2
  mediaShiftExpr = formatLinearCalc((leftPct - rightPct) / 2, (leftPx - rightPx) / 2)

  // Margen derecho negado para anclar el punto indicador superior derecho (/tecnologias)
  negRightExpr = formatLinearCalc(-rightPct, -rightPx)

  // Clip-paths concéntricos (0px exterior, 2px banda #2a7d81, 4px interior para :focus-visible;
  // y 2px interior para acento Aqua Splash en pestaña seleccionada de /tecnologias)
  slotClipPath         = `inset(0px ${rightExpr} 0px ${leftExpr} round ${r}px)`
  innerAccentClipPath  = `inset(2px ${formatLinearCalc(rightPct, rightPx + 2)} 2px ${formatLinearCalc(leftPct, leftPx + 2)} round ${r - 2}px)`
  focusInnerClipPath   = `inset(4px ${formatLinearCalc(rightPct, rightPx + 4)} 4px ${formatLinearCalc(leftPct, leftPx + 4)} round ${r - 4}px)`
```

**Demostración de brecha constante en todo fotograma `t ∈ [0, 1]`:**
Dado que `leftExpr(i+1)` y `rightExpr(i)` se interpolan linealmente por `t` bajo la misma curva `cubic-bezier(0.22, 1, 0.36, 1)` y duración `950 ms`, la distancia horizontal entre el borde derecho de la tarjeta `i` y el borde izquierdo de la tarjeta `i+1` cumple en todo instante:
`L_{i+1}(t) - (100% - R_i(t)) = (1 - t) * g + t * g === g` (`14,0000 px` en `#soluciones`, `12,0000 px` en `/tecnologias`), con **`0` redondeo entero de Flexbox** y **`0` vibración `±1 px`**.

### 2.3 Estado determinista único `expandedIndex` (`RF-2`, `RF-3`, `RF-8`, `CL-1`, `CL-2`, `CL-4`)

```ts
export type AccordionInteractionSource = "pointer" | "keyboard" | null;

export interface AccordionFocusState {
  readonly hoveredIndex: number | null;
  readonly keyboardFocusedIndex: number | null;
  readonly lastSource: AccordionInteractionSource;
}

export function resolveAccordionExpandedIndex(
  state: AccordionFocusState,
  count: number,
): number | null
```

- Valida índices finitos dentro de `[0, count - 1]`.
- Si `lastSource === "pointer"` y `hoveredIndex` es válido → retorna `hoveredIndex`.
- Si `lastSource === "keyboard"` y `keyboardFocusedIndex` es válido → retorna `keyboardFocusedIndex`.
- Fallback: `hoveredIndex ?? keyboardFocusedIndex ?? null`.
- **Cruce de brechas (`RF-3`, `CL-1`):** cada tarjeta solo escucha `onPointerEnter` (ignorando `pointerType === "touch"`). **Ninguna tarjeta limpia `hoveredIndex` en su propio `onPointerLeave`**; únicamente el contenedor completo del acordeón ejecuta `onPointerLeave` → `hoveredIndex = null`. Así, cruzar los `14 px` o `12 px` entre tarjetas mantiene el índice anterior intacto hasta entrar en la tarjeta vecina.
- **Distinción `:focus-visible` vs foco residual de clic / `popstate` (`RF-8`, `CL-4`):**
  - Se mantiene una bandera local `lastInputWasKeyboardRef` actualizada en `keydown` (`Tab`, `ArrowLeft`, `ArrowRight`, `Home`, `End`) → `true` y en `pointerdown` → `false`.
  - Al recibir `onFocus` una tarjeta, solo se activa `keyboardFocusedIndex = index` si `el.matches(":focus-visible")` (en `try/catch`) **o** `lastInputWasKeyboardRef.current === true` (asegurando comportamiento idéntico en navegadores reales y en JSDOM).
  - Un clic de ratón (`pointerdown` → `focus`) nunca deja `keyboardFocusedIndex` atascado; al retirar el cursor del acordeón o al volver por `popstate`, el acordeón retorna limpiamente a reposo (`null`).

### 2.4 Captura exacta del rectángulo visible para Hero Morph (`RF-10`, `CL-3`)

```ts
export interface ParsedClipInsetPx {
  readonly topPx: number;
  readonly rightPx: number;
  readonly bottomPx: number;
  readonly leftPx: number;
}

export function parseClipPathInsetPx(
  clipPath: string | null | undefined,
  containerWidth: number,
  containerHeight: number,
): ParsedClipInsetPx | null

export interface VisibleSlotRectInput {
  readonly stageRect: ViewportRect | null;
  readonly cardRect: ViewportRect | null;
  readonly computedClipPath: string | null | undefined;
  readonly isHorizontalGpuMode: boolean;
  readonly slotIndex: number;
  readonly expandedIndex: number | null;
  readonly config: GpuAccordionConfig;
}

export function resolveVisibleAccordionSlotRect(
  input: VisibleSlotRectInput,
): ViewportRect | null
```

**Algoritmo:**
1. Si `!isHorizontalGpuMode` (móvil `<= 899 px` o táctil `hover: none`), retorna `cardRect` directamente.
2. En modo horizontal GPU (`>= 900 px` y `hover: hover`), si `stageRect` es válido (`width > 0`, `height > 0`):
   - Intenta `parseClipPathInsetPx(computedClipPath, stageRect.width, stageRect.height)` (soporta valores resueltos en `px` durante una transición activa en navegadores reales, porcentajes `%` y expresiones `calc(a% ± bpx)`).
   - Si el resultado produce `width > 0` y `height > 0`, retorna `{ top: stageRect.top + topPx, left: stageRect.left + leftPx, width: stageRect.width - leftPx - rightPx, height: stageRect.height - topPx - bottomPx }` — capturando con precisión sub-píxel el rectángulo real incluso a los `300 ms` de una expansión en vuelo (`CL-3`).
   - Si `computedClipPath` es vacío, `"none"` o no parseable (caso JSDOM en tests), aplica el **fallback determinista** calculando la geometría en píxeles de `slotIndex` bajo `expandedIndex` mediante `computeAccordionSlotGeometryPx(config, slotIndex, expandedIndex, stageRect.width)` y devuelve `{ top: stageRect.top, left: stageRect.left + leftPx, width: widthPx, height: stageRect.height }`.
3. `src/lib/hero-morph-logic.ts` actualiza `HERO_MORPH_PREVIEW_RADIUS_PX = 20` y `HERO_MORPH_ROW_RADIUS_PX = 20` (Nota QA #1) para que el overlay Hero Morph arranque exactamente con las esquinas `20 px` de la tarjeta de `#soluciones` sin salto visual `20 px → 12 px`.

---

## 3. Diseño visual y de capas CSS (100 % GPU, sin vibración ni recortes)

### 3.1 Capas por tarjeta (válido para `#soluciones` y `/tecnologias`)

En escritorio (`@media (min-width: 900px) and (hover: hover)`):

1. **Capa exterior de tarjeta** (`position: absolute; inset: 0; border: 0; box-shadow: none; clip-path: var(--gpu-slot-clip); will-change: clip-path; transition: clip-path 950ms cubic-bezier(0.22, 1, 0.36, 1) 0ms`):
   - Recibe hit-testing nativo únicamente dentro de su ranura visible.
   - En reposo/hover tiene fondo oscuro arquitectónico `#0b1526`.
   - En `:focus-visible` (o `.is-keyboard-focused`) pinta el aro exterior de contraste `#2a7d81` (`4,73:1` sobre `#ffffff`, `4,17:1` sobre `#edf1f4`) en los `2 px` perimetrales externos.
2. **Capa de aro interior Aqua Splash** (`position: absolute; inset: 0; pointer-events: none; clip-path: var(--gpu-accent-clip); background: #85ced1; opacity: 0 → 1`):
   - Se enciende en `:focus-visible` (formando un **doble anillo `#2a7d81` + `#85ced1` con contraste `> 10:1` sobre fotos oscuras y `> 4,1:1` sobre fondos claros**, 100 % contenido dentro de la ranura visible en sus 4 lados sin recortarse jamás) y sutilmente (`opacity: 0.9` en `2 px` interiores) en la pestaña seleccionada (`.is-active`) de `/tecnologias` (`RF-6`, `RF-8`, `RF-11`).
3. **Superficie interior de tarjeta** (`position: absolute; inset: 0; clip-path: var(--gpu-surface-clip)` — coincide con `--gpu-slot-clip` en estado normal, se retrae `2 px` en `.is-active` de `/tecnologias` y `4 px` en `:focus-visible`):
   - **Media wrapper** (`width: 100%; height: 100%; transform: translate3d(var(--gpu-media-x), 0, 0); transition: transform 950ms cubic-bezier(0.22, 1, 0.36, 1) 0ms`):
     - Contiene la fotografía con ancho constante (`62 %` en `#soluciones`, `56 %` en `/tecnologias`, centrada en `left: 50%; transform: translate3d(-50%, 0, 0)`), `height: 100%; object-fit: cover;` (`center 48%` en `#soluciones`, `center center` en `/tecnologias`). Cubre siempre el `100 %` de la ranura incluso en máxima expansión (`54,25 %` / `50,76 %`) con **`0` recálculo de `object-fit`**.
   - **Velo oscuro arquitectónico (*scrim*)** (`position: absolute; inset: 0; pointer-events: none`): gradiente inferior oscuro para contraste WCAG AA `>= 4,5:1`.
   - **Ancla del punto indicador activo (solo `/tecnologias`, Nota QA #2):** capa `position: absolute; inset: 0; pointer-events: none; transform: translate3d(var(--gpu-neg-right-x), 0, 0); transition: transform 950ms cubic-bezier(0.22, 1, 0.36, 1) 0ms` cuyo borde derecho coincide exactamente con el borde derecho `100% - R_i` de la ranura visible. Dentro vive `.sw-tech-accordion-indicator` en `top: 14px; right: 14px;` (`10 px`, `#85ced1`), moviéndose a `60/120 fps` sin recortarse nunca.
   - **Ancla de contenido izquierdo** (`position: absolute; inset: 0; pointer-events: none; transform: translate3d(var(--gpu-left-x), 0, 0); transition: transform 950ms cubic-bezier(0.22, 1, 0.36, 1) 0ms`):
     - Posiciona en la esquina inferior izquierda la columna de texto (`display: flex; flex-direction: column; justify-content: flex-end; gap: ...`) trasladada verticalmente en reposo por `transform: translate3d(0, var(--gpu-rest-y), 0)` y elevada a `translate3d(0, 0, 0)` al expandirse (`950 ms cubic-bezier(0.22, 1, 0.36, 1)`).
     - **Acento interior Aqua Splash en `#soluciones`:** barra interior sutil (`32px × 3px`, `border-radius: 999px`, `#85ced1`) sobre el título que entra por `opacity` + `scaleX(0.35 → 1)` en estado activo.
     - **Anchos independientes de título y descripción (Nota QA #2):**
       - En `/tecnologias`: el título (`.sw-tech-accordion-title`) tiene ancho estable acotado a la ranura comprimida (`width: min(176px, calc(16.41% - 14px))`, tipografía fluida `clamp(0.88rem, 1.12vw, 1.14rem)`, padding lateral compacto `clamp(12px, 1.4vw, 20px)`) de modo que `Batería Huawei LUNA2000` se lea íntegro en 2 líneas limpias incluso a `900 px` sin recortarse ni refluir; la descripción (`.sw-tech-accordion-desc`) tiene su propio ancho estable acotado a la ranura expandida (`width: min(44ch, calc(50.76% - 40px))`).
       - En `#soluciones`: el título (`.home-solution-title`) tiene `max-width: min(240px, calc(22.875% - 32px))` y la descripción + pista `Ver solución ↗` tienen `width: min(44ch, calc(54.25% - 56px))`.
     - **Detalles sin `grid-template-rows` (`RF-7`):** los detalles permanecen siempre en su altura natural dentro del flujo flex (imposibilitando cualquier solapamiento con el título al expandirse), ocultos en reposo con `opacity: 0; transform: translate3d(0, 14px, 0);` y revelados al expandir con `opacity: 1; transform: translate3d(0, 0, 0);` (`150 ms` retardo, `720 ms` entrada; `0 ms` retardo, `360 ms` salida).

### 3.2 Convivencia con `ScrollReveal` (`RF-12`, `CL-8`)

- **En `#soluciones`:** se conservan los 3 `<ScrollReveal as="li" className="home-solution-item" variant="card" delayMs={480} staggerIndex={index}>` (preservando la prueba de cascada `480 / 620 / 760 ms`). En `@media (min-width: 900px) and (hover: hover)`, cada `<li>` es `position: absolute; inset: 0; pointer-events: none;` y su estado oculto sobrescribe `transform` a **vertical puro `translate3d(0, 46px, 0)` sin `scale(0.965)`** (evitando cualquier contracción horizontal hacia el centro del escenario). El enlace interior `.home-solution-row` (`pointer-events: auto`) porta la transición `clip-path 950ms cubic-bezier(0.22, 1, 0.36, 1) 0ms`, 100 % desacoplada de `--sw-reveal-delay`.
- **En `/tecnologias`:** el único `<ScrollReveal variant="card" delayMs={480}>` ya envuelve el escenario completo `.sw-tech-tablist` como una sola unidad coherente (preservando `12 px` internos intactos y `0 ms` de retardo en los botones `.sw-tech-tab` interiores).

### 3.3 Modo estático táctil (`<= 899 px` o `hover: none`) y `prefers-reduced-motion: reduce` (`RF-13`, `RF-14`, `CL-5`, `CL-7`)

- `@media (max-width: 899px), (hover: none)`:
  - Desactiva `position: absolute`, `clip-path`, `will-change` y todas las traslaciones de ranura (`transform: none`).
  - `#soluciones`: pila vertical `flex-direction: column; height: auto; gap: 16px;`, `min-height: 270px` por tarjeta, `<img>` a ancho completo, título + descripción + `Ver solución ↗` siempre visibles (`opacity: 1`), `outline: 2px solid #2a7d81; outline-offset: 3px` en `:focus-visible`.
  - `/tecnologias`: grilla `2×2` (`grid-template-columns: repeat(2, minmax(0, 1fr)); height: auto; gap: 10px;`, `min-height: 176px` y `164px` en `<= 560px`), indicador Aqua Splash en `top: 12px; right: 12px;` y descripción de `.is-active` visible estáticamente (`opacity: 1`).
- `@media (prefers-reduced-motion: reduce)`:
  - Todas las transiciones a `none`.
  - En modo escritorio horizontal, las variables de recorte y desplazamiento se fijan al estado de reposo igualitario (`1/3` en `#soluciones`, `1/4` en `/tecnologias`) para evitar cualquier salto geométrico al pasar el cursor o enfocar.
  - En `#soluciones`, `:hover` y `:focus-visible` muestran `.home-solution-accordion-details` instantáneamente (`opacity: 1; transform: none;`) y el clic navega directamente sin Hero Morph.
  - En `/tecnologias`, `.is-active`, `:hover` y `:focus-visible` muestran `.sw-tech-accordion-desc-wrap` instantáneamente (`opacity: 1; transform: none;`).

---

## 4. Decisiones técnicas justificadas (y alternativas descartadas)

1. **`clip-path: inset(0px calc(R% + Rpx) 0px calc(L% + Lpx) round r)` + variables CSS calculadas en lugar de FLIP con `scaleX` o `ResizeObserver`:**
   - *Alternativa descartada A (`scaleX` inverso):* distorsiona `border-radius` (esquinas elípticas durante la animación) y exige contrarrestar `scaleX` en hijos con cálculos de píxeles dependientes de `ResizeObserver`.
   - *Alternativa descartada B (`ResizeObserver` + píxeles inline):* provoca salto inicial o discrepancia SSR/CSR antes de la primera medición en cliente (`RNF-3`).
   - *Decisión elegida:* `calc(A% + Bpx)` puro renderizado idéntico en SSR y CSR, esquinas siempre circulares (`20 px` / `18 px`), hit-testing nativo recortado y cero `ResizeObserver`.
2. **Doble `clip-path` concéntrico para el anillo `:focus-visible` (`#2a7d81` + `#85ced1`) en lugar de `outline` o `box-shadow: inset`:**
   - *Alternativa descartada:* `outline` queda recortado en los bordes interiores de capas con `clip-path`, y `box-shadow: inset` sobre la capa completa del escenario queda fuera de la ranura recortada y dispara repintado.
   - *Decisión elegida:* capa exterior `#2a7d81` (`0 px`) + capa media `#85ced1` (`2 px`) + superficie interior retraída (`4 px`) usando únicamente `clip-path` y `opacity`: 4 lados visibles con contraste `> 4,1:1` sobre blanco/platino y `> 10:1` sobre foto oscura, 100 % GPU.
3. **Columna flex con flujo natural desplazada por `translate3d(0, var(--gpu-rest-y), 0)` en lugar de `position: absolute` separado para título y descripción:**
   - *Alternativa descartada:* posicionar título y descripción de forma absoluta con un `ΔY` fijo puede causar solapamiento si el usuario cambia tamaño de fuente o zoom del navegador.
   - *Decisión elegida:* en estado expandido la columna regresa a `translate3d(0, 0, 0)` con flujo flex normal entre título y descripción, haciendo matemáticamente imposible el solapamiento a cualquier ancho (`900–1440 px+`) o nivel de zoom.
4. **Umbral unificado de modo horizontal GPU en `@media (min-width: 900px) and (hover: hover)` en lugar de `769 px`:**
   - *Alternativa descartada:* a `769 px`, las ranuras comprimidas de `/tecnologias` caen a `~110 px`, insuficiente para títulos como `Batería Huawei LUNA2000`, y tabletas táctiles de `1024 px` con `hover: none` quedarían atrapadas esperando hover.
   - *Decisión elegida:* `>= 900 px` con `hover: hover` unifica el umbral con Spec 012 y `home.css` (`max-width: 899px`), protege la legibilidad en `/tecnologias` y garantiza experiencia táctil inmediata en tabletas.

---

## 5. Estrategia de tests (Vitest + Testing Library + verificación en navegador real)

Coherente con el stack del proyecto (**Next.js + React + Vitest + jsdom + Playwright/navegador real**):

1. **Tests unitarios puros (`src/lib/__tests__/gpu-accordion-logic.test.ts`, `src/__tests__/hero-morph-logic.test.ts`):**
   - Exactitud de proporciones (suma `= 1`, brecha `14 px`/`12 px` constante en `t = 0, 0.25, 0.5, 0.75, 1`), formato homogéneo `calc(...)`, `resolveAccordionExpandedIndex` (prioridad puntero/teclado, límites), `parseClipPathInsetPx` (`px`, `%`, `calc`, `"none"`, inválidos), `resolveVisibleAccordionSlotRect` (vuelo intermedio, reposo, expandida, fallback JSDOM, modo móvil) y constantes `20 px` de Hero Morph.
2. **Tests de integración UI y contratos CSS (`HomePage.test.tsx`, `hero-morph-transition.test.tsx`, `TecnologiasLab.test.tsx`):**
   - Interacción real con `fireEvent.pointerEnter` / `pointerLeave` / `keyDown` / `focus` / `blur` / `click`: `expandedIndex` único, cruce de brechas sin retorno prematuro, prioridad hover vs foco, diferenciación clic de ratón vs `:focus-visible`, reseteo tras `popstate`, captura exacta del rectángulo visible para Hero Morph (reposo, expandida, mitad de transición y móvil) y `onError` en imágenes.
   - Auditoría estática de `home.css` y `tecnologias.css`: cero `flex-grow`, cero `grid-template-rows`, cero `box-shadow` animado en ambos acordeones, presencia de `clip-path`, `950ms cubic-bezier(0.22, 1, 0.36, 1)`, `320–420ms` salida con `0ms` retardo, `@media (min-width: 900px) and (hover: hover)`, `@media (max-width: 899px), (hover: none)`, `prefers-reduced-motion: reduce`, `0` colores retirados (`findRetiredPaletteMatches`), `0` `text-transform: uppercase`.
3. **Verificación final (`npm test`, `npm run build` y navegador real):**
   - Pruebas completas en verde + build limpio de producción + inspección visual/funcional en `1440×900`, `960×768` y `360×640` comprobando `0` vibraciones `±1 px`, `0` errores de consola/hidratación, anillo de foco en los 4 lados y Hero Morph `1:1`.
