# Plan Técnico — Spec 003: Mapa interactivo de cobertura en las 37 comunas de Santiago

Basado en `specs/003-mapa-cobertura-santiago/spec.md` (`Estado: aprobada`, revisión de cambio `37 comunas` con polígonos fieles a la cartografía de referencia y ola expansiva recortada por comuna).
Stack del proyecto: Next.js 15 (App Router), React 19, TypeScript 5.7, Vitest 5 + Testing Library + jsdom y hojas CSS modulares sin dependencias externas nuevas.
Imagen de referencia cartográfica: `C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1795572120387_118a2858.jpg`.

---

## 1. Archivos y responsabilidades

### Módulos del mapa (actualizados para 37 polígonos fieles + ola comunal recortada)

| Archivo | Responsabilidad | RF / RNF cubiertos |
|---|---|---|
| `src/lib/santiago-map-data.ts` | Catálogo topológico fiel e inmutable de las **37 comunas de Santiago** trazadas 1:1 desde la imagen de referencia con fronteras compartidas exactas (sin grietas ni solapamientos, capturando los brazos y siluetas características de `Padre Hurtado`, `San José de Maipo`, `Pirque`, `Lo Barnechea`, `Pudahuel`, `Maipú`, `San Bernardo`, `Quilicura` y `Huechuraba`, norte arriba en `viewBox` proporcional `1000 × 820`); extracción automática de bordes exteriores (`OUTER_CONTOUR_SEGMENTS` / `OUTER_SILHOUETTE_PATH_D`) vs. divisiones internas; función pura `computeVisualCenter(polygon)` (polo de inaccesibilidad / centro visual estrictamente interior con holgura máxima a los bordes); función pura `computePolygonMaxRadius(center, polygon)` para cubrir el `100 %` de la comuna con la ola expansiva; generador determinista de matriz hexagonal de puntos (`generateSilhouetteDotMatrix`) recortada a la unión de los 37 polígonos; orden alfabético español (`Cerrillos` → `Vitacura`, `Ñuñoa` entre `Maipú` y `Padre Hurtado`); y los **8 arcos estáticos deterministas** actualizados dentro de las 37 comunas (`REDUCED_MOTION_STATIC_ARCS`). | RF-9, RF-10, RF-12, RF-17, RF-18 |
| `src/lib/santiago-map-logic.ts` | Funciones puras de simulación y estado con reloj (`nowMs`) y generador aleatorio (`rng`) explícitos: selección de pares aleatorios `origen ≠ destino` entre las 37 comunas con distancia `>= 15 %` del ancho del mapa (`pickRandomBeamPair`), cálculo y subdivisión Bézier de estela (`computeQuadraticControlPoint`, `computeBezierSubpath`), avance de `3`–`5` haces (`1,4 s`–`2,4 s`) y ondas de llegada (`0,7 s`) (`advanceSignalSimulation`, `shiftSimulationClock`), función pura `computeCommunalWaveState(progress, maxRadius)` (radio expansivo `4 → maxRadius`, opacidad de ola, destello de superficie y destello de borde comunal), máquina de estados determinista de interacción/teclado sobre los 37 polígonos (`mapInteractionReducer`, `getActiveLabelCommuneId`), detección de polígono/nodo más cercano (`findCommuneAtPoint`) y reposicionamiento/clamping de la etiqueta flotante (`computeClampedLabelPosition`). | RF-10 a RF-18, RNF-4 |
| `src/components/SantiagoCoverageMap.tsx` | Componente cliente SVG (`viewBox="0 0 1000 820"`, `preserveAspectRatio="xMidYMid meet"`): capas estáticas memoizadas con `React.memo` (`<defs>` con los 37 `<clipPath id="sw-commune-clip-{id}">` y `<radialGradient id="sw-wave-gradient">`, capa de base y divisiones internas en `#b6c2cc`, `SilhouetteDotMatrixLayer` en platino atenuado `#b6c2cc` y contorno exterior nítido en `#b6c2cc`); capa de **olas expansivas comunales** (`aria-hidden="true"`) donde cada impacto de haz se recorta estrictamente al `<clipPath>` de su comuna destino (ola radial Aqua Volt `#2dd4bf` + destello de superficie/borde durante `0,7 s`, sin invadir comunas vecinas ni alterar la selección del usuario); capa interactiva de **37 polígonos `<path>` + nodos centrales** con *roving tabindex* (1 sola parada de `Tab` recorriendo `Cerrillos` → `Vitacura`), sin ningún `<text>` fijo en reposo; capa de 8 arcos estáticos (movimiento reducido) o `3`–`5` haces animados en `requestAnimationFrame` (`pointer-events: none`); pausa automática vía `IntersectionObserver` + `document.visibilityState`; tooltip flotante en `#142026` con solo el nombre oficial de la comuna y clamping dinámico (`ResizeObserver`); y región `aria-live="polite"`. | RF-5, RF-9 a RF-19, RNF-1 a RNF-5 |
| `src/components/santiago-coverage-map.css` | Estilos modulares **Platino & Aqua Volt** del contenedor del mapa, trazos diferenciados de contorno exterior vs. límites internos en `#b6c2cc`, puntos de matriz atenuados, polígonos interactivos (transparente en reposo, relleno suave Aqua Volt + borde `#2dd4bf` + nodo central `#2dd4bf` + halo + foco `2 px` en `#2dd4bf` cuando está activo/enfocado), etiqueta flotante `#142026`, adaptabilidad `360×640` / `640×360` / `1440 px+` y `@media (prefers-reduced-motion: reduce)`. Cero colores retirados. | RF-5, RF-9, RF-10, RF-14, RF-16, RF-17, RF-18, RF-19, RNF-1 a RNF-5 |

