# Plan Técnico — Spec 004: Resiliencia sísmica residencial en Inicio

Basado en [spec.md](file:///c:/Users/danie/Desktop/solar_wave/specs/004-resiliencia-sismica/spec.md) (`Estado: aprobada` — actualización a superficie clara `#ffffff`, escala neutra de la página con acento único `#0e7490` para toda la energía, **7 módulos oscuros de contraste** manteniendo **9 secciones en Inicio**, y loop continuo e imperceptible de absorción solar sin saltos ni reinicios).
Stack del proyecto: Next.js 15 (`App Router`, `reactStrictMode: true`), React 19, TypeScript 5.7 (`strict: true`, `moduleResolution: "bundler"`), `motion/react` + `lucide-react`, `three` + `@types/three`, Vitest 5 + Testing Library + jsdom y CSS modulares sin Tailwind.

---

## 1. Dependencias y compatibilidad (`three` + `@types/three`)

- **`package.json`:** `three` (`dependencies`) y `@types/three` (`devDependencies`), ya instalados en `T1` sin nuevas dependencias ni modelos `.glb`/`.gltf` o texturas bitmap externas (`RF-13`, `RNF-4`).
- **Compatibilidad SSR / React 19 / Vitest:** el primer pintado en servidor y cliente renderiza el respaldo vectorial SVG/HTML sobre blanco `#ffffff`, promoviendo a WebGL dentro de `useEffect` al verificar soporte del navegador. En JSDOM `getContext("webgl")` retorna `null`, activando el respaldo limpio; las pruebas dedicadas de la escena usan un mock controlado de `three` y del contexto WebGL.

---

## 2. Archivos y responsabilidades

### Módulos de datos, lógica y componentes a actualizar

| Archivo | Responsabilidad y cambios requeridos | RF / RNF cubiertos |
|---|---|---|
| `src/lib/seismic-resilience-data.ts` | Eliminar por completo de `SEISMIC_SCENE_COLORS` los 5 tonos diegéticos previos (`#fbbf24`, `#fde68a`, `#fb923c`, `#1e1b4b`, `#1e293b`) y retirar los tokens Aqua Volt (`#2dd4bf`, `#4de3d0`, `#1fb6a5`, `#04262b`) de la animación/sección; declarar exclusivamente literales `#xxxxxx` de la escala neutra oficial (`#ffffff`, `#edf1f4`, `#b6c2cc`, `#64748b`, `#475569`, `#0f172a`, `#0c1317`, `#142026`, `#ecfeff`) y el **único color de acento energético `#0e7490`** (`#155e75` hover/active sobre claro). Mantener semillas `SolarParticleSeed` con fases desincronizadas por razón áurea `((index * 0.61803398875) % 1)`. Actualizar `SEISMIC_STAGE_ARIA_DESCRIPTIONS` a estética clara arquitectónica sin menciones a atardecer/crepúsculo. | RF-6, RF-7, RF-9, RF-13, RF-14, RF-15, RNF-2, RNF-4 |
| `src/lib/home-data.ts` | Sin cambios editoriales de textos (se mantienen intactos titular, las 3 etapas cronológicas verbatim, `Simular sismo`, `Sin cortes. Sin ruido. Solo energía propia.`, CTA `Cotizar` → `/cotizador`, `0` dígitos y `VERIFIED_HOME_NUMBERS`). | RF-8, RF-9, RF-11, RF-12, RF-18, RNF-3 |
| `src/lib/seismic-resilience-logic.ts` | Conservar máquina determinista de etapas (`fuerza-contra-fuerza` inicial normal; `tu-casa-un-oasis` en `reducedMotion`, ciclo `5000 ms`, selección manual deteniendo ciclo, `Simular sismo` `3300 ms` -> `tu-casa-un-oasis` detenido o salto directo reducido, `aria-live` solo tras acciones usuario, oscilador sísmico `2.4 Hz <= 3 Hz` y `computeNeighborhoodLighting`). Añadir helper puro `computeSolarParticleEnvelope(phase)` (`0` en `p=0` y `p=1`, rampa `smoothstep(0, 0.18, p)`, meseta `1` en `[0.18, 0.82]`, absorción suave `1 - smoothstep(0.82, 1, p)`) y `computeSolarParticleSample(seed, monotonicClock, panelTarget)` retornando `{ position, scale, opacity, phase }` con reloj monotónico continuo desacoplado de reinicios de etapa/simulación (conservando `computeSolarParticlePosition` compatible). | RF-14 a RF-21, RNF-1, RNF-4 |
| `src/components/BlurText.tsx` + `src/components/blur-text.css` | Mantener intacto: único nombre accesible continuo en `<h2>`, revelado `<= 0,7 s` una sola vez, nítido inmediato si falta `IntersectionObserver` o en `prefers-reduced-motion: reduce`, sobre tinta `#0f172a`. | RF-8, RF-10, RF-21, RNF-1, RNF-2 |
| `src/components/StarBorder.tsx` + `src/components/star-border.css` | Cambiar marco exterior de carbono a **platino suave `#edf1f4`** (`border: 1px solid #b6c2cc`) con pista `#edf1f4` y destello animado en **Eléctrico `#0e7490`** (`rgba(14, 116, 144, ...)` / `#155e75` / `#0e7490`), rodeando el CTA sobre claro **`#0e7490` + tinta `#ffffff`** (hover/active `#155e75`), anillo exterior `:focus-visible` `2 px solid #0e7490` sin recorte (`overflow: visible`), `0` `border-(left\|right) >= 2px`, y borde uniforme estático `1px solid #0e7490` bajo `prefers-reduced-motion: reduce`. | RF-6, RF-11, RF-21, RF-23, RNF-1, RNF-2 |
| `src/components/SpotlightCard.tsx` + `src/components/spotlight-card.css` | Mantener el aislamiento de `overflow: hidden` dentro de `.sw-spotlight-glow` (ya implementado sin regresiones en `SavingsVisual`); pasar desde `SeismicResilienceSection` el foco radial sutil sobre claro `spotlightColor="rgba(14, 116, 144, 0.14)"` sin alterar la configuración por defecto de `SavingsVisual` sobre oscuro. | RF-6, RF-17, RF-23, RNF-1, RNF-6 |
| `src/components/SeismicNeighborhoodScene.tsx` + `src/components/seismic-neighborhood-scene.css` | Migrar escena 3D y respaldo SVG/HTML a **fondo arquitectónico blanco `#ffffff`** (`scene.background`, `scene.fog` y plano en `#ffffff`/`#edf1f4`, calles/aceras en `#edf1f4`/`#b6c2cc`, casas/techos en escala neutra `#ffffff`, `#edf1f4`, `#b6c2cc`, `#64748b`, `#475569`, `#142026`). En sismo/oasis luminarias y vecinos se apagan hacia `#475569`/`#142026` mientras la casa Solar Wave resplandece con el acento único **`#0e7490`** y halo **`#ecfeff`**. Reemplazar `THREE.Points` + `AdditiveBlending` por **`THREE.InstancedMesh` + `THREE.NormalBlending`** (cero `AdditiveBlending` sobre blanco) en `#0e7490` modulando escala (`0 → 1 → 0`) con `computeSolarParticleEnvelope` y reloj monotónico continuo (`particleClockRef.current += deltaMs * 0.00024` sin `% 1`, nunca reiniciado al cambiar etapa o simular sismo). Usar `NormalBlending` en `Light Rays` superiores en `#0e7490`. En el respaldo SVG sobre `#ffffff`, modular `opacity` y radio de cada partícula por `computeSolarParticleEnvelope` (`0 → 1 → 0`) manteniendo `<= 3 Hz` en el vaivén sísmico. Conservar hidratación limpia, `webglcontextlost`/`restored`, `prefers-reduced-motion` estático por etapa y `.dispose()` integral. | RF-7, RF-9, RF-13, RF-14, RF-15, RF-20, RF-21, RF-22, RF-24, RNF-1, RNF-2, RNF-4 |
| `src/components/SeismicResilienceSection.tsx` + `src/components/seismic-resilience-section.css` | **Retirar `data-navbar-dark-section="true"`** de `<section id="resiliencia">`. Aplicar fondo blanco `#ffffff` con bordes separadores platino `1 px #b6c2cc`, texto `#0f172a` / `#475569`, tarjetas de etapa sobre `#edf1f4` / `#ffffff` con borde de control en reposo `1 px #64748b` (regla *Two Borders*), borde/indicador activo y `:focus-visible` en `2 px solid #0e7490`, barra cualitativa `#0e7490`, `SpotlightCard` `rgba(14, 116, 144, 0.14)`, botón `Simular sismo` secundario claro (`#ffffff`/`#edf1f4`, borde `#64748b`, texto `#0f172a`, hover/foco `#0e7490`), y fila inferior con micro-claim `#475569`/`#0f172a` y `Cotizar ↗` (`width: auto` aun en `<= 480 px`) en `#0e7490` + `#ffffff` (`#155e75` hover/active) dentro de `<StarBorder>`. | RF-2, RF-4 a RF-12, RF-16 a RF-24, RNF-1 a RNF-5 |
| `src/app/page.tsx` + `src/app/home.css` | Mantener `<SeismicResilienceSection />` en la posición **5 de 9** entre `#soluciones` y `#beneficios` (`Explorar` intacto hacia `#soluciones`); verificar en `home.css` despeje superior `>= 112 px` / `>= 96 px` y `width: auto` para `.home-resilience-section .sw-resilience-cta` bajo `@media (max-width: 480px)`. | RF-1 a RF-5, RF-11, RF-24, RF-25, RNF-5, RNF-6 |
| `DESIGN.md` | Revertir el conteo cerrado a **7 módulos oscuros de contraste** manteniendo **9 secciones en Inicio**, eliminar la subsección `Paleta diegética acotada (#resiliencia)` y los 5 tonos diegéticos, retirar `#resiliencia` de `dark-surface` de `Navbar`, y documentar `#resiliencia` sobre fondo claro `#ffffff` con escala neutra + acento único `#0e7490` (`#155e75`) y loop continuo imperceptible. | RF-2, RF-5, RF-7, RF-25, RNF-2, RNF-6 |

### Suite de tests a actualizar (TDD estricto)

| Archivo de test | Actualización requerida | RF / RNF cubiertos |
|---|---|---|
| `src/lib/__tests__/seismic-resilience-data.test.ts` | Verificar `SEISMIC_SCENE_COLORS` con solo escala neutra oficial + `#0e7490` (`#155e75`), **ausencia total** de los 5 tonos diegéticos eliminados (`#fbbf24`, `#fde68a`, `#fb923c`, `#1e1b4b`, `#1e293b`) y de Aqua Volt en la escena, fases aperiódicas por razón áurea (`(i * 0.61803398875) % 1`), `0` literales `0x...` / `hsl(...)` y `0` colores retirados. | RF-7, RF-9, RF-13, RNF-2, RNF-3, RNF-4 |
| `src/lib/__tests__/seismic-resilience-logic.test.ts` | Agregar pruebas para `computeSolarParticleEnvelope(phase)` (`0` en `p=0` y `p=1`, meseta `1` en `[0.18, 0.82]`, continuidad suave sin discontinuidades) y `computeSolarParticleSample` (relación continua sin salto cuando `monotonicClock` cruza enteros `0.999 -> 1.001` ni al alternar etapa/simulación), conservando pruebas de máquina de estados y oscilador `2.4 Hz <= 3 Hz`. | RF-14 a RF-21, RNF-1, RNF-4 |
| `src/components/__tests__/BlurTextAndStarBorder.test.tsx` | Actualizar contratos CSS de `StarBorder` a marco claro `#edf1f4` (`border: 1px solid #b6c2cc`), destello `#0e7490`, control interno `#0e7490` + `#ffffff` (`#155e75` hover/active), `:focus-visible` `2 px solid #0e7490`, borde uniforme estático `#0e7490` en movimiento reducido, y prohibición explícita de los 5 tonos diegéticos y Aqua Volt dentro de `StarBorder` y `SeismicResilienceSection`. | RF-6, RF-7, RF-10, RF-11, RF-21, RF-23, RNF-1, RNF-2 |
| `src/components/__tests__/SeismicNeighborhoodScene.test.tsx` | Verificar `scene.background` / suelo en blanco `#ffffff` (`#edf1f4`), ausencia total de tonos diegéticos y Aqua Volt en `SeismicNeighborhoodScene.tsx`/CSS, renderizado de partículas con `THREE.InstancedMesh` + `THREE.NormalBlending` (cero `AdditiveBlending`) en `#0e7490`, continuidad del reloj monotónico sin reinicio al cambiar `activeStage` o simular sismo, y envolvente `0 → 1 → 0` reflejada en escalas 3D y `opacity`/`r` del respaldo SVG claro. | RF-7, RF-13 a RF-15, RF-20 a RF-22, RNF-1, RNF-2, RNF-4 |
| `src/components/__tests__/SeismicResilienceSection.test.tsx` | Verificar ausencia de `data-navbar-dark-section` en `#resiliencia`, superficie `#ffffff` con bordes platino `1 px #b6c2cc`, tarjetas `#edf1f4`/`#ffffff` con borde `#64748b` en reposo y `#0e7490` activo, `SpotlightCard` `rgba(14, 116, 144, 0.14)`, `Simular sismo` secundario claro (`#64748b`/`#0f172a`), CTA `Cotizar ↗` en `#0e7490`+`#ffffff` (`width: auto` aun en `<= 480 px`) y `0` restos diegéticos/Aqua Volt/colores retirados. | RF-2, RF-4 a RF-24, RNF-1 a RNF-5 |
| `src/app/__tests__/HomePage.test.tsx` | Mantener `9` secciones y `13` enlaces en `<main>`, actualizar aserciones para verificar que `#resiliencia` **no** tiene `data-navbar-dark-section`, y verificar que `Navbar` permanece continuamente en **`light-surface`** sobre `#soluciones` → `#resiliencia` → `#beneficios` (reservando `dark-surface` a los `7` módulos oscuros del sitio). | RF-1 a RF-6, RF-11, RF-23 a RF-25, RNF-1 a RNF-6 |
| `src/lib/__tests__/palette-audit.test.ts` + `src/components/__tests__/SavingsVisual.test.tsx` + `src/lib/__tests__/home-data.test.ts` | Sin modificaciones; deben continuar 100 % en verde. | RNF-2, RNF-3, RNF-6 |

---

## 3. Contratos puros y algoritmos actualizados

### A. `SEISMIC_SCENE_COLORS` (`src/lib/seismic-resilience-data.ts`)

```ts
/** Escala neutra oficial + único color de acento energético (#0e7490). Cero tonos diegéticos externos. */
export const SEISMIC_SCENE_COLORS = {
  bgCanvas: "#ffffff",
  bgPlatinumSoft: "#edf1f4",
  platinumLine: "#b6c2cc",
  controlSlate: "#64748b",
  inkSecondary: "#475569",
  inkPrimary: "#0f172a",
  carbonBase: "#0c1317",
  carbonElevated: "#142026",
  electricTint: "#ecfeff",
  accentEnergy: "#0e7490",
  accentEnergyHover: "#155e75",
} as const;
```

### B. Envolvente continua `0 → 1 → 0` y muestreo aperiódico (`src/lib/seismic-resilience-logic.ts`)

```ts
export interface SolarParticleEnvelope {
  readonly scale: number;
  readonly opacity: number;
}

export interface SolarParticleSample {
  readonly position: readonly [number, number, number];
  readonly scale: number;
  readonly opacity: number;
  readonly phase: number;
}

export function computeSolarParticleEnvelope(phase: number): SolarParticleEnvelope {
  const p = Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0;
  if (p <= 0 || p >= 1) return { scale: 0, opacity: 0 };
  const fadeIn = smoothstep(p / 0.18);              // smoothstep(0, 0.18, p)
  const fadeOut = 1 - smoothstep((p - 0.82) / 0.18); // 1 - smoothstep(0.82, 1, p)
  const level = p < 0.18 ? fadeIn : p > 0.82 ? fadeOut : 1;
  return { scale: level, opacity: level };
}

export function computeSolarParticleSample(
  seed: SolarParticleSeed,
  monotonicClock: number,
  panelTarget: readonly [number, number, number],
): SolarParticleSample {
  const safeClock = Number.isFinite(monotonicClock) ? monotonicClock : 0;
  const rawPhase = safeClock * seed.speedMultiplier + seed.phaseOffset;
  const phase = ((rawPhase % 1) + 1) % 1;
  const position = computeSolarParticlePosition(seed, monotonicClock, panelTarget);
  const { scale, opacity } = computeSolarParticleEnvelope(phase);
  return { position, scale, opacity, phase };
}
```

### C. Bucle continuo sin reinicios y `THREE.InstancedMesh` (`SeismicNeighborhoodScene.tsx`)

```text
1. Inicialización WebGL (post-hidratación sobre respaldo SVG blanco #ffffff):
   - scene.background = #ffffff; scene.fog = Fog(#ffffff, 18, 48).
   - Partículas: THREE.InstancedMesh(IcosahedronGeometry(0.085, 1), MeshBasicMaterial({ color: #0e7490, blending: THREE.NormalBlending, transparent: true, depthWrite: false }), particleSeeds.length).
   - Rayos superiores: PlaneGeometry + MeshBasicMaterial({ color: #0e7490, blending: THREE.NormalBlending, transparent: true, depthWrite: false }).
2. Bucle rAF continuo:
   - particleClockRef.current += deltaMs * 0.00024  // MONOTÓNICO SIN % 1 ni reinicio al cambiar stage/simular sismo.
   - Para cada seed i:
     { position, scale, opacity } = computeSolarParticleSample(seed[i], particleClockRef.current, worldTarget)
     dummy.position.set(...position)
     dummy.scale.setScalar(scale * particleBaseRadius)
     dummy.updateMatrix()
     instancedMesh.setMatrixAt(i, dummy.matrix)
   - instancedMesh.instanceMatrix.needsUpdate = true
   - material.opacity = 0.25 + lighting.particleAttractionStrength * 0.72
3. Respaldo SVG claro (#ffffff):
   - Dibuja partículas con r = baseRadius * (0.25 + 0.75 * envelope.scale) y opacity = envelope.opacity, eliminando saltos visuales.
```

---

## 4. Decisiones técnicas justificadas (revisión clara)

1. **`THREE.InstancedMesh` + `THREE.NormalBlending` vs. `THREE.Points` + `AdditiveBlending`:**
   - *Decisión:* Renderizar partículas con `InstancedMesh` escalable por instancia (`0 → 1 → 0`) y `NormalBlending` en `#0e7490`.
   - *Alternativa descartada:* `AdditiveBlending` suma RGB sobre `#ffffff` volviendo invisibles las partículas sobre blanco; `PointsMaterial` comparte un único `size`/`opacity` global y no permite aparecer/desvanecerse individualmente en `[0, 1]` sin shaders a medida.
2. **Reloj monotónico sin módulo global `% 1` vs. envolver `particleClockRef` a `[0, 1)`:**
   - *Decisión:* Acumular `particleClockRef.current += deltaMs * 0.00024` de forma monotónica continua y modular únicamente por partícula dentro de `computeSolarParticleSample` (`(clock * speedMultiplier + phaseOffset) % 1`).
   - *Alternativa descartada:* Aplicar `% 1` al reloj global provocaba un salto simultáneo en todas las partículas con `speedMultiplier !== 1` cada vez que el reloj volvía de `0.999` a `0.000`.
3. **Unificar `SEISMIC_SCENE_COLORS` en la escala neutra + `#0e7490` vs. conservar tonos crepusculares:**
   - *Decisión:* Eliminar los 5 tonos diegéticos y Aqua Volt de `#resiliencia`, empleando únicamente la escala neutra oficial y `#0e7490` (hover `#155e75`) sobre `#ffffff`.
   - *Alternativa descartada:* Mantener fondo carbono con acentos cálidos/Aqua Volt rompía la continuidad visual blanca solicitada por el usuario y mezclaba dos acentos energéticos distintos.

---

## 5. Estrategia de tests (TDD estricto) y matriz de trazabilidad

- **Orden TDD (`T8` → `T11`):** en cada tarea, actualizar primero las aserciones de prueba en rojo y luego aplicar el cambio mínimo necesario hasta dejar en verde el módulo afectado, finalizando con `palette-audit.test.ts`, `npm test`, `npm run typecheck`, `npm run build` e inspección visual (`impeccable detect`).
- **Trazabilidad completa (`RF-1..RF-25`, `RNF-1..RNF-6`):**
  - `RF-1, RF-3, RF-4`: `src/app/page.tsx`, `src/app/home.css`, `SeismicResilienceSection`, `HomePage.test.tsx` (`T7`, `T11`).
  - `RF-2, RF-5, RF-25`: retirada de `data-navbar-dark-section`, `light-surface` continuo en `Navbar`, `DESIGN.md` (`7` módulos oscuros / `9` secciones), `HomePage.test.tsx` (`T11`).
  - `RF-6, RF-7, RNF-1, RNF-2`: `SEISMIC_SCENE_COLORS`, `StarBorder`, `SeismicNeighborhoodScene`, `SeismicResilienceSection`, `palette-audit.test.ts` (`T8`–`T11`).
  - `RF-8, RF-9, RF-10, RF-12, RF-16..RF-19, RF-23, RF-24, RNF-3, RNF-5, RNF-6`: `home-data.ts`, `BlurText`, `SpotlightCard`, `SeismicResilienceSection`, `home-data.test.ts`, `HomePage.test.tsx` (`T2`–`T11`).
  - `RF-11`: `StarBorder` (`#edf1f4` + `#0e7490`/`#ffffff`) + `home.css`/`seismic-resilience-section.css` (`width: auto`) (`T9`, `T11`).
  - `RF-13, RF-14, RF-15, RF-20, RF-21, RF-22, RNF-4`: `seismic-resilience-data.ts`, `seismic-resilience-logic.ts` (`computeSolarParticleEnvelope`, `computeSolarParticleSample`), `SeismicNeighborhoodScene.tsx` (`InstancedMesh` + `NormalBlending` + reloj monotónico) y respaldo SVG claro (`T8`, `T10`).