### Archivos editoriales, de páginas y documentación (unificación global a `37 comunas` — RF-20)

| Archivo | Cambios concretos | RF / RNF cubiertos |
|---|---|---|
| `src/lib/home-data.ts` | Actualizar `HOME_METRICS[2]` (`value: "37"`, `label: "comunas de Santiago"`), `HOME_COVERAGE.heading` (`"Llegamos con energía solar a las 37 comunas de Santiago"`), `HOME_COVERAGE.subcopy` (`"... casas urbanas y rurales de las 37 comunas de Santiago, con cotización transparente en pesos chilenos (CLP)."`), y `HOME_SAVINGS.highlights[1]` (`"... en las 37 comunas de Santiago."`). Mantener `collectHomeCopyStrings()` auditando 0 términos prohibidos, 0 `%` y 0 emojis. | RF-7, RF-8, RF-20, RNF-3 |
| `src/app/page.tsx` | Actualizar el resaltado `tabular-num` en el titular de `#cobertura` de `"52"` a `"37"`, manteniendo las 8 secciones en orden (`hero`, `purpose`, `coverage`, `solutions`, `benefits`, `savings`, `closing`, `footer`), `data-navbar-dark-section="true"` en `#cobertura` y el destino `#soluciones` de `Explorar`. | RF-1 a RF-8, RF-20 |
| `src/lib/footer-data.ts` | Actualizar `FOOTER_BRAND.coverageBadge` a `"37 comunas · Santiago"` y `FOOTER_BRAND.description` a `"... para casas urbanas y rurales en las 37 comunas de Santiago."`. | RF-20, RNF-3 |
| `src/app/nosotros/page.tsx` | Alinear los ejemplos del tercer pilar (`Experiencia en Santiago Urbano y Rural`) con comunas pertenecientes a las 37 comunas de Santiago (`Las Condes`, `Vitacura`, `Lo Barnechea`, `La Reina`, `Ñuñoa`, `Pirque`, `San José de Maipo`, `Padre Hurtado` y `San Bernardo`), conservando intactos los 3 pilares, diseño y CTA. | RF-3, RF-20 |
| `DESIGN.md` | Actualizar las referencias de cobertura territorial de `52 comunas` a `37 comunas` manteniendo los `7` módulos oscuros de contraste y las `8` secciones de Inicio. | RF-20, RNF-6 |

### Suite de tests a actualizar (TDD estricto)

| Archivo de test | Qué verifica | RF / RNF cubiertos |
|---|---|---|
| `src/lib/__tests__/santiago-map-data.test.ts` | Exactamente las 37 comunas oficiales sin duplicados ni omisiones (tildes y eñes), polígonos válidos (`>= 4` vértices, área positiva, dentro de `1000 × 820`), centro visual (`computeVisualCenter`) estrictamente interior (`isPointInPolygon === true`) con holgura positiva al borde incluso en polígonos cóncavos (`Pudahuel`, `Puente Alto`, `San José de Maipo`, `Padre Hurtado`, `Huechuraba`, `Pirque`), `maxRadius` cubriendo todos los vértices de cada polígono, matriz de puntos determinista 100 % contenida en la unión de los 37 polígonos, bordes exteriores e internos no vacíos, orden alfabético español (`Cerrillos` primero, `Vitacura` último, `Ñuñoa` entre `Maipú` y `Padre Hurtado`) y los 8 arcos estáticos deterministas. | RF-9, RF-10, RF-12, RF-17, RF-18 |
| `src/lib/__tests__/santiago-map-logic.test.ts` | `pickRandomBeamPair` sobre las 37 comunas (`origen ≠ destino`, distancia `>= 15 %`), `advanceSignalSimulation` (`3`–`5` haces, `1400`–`2400 ms`, onda `700 ms`, `shiftSimulationClock` sin ráfagas), `computeCommunalWaveState` (`progress = 0 → 0.5 → 1` alcanza `maxRadius` y desvanece limpiamente), `mapInteractionReducer` iniciando en `"cerrillos"` con 37 comunas alfabéticas y prioridad determinista completa, y `computeClampedLabelPosition` en los 4 bordes y esquinas. | RF-10 a RF-18, RNF-4 |
| `src/components/__tests__/SantiagoCoverageMap.test.tsx` | Render de exactamente 37 polígonos `<path>` interactivos + 37 `<clipPath>` comunales + 0 elementos `<text>` visibles en reposo, sin selección inicial, hover/clic/toque sobre el polígono completo, tooltip con únicamente el nombre oficial, *roving tabindex* de 1 parada (`Cerrillos` → `Vitacura`, `Home`/`End`/`Enter`/`Espacio`/`Escape`), capa de ola expansiva recortada con `clipPath="url(#sw-commune-clip-...)"` sin alterar la selección activa del usuario, 8 arcos estáticos en movimiento reducido con conmutación en vivo, pausa/reanudación (`IntersectionObserver` + `visibilitychange`), y 0 colores retirados. | RF-5, RF-9 a RF-19, RNF-1 a RNF-5 |
| `src/lib/__tests__/home-data.test.ts`, `src/lib/__tests__/footer-data.test.ts`, `src/components/__tests__/Footer.test.tsx`, `src/app/__tests__/HomePage.test.tsx`, `src/app/__tests__/SubpagesPalette.test.tsx` | Unificación de `52` → `37 comunas` (`VERIFIED_HOME_NUMBERS = new Set(["5", "100", "37"])`, `FOOTER_BRAND`, `Footer`, `HomePage` con 37 comunas y 0 restos de `"52 comunas"`, coherencia en `Nosotros` y preservación intacta de `Cotizador`, `Soluciones` y `Financiamiento`). | RF-1 a RF-8, RF-20, RNF-3, RNF-6 |

### Archivos explícitamente NO modificados

- `src/app/cotizador/page.tsx` y `src/components/RoofMapPicker.tsx`: conservan intactas todas sus regiones, opciones de comunas, fórmulas CLP, validaciones, bloqueos y mapa de techo (`RF-3`, `RF-20`).
- `src/components/Navbar.tsx`, `src/components/navbar.css`, `src/lib/navbar-logic.ts`: la sincronización automática con `[data-navbar-dark-section="true"]` en `#cobertura` ya opera sin cambios (`RF-6`).
- `src/app/soluciones/page.tsx`, `src/app/soluciones/soluciones.css`, `src/app/financiamiento/page.tsx`, `src/lib/palette-audit.ts`: sin cambios.

---

## 2. Funciones puras y contratos de datos

### A. `src/lib/santiago-map-data.ts` (RF-9, RF-10, RF-12, RF-17, RF-18)

```ts
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface LineSegment2D {
  readonly from: Point2D;
  readonly to: Point2D;
}

export interface SantiagoCommunePolygon {
  readonly id: string;
  readonly name: string;
  readonly polygon: readonly Point2D[];   // polígono cerrado en viewBox 1000×820 (fronteras compartidas exactas)
  readonly pathD: string;                 // comando SVG "M x0 y0 L x1 y1 ... Z"
  readonly x: number;                     // centro visual estrictamente interior (polo de inaccesibilidad)
  readonly y: number;
  readonly clearance: number;             // distancia mínima positiva desde (x, y) a cualquier borde del polígono
  readonly maxRadius: number;             // distancia desde (x, y) al vértice más lejano + margen de cobertura 100%
}

export const MAP_VIEWBOX_WIDTH = 1000;
export const MAP_VIEWBOX_HEIGHT = 820;
export const RESTING_NODE_RADIUS_SVG = 3.8;

export const SANTIAGO_COMMUNE_COUNT = 37;
export const SANTIAGO_COMMUNES: readonly SantiagoCommunePolygon[]; // exactamente 37 comunas fieles a la imagen
export const REDUCED_MOTION_STATIC_ARCS: readonly (readonly [string, string])[]; // 8 pares en las 37 comunas

export function isPointInPolygon(point: Point2D, polygon: readonly Point2D[]): boolean;
export function pointToSegmentDistance(point: Point2D, a: Point2D, b: Point2D): number;
export function signedDistanceToPolygon(point: Point2D, polygon: readonly Point2D[]): number;
export function computeVisualCenter(
  polygon: readonly Point2D[],
  precision?: number,
): { readonly x: number; readonly y: number; readonly clearance: number };
export function computePolygonMaxRadius(
  center: Point2D,
  polygon: readonly Point2D[],
  paddingSvg?: number,
): number;
export function extractOuterContourSegments(
  communes?: readonly Pick<SantiagoCommunePolygon, "polygon">[],
): readonly LineSegment2D[];
export function generateSilhouetteDotMatrix(spacingSvg?: number): readonly Point2D[];
export function getAlphabeticalCommuneIds(
  communes?: readonly Pick<SantiagoCommunePolygon, "id" | "name">[],
): readonly string[];
```

### B. `src/lib/santiago-map-logic.ts` (RF-10 a RF-18, RNF-4)

Se preservan `pickRandomBeamPair`, `computeQuadraticControlPoint`, `computeBezierSubpath`, `createInitialSimulationState`, `advanceSignalSimulation`, `shiftSimulationClock`, `createInitialInteractionState`, `mapInteractionReducer`, `getActiveLabelCommuneId` y `computeClampedLabelPosition` (actualizados al nuevo ancho/alto `1000 × 820` y `37` comunas), y se añaden:

```ts
export interface CommunalWaveVisualState {
  readonly radius: number;              // 4 -> maxRadius durante progress ∈ [0, 1]
  readonly waveOpacity: number;         // pulso suave de la cresta radial
  readonly surfaceFlashOpacity: number; // iluminación transitoria del polígono comunal
  readonly borderFlashOpacity: number;  // destello transitorio del contorno comunal
}

export function computeCommunalWaveState(
  progress: number,
  maxRadius: number,
): CommunalWaveVisualState;

export function findCommuneAtPoint(
  point: Point2D,
  communes: readonly Pick<SantiagoCommunePolygon, "id" | "polygon" | "x" | "y">[],
  fallbackRadiusSvg?: number,
): string | null;
```

---

## 3. Algoritmos en pseudocódigo

### A. Trazado topológico con fronteras compartidas y extracción de contorno exterior (RF-9)

```text
// Diccionario de vértices compartidos (V) digitalizados fielmente desde la imagen de referencia
// (coordenadas normalizadas a viewBox 1000×820, norte arriba, relación proporcional 1:1).
// Cada comuna referencia los vértices exactos de su perímetro en sentido horario.
// Como dos comunas colindantes referencian exactamente los mismos puntos en su frontera común:
//   - No existen grietas ni solapamientos entre polígonos vecinos.
//   - Para extraer el contorno exterior automáticamente:
FUNCION extractOuterContourSegments(comunas):
  frecuenciaArista = Map<string, { seg: LineSegment2D, count: number }>()
  PARA CADA comuna EN comunas:
    PARA i = 0 .. comuna.polygon.length - 1:
      a = comuna.polygon[i]
      b = comuna.polygon[(i + 1) % comuna.polygon.length]
      claveCanonica = ordenarLexicograficamente(a, b) // "ax,ay|bx,by" redondeado a 0.1
      incrementar frecuenciaArista[claveCanonica]

  // Aristas con count === 1 pertenecen al contorno exterior; count >= 2 son divisiones internas
  RETORNAR todas las aristas con count === 1
```

### B. Polo de inaccesibilidad / centro visual estrictamente interior (RF-10)

```text
FUNCION computeVisualCenter(poligono, precision = 0.5):
  { minX, maxX, minY, maxY } = boundingBox(poligono)
  ancho = maxX - minX; alto = maxY - minY
  tamInicial = min(ancho, alto) / 8

  // 1. Semilla inicial: centroide por área (shoelace) + centro del bounding box
  mejor = evaluarCelda(centroidePorArea(poligono), 0, poligono)
  candidatoBbox = evaluarCelda({ x: (minX+maxX)/2, y: (minY+maxY)/2 }, 0, poligono)
  SI candidatoBbox.dist > mejor.dist: mejor = candidatoBbox

  // 2. Grilla inicial de celdas cubriendo el bounding box
  cola = [] // lista ordenada por potencial maximo (dist + halfSize * sqrt(2))
  PARA y = minY .. maxY paso tamInicial:
    PARA x = minX .. maxX paso tamInicial:
      cola.push(evaluarCelda({ x: x + tamInicial/2, y: y + tamInicial/2 }, tamInicial/2, poligono))

  // 3. Refinamiento tipo polylabel (máx. 600 iteraciones acotadas, determinista)
  MIENTRAS cola no vacía Y iteraciones < 600:
    celda = extraerCeldaConMayorPotencial(cola)
    SI celda.dist > mejor.dist: mejor = celda
    SI celda.potencial - mejor.dist <= precision: CONTINUAR
    h = celda.halfSize / 2
    subdividir celda en 4 subceldas de radio h y encolar

  RETORNAR { x: mejor.x, y: mejor.y, clearance: mejor.dist }
  // Garantía: mejor.dist > 0 => isPointInPolygon(mejor, poligono) === true incluso en formas cóncavas
```

### C. Ola expansiva radial recortada estrictamente a la comuna destino (RF-12)

```text
FUNCION computeCommunalWaveState(progress, maxRadius):
  p = clamp(progress, 0, 1)
  eased = 1 - pow(1 - p, 2.2)
  radius = 4 + eased * max(0, maxRadius - 4)
  waveOpacity = sin(p * PI) * 0.78
  surfaceFlashOpacity = pow(1 - p, 1.35) * 0.24
  borderFlashOpacity = pow(1 - p, 1.15) * 0.88
  RETORNAR { radius, waveOpacity, surfaceFlashOpacity, borderFlashOpacity }

// En SantiagoCoverageMap.tsx, para cada ripple activo (0..700 ms):
//   <g clipPath={`url(#sw-commune-clip-${commune.id})`} aria-hidden="true">
//     <path d={commune.pathD} fill="#2dd4bf" fillOpacity={surfaceFlashOpacity} />
//     <circle cx={commune.x} cy={commune.y} r={radius} fill="url(#sw-wave-gradient)" opacity={waveOpacity} />
//     <circle cx={commune.x} cy={commune.y} r={radius} fill="none" stroke="#2dd4bf" strokeWidth={1.6} opacity={waveOpacity} />
//     <path d={commune.pathD} fill="none" stroke="#2dd4bf" strokeWidth={1.6} strokeOpacity={borderFlashOpacity} />
//   </g>
```

---

## 4. Interfaz, capas SVG y contratos CSS

### Orden de capas SVG (`viewBox="0 0 1000 820"`, `preserveAspectRatio="xMidYMid meet"`) — RF-5, RF-9, RF-10, RF-12, RF-14
1. `<defs>` (memoizado): 37 `<clipPath id="sw-commune-clip-{id}">` con el `<path>` exacto de cada comuna + `<radialGradient id="sw-wave-gradient">` en Aqua Volt (`#2dd4bf`).
2. **Capa base de polígonos y límites internos (memoizada, `aria-hidden="true"`):** 37 `<path>` sobre carbono `#0c1317` con borde interno platino `rgba(182, 194, 204, 0.34)` (`stroke-width: 1`).
3. **Capa de trama de puntos (`SilhouetteDotMatrixLayer`, memoizada, `aria-hidden="true"`):** matriz hexagonal regular en platino `#b6c2cc` (`opacity: 0.24`, `r: 1.55`) contenida exclusivamente dentro de la unión de los 37 polígonos.
4. **Capa de contorno exterior (memoizada, `aria-hidden="true"`):** segmentos de borde exterior extraídos topológicamente en platino `rgba(182, 194, 204, 0.82)` (`stroke-width: 1.75`, `stroke-linecap: round`), diferenciando claramente el perímetro de la ciudad respecto de las divisiones internas.
5. **Capa de olas expansivas comunales (`data-map-layer="ripples"`, `aria-hidden="true"`):** cada impacto activo se recorta al `<clipPath>` de su comuna y expande la ola Aqua Volt `#2dd4bf` desde `(commune.x, commune.y)` hasta `commune.maxRadius` durante `0,7 s`, sin invadir comunas vecinas ni interferir con el estado interactivo.
6. **Capa interactiva de las 37 comunas (`data-map-layer="communes"`):** 37 `<g role="button" tabIndex={isTabStop ? 0 : -1} aria-label={commune.name} aria-pressed={isPinned}>` (sin ningún `<text>` en reposo), cada uno con:
   - `<path d={commune.pathD} className="sw-map-commune-polygon" />` cubriendo el 100 % del polígono interactivo (transparente en reposo; superficie `rgba(45, 212, 191, 0.16)` y borde `#2dd4bf` cuando está activo; contorno de foco `2 px` en `#2dd4bf` cuando recibe foco de teclado).
   - Nodo central interior `<circle cx={commune.x} cy={commune.y} />` en platino `#b6c2cc` (`>= 3:1` en reposo), `#2dd4bf` al ser impactado o activo, más halo `#2dd4bf` y anillo de foco `2 px` en `#2dd4bf` al enfocar por teclado.
7. **Capa de haces de luz / arcos estáticos (`aria-hidden="true"`, `pointer-events: none`):** 8 arcos estáticos deterministas en movimiento reducido o `3`–`5` haces curvos Bézier simultáneos en Aqua Volt `#2dd4bf` con estela y cabeza luminosa.

### Etiqueta flotante y layout de sección (`santiago-coverage-map.css` + `home.css`)
- Mantiene exactamente el layout vertical apilado a pantalla completa (`min-height: 100svh`, franja editorial superior con `h2` `Llegamos con energía solar a las 37 comunas de Santiago`, bajada residencial CLP y botón `Cotizar mi casa ↗` en Aqua Volt `#2dd4bf`/`#04262b`, despeje `>= 112 px` escritorio / `>= 96 px` tableta-móvil, y mapa a todo lo ancho debajo).
- El tooltip `.sw-map-tooltip` (`#142026`, borde `1 px` `#b6c2cc`, línea interior blanca `16 %`, texto `#f8fafc`) muestra **únicamente el nombre oficial de la comuna**, anclado al centro visual interior `(commune.x, commune.y)` y acotado por `computeClampedLabelPosition` dentro de `.sw-coverage-map`.

---

## 5. Decisiones técnicas justificadas

1. **Vértices compartidos topológicamente trazados 1:1 desde la imagen de referencia vs. polígonos independientes por comuna o GeoJSON pesado externo:**
   - *Decisión:* Definir un diccionario compartido de vértices normalizados al `viewBox` `1000 × 820` para las 37 comunas y extraer automáticamente las aristas exteriores (`count === 1`).
   - *Alternativa descartada:* Trazar 37 polígonos independientes produciría grietas/solapamientos entre bordes compartidos; cargar un GeoJSON completo de Chile añadiría cientos de KB innecesarios y desviaría la silueta estilizada aprobada en la imagen de referencia.
2. **Polo de inaccesibilidad iterativo puro (`computeVisualCenter`) vs. promedio simple de vértices:**
   - *Decisión:* Calcular el centro visual de máxima holgura interior mediante subdivisión acotada tipo `polylabel` (~55 líneas puras, sin dependencias).
   - *Alternativa descartada:* El centroide aritmético puede caer fuera de polígonos cóncavos o muy cerca del borde en `Pudahuel`, `Puente Alto`, `San José de Maipo`, `Padre Hurtado`, `Huechuraba` o `Pirque`, rompiendo `RF-10`.
3. **Recorte nativo SVG `<clipPath>` por comuna + `maxRadius` exacto vs. círculo expansivo sin recorte o filtro CSS global:**
   - *Decisión:* Declarar 37 `<clipPath>` memoizados en `<defs>` y expandir un gradiente radial + anillo desde `(x, y)` hasta `maxRadius` dentro del `<clipPath>` de la comuna destino.
   - *Alternativa descartada:* Un círculo sin `<clipPath>` invadiría comunas vecinas violando `RF-12`; un simple cambio de opacidad plano en el `<path>` no produciría la sensación física de ola propagándose desde el punto de impacto hacia los bordes.
4. **Capas estáticas memoizadas (`React.memo`) + sin `<text>` en reposo vs. re-renderizar toda la matriz en cada frame:**
   - *Decisión:* Separar `<defs>`, polígonos base, matriz de puntos y contorno exterior en subcomponentes `React.memo` sin props dinámicas, de modo que el bucle rAF a 60 FPS solo reconcilie `3`–`5` haces y `0`–`5` olas activas.
   - *Alternativa descartada:* Re-renderizar ~1.500 puntos + 37 `<clipPath>` en cada frame degradaría la fluidez en móviles (`RNF-4`).
5. **Preservar intacto `Cotizador` al unificar `52 → 37 comunas` vs. recortar opciones del selector de `/cotizador`:**
   - *Decisión:* Unificar las menciones editoriales y métricas globales de cobertura (`Inicio`, `Footer`, `Nosotros`, `DESIGN.md`) a `37 comunas` dejando intacto el selector útil de regiones/comunas y las fórmulas de `Cotizador`.
   - *Alternativa descartada:* Eliminar opciones del selector de `/cotizador` rompería pruebas y utilidad para usuarios de comunas aledañas o de otras regiones, contradiciendo `RF-20` y `RNF-6`.

---

## 6. Estrategia de tests coherente con el stack (TDD estricto)

1. **Pruebas unitarias puras (`npm test` → Vitest):**
   - `src/lib/__tests__/santiago-map-data.test.ts`: 37 comunas oficiales sin duplicados ni omisiones, validez de polígonos, `isPointInPolygon(center, polygon) === true` y `clearance > 0` en las 37 comunas (con aserciones explícitas sobre comunas cóncavas `Pudahuel`, `Puente Alto`, `San José de Maipo`, `Padre Hurtado`, `Huechuraba`, `Pirque`), `maxRadius` mayor o igual a la distancia máxima a cada vértice, 100 % de los puntos de la matriz dentro de la unión de polígonos, segmentos de contorno exterior no vacíos, orden alfabético español (`Cerrillos` → `Vitacura`) y 8 arcos estáticos deterministas válidos.
   - `src/lib/__tests__/santiago-map-logic.test.ts`: haces aleatorios entre las 37 comunas (`origen ≠ destino`, `>= 15 %` del ancho), `computeCommunalWaveState` (crecimiento a `maxRadius` y decaimiento limpio), simulación `3`–`5` haces / `700 ms` / pausa sin ráfagas, `findCommuneAtPoint`, `mapInteractionReducer` con las 37 comunas (`Cerrillos` primero) y clamping de tooltip.
   - `src/lib/__tests__/home-data.test.ts` y `src/lib/__tests__/footer-data.test.ts`: verificación de `37 comunas` y ausencia total de `52 comunas`, términos prohibidos, `%` y emojis.
2. **Pruebas de componentes y páginas (`npm test` → Vitest + Testing Library + `userEvent`):**
   - `src/components/__tests__/SantiagoCoverageMap.test.tsx`: 37 polígonos `<path>` interactivos, 37 `<clipPath>` comunales, 0 `<text>` fijos en reposo, estado inicial vacío, hover/clic sobre el polígono completo, tooltip solo nombre oficial, *roving tabindex* (`Cerrillos` → `Vitacura`, `Home`/`End`/`Enter`/`Espacio`/`Escape`), ola expansiva recortada con `<clipPath>` sin alterar la comuna activa del usuario, 8 arcos estáticos en movimiento reducido con conmutación en vivo, pausa/reanudación (`IntersectionObserver` + `visibilitychange`) y 0 colores retirados.
   - `src/components/__tests__/Footer.test.tsx`, `src/app/__tests__/HomePage.test.tsx`, `src/app/__tests__/SubpagesPalette.test.tsx`: validación de `37 comunas` en Inicio (`Propósito`, `Cobertura`, `Ahorro`), `Footer` y `Nosotros`, preservación de `8` secciones, `12` enlaces en `main`, transición oscura de `Navbar`, `Explorar` hacia `#soluciones` y cero regresiones en `Cotizador`, `Soluciones` y `Financiamiento`.
3. **Auditoría, tipado y build:**
   - `src/lib/__tests__/palette-audit.test.ts` (0 colores retirados en todo `src/`), `npm test`, `npm run typecheck` y `npm run build` en verde.
4. **Validación visual final (Fase 5):**
   - Comparación visual en navegador real (`1440×900`, `834×1194`, `360×640`, `640×360` y ampliación `200 %`) contra la imagen de referencia + verificación de ola expansiva recortada y `impeccable detect`.

---

## 7. Matriz de trazabilidad (RF y RNF)

| Requisito | Cubierto en |
|---|---|
| RF-1 | `src/app/page.tsx`, `src/app/__tests__/HomePage.test.tsx` (T5, T9) |
| RF-2 | `src/app/page.tsx`, `src/app/__tests__/HomePage.test.tsx` (T5, T9) |
| RF-3 | `src/app/page.tsx`, `src/app/nosotros/page.tsx`, `SubpagesPalette.test.tsx`, `HomePage.test.tsx` (T5, T9, T10) |
| RF-4 | `src/app/page.tsx`, `src/app/home.css`, `src/components/santiago-coverage-map.css` (T4, T5, T8) |
| RF-5 | `src/app/home.css`, `src/components/SantiagoCoverageMap.tsx`, `src/components/santiago-coverage-map.css`, `palette-audit.test.ts` (T4, T5, T8, T10) |
| RF-6 | `src/app/page.tsx` (`data-navbar-dark-section="true"`), `Navbar.tsx` (heredado), `HomePage.test.tsx` (T5, T9) |
| RF-7 | `src/lib/home-data.ts`, `src/app/page.tsx`, `src/app/home.css`, `home-data.test.ts`, `HomePage.test.tsx` (T3, T5, T9) |
| RF-8 | `src/lib/home-data.ts`, `src/app/page.tsx`, `HomePage.test.tsx` (T3, T5, T9) |
| RF-9 | `src/lib/santiago-map-data.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-data.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-10 | `src/lib/santiago-map-data.ts`, `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-data.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-11 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-logic.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-12 | `src/lib/santiago-map-data.ts`, `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-logic.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-13 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `SantiagoCoverageMap.test.tsx` (T2, T4, T8) |
| RF-14 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `src/components/santiago-coverage-map.css`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-15 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-logic.test.ts`, `SantiagoCoverageMap.test.tsx` (T2, T7, T8) |
| RF-16 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `src/components/santiago-coverage-map.css`, `santiago-map-logic.test.ts` (T2, T4, T8) |
| RF-17 | `src/lib/santiago-map-data.ts`, `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-data.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-18 | `src/lib/santiago-map-data.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-data.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RF-19 | `src/app/home.css`, `src/components/santiago-coverage-map.css`, `SantiagoCoverageMap.test.tsx`, `HomePage.test.tsx` (T4, T5, T8) |
| RF-20 | `src/lib/home-data.ts`, `src/app/page.tsx`, `src/lib/footer-data.ts`, `src/app/nosotros/page.tsx`, `DESIGN.md`, `home-data.test.ts`, `footer-data.test.ts`, `Footer.test.tsx`, `HomePage.test.tsx`, `SubpagesPalette.test.tsx` (T9, T10) |
| RNF-1 | `src/app/home.css`, `src/components/santiago-coverage-map.css`, `SantiagoCoverageMap.test.tsx`, `HomePage.test.tsx` (T4, T5, T8) |
| RNF-2 | `palette-audit.test.ts`, `SantiagoCoverageMap.test.tsx`, `HomePage.test.tsx` (T6, T8, T10) |
| RNF-3 | `src/lib/home-data.ts`, `src/lib/footer-data.ts`, `home-data.test.ts`, `footer-data.test.ts`, `HomePage.test.tsx` (T9, T10) |
| RNF-4 | `src/lib/santiago-map-logic.ts`, `src/components/SantiagoCoverageMap.tsx`, `santiago-map-logic.test.ts`, `SantiagoCoverageMap.test.tsx` (T7, T8) |
| RNF-5 | `src/app/home.css`, `src/components/santiago-coverage-map.css`, `HomePage.test.tsx`, `SantiagoCoverageMap.test.tsx` (T4, T5, T8) |
| RNF-6 | `HomePage.test.tsx`, `Footer.test.tsx`, `SubpagesPalette.test.tsx`, `DESIGN.md`, `npm test`, `npm run typecheck`, `npm run build` (T9, T10) |
