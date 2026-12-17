# Plan Técnico — Spec 005: Pilares de valor, tipografía global Inter y maqueta isométrica de resiliencia sísmica en Inicio

Basado en: `specs/005-pilares-y-maqueta-resiliencia/spec.md` (`Estado: aprobada`, incluyendo cambio de requisitos `RF-21` y fidelidad literal de la maqueta HTML).

## 1. Arquitectura, archivos y responsabilidades

### 1.1 Activos locales (`public/assets/plates/`) — ya completados en T1
- `public/assets/plates/pillar-1-ahorro.jpg`
- `public/assets/plates/pillar-2-resiliencia.jpg`
- `public/assets/plates/pillar-3-monitoreo.jpg`
- `public/assets/plates/pillar-4-movilidad.jpg`

### 1.2 Migración tipográfica global `Platypi` → `Inter` (`RF-21`, `RNF-5`)
| Archivo | Responsabilidad / Cambios | RF / RNF cubiertos |
|---|---|---|
| `src/app/layout.tsx` | Importar `Inter` desde `next/font/google` con `subsets: ["latin"]`, `weight: ["400", "500", "600", "700"]`, `variable: "--font-inter"`, `display: "swap"`, retirar cualquier carga de `Platypi` y aplicar `inter.variable` al elemento raíz `<html>`. | RF-21, RNF-5 |
| `src/app/globals.css` | Unificar `--font-sans` y `--font-display` en `var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`; eliminar toda referencia a `Platypi` y `Georgia, serif`. | RF-21, RNF-5 |
| `src/app/home.css`, `src/app/soluciones/soluciones.css`, `src/components/home-pillars-section.css`, `src/components/savings-visual.css`, `src/components/seismic-resilience-section.css` (y cualquier otra hoja CSS que aún mencione `Platypi`) | Reemplazar `Platypi` por la familia global `Inter` (`var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) preservando jerarquía, tracking y `tabular-nums`. `#pilares` hereda `Inter` sin alterar sus 4 tarjetas aprobadas. | RF-5, RF-11, RF-19, RF-21, RNF-5 |
| `DESIGN.md` | Documentar `Inter` (`400/500/600/700`) como tipografía global única en frontmatter y sección `Typography`, retirar `Platypi`, documentar la excepción solicitada del gradiente `oasis de luz` y `.statement-band` en `#resiliencia`, mantener `10` secciones en Inicio y `7` módulos oscuros de contraste. | RF-1, RF-4, RF-19, RF-21, RNF-3 |

### 1.3 Reemplazo 100 % literal de la maqueta isométrica 2.5D y banda final (`#resiliencia`)
| Archivo | Responsabilidad / Cambios | RF / RNF cubiertos |
|---|---|---|
| `src/lib/seismic-canvas-logic.ts` | Módulo puro determinista simplificado para el ciclo de `20,5 s` del HTML entregado: constantes `CYCLE_DURATION_S = 20.5`, `REDUCED_MOTION_OASIS_TIME_S = 15.0`, evaluación pura de fases (`night`, `photonStrength`, `quake`, `backupActive`, `shakeX`, `shakeY`), `computeEffectiveCanvasRunning({ inViewport, documentHidden, reducedMotion })` (sin `userPaused`), semillas exactas de `68` estrellas, `9` casas (con dimensiones, coordenadas, piscina, terraza, paneles y batería mural), `6` luminarias públicas, `10` árboles, `26` fotones Bézier y paleta verificada con `0` de los 21 colores retirados. Se eliminan `resolveSeismicStatus`, `statusLabel`, `DAY_JUMP_TIME_S` y `NIGHT_QUAKE_JUMP_TIME_S`. | RF-12, RF-13, RF-14, RF-16, RF-17, RNF-3 |
| `src/components/SeismicCanvasStage.tsx` + `src/components/seismic-canvas-stage.css` | Renderizado `<canvas>` 100 % fiel al HTML entregado dentro del marco `.sw-canvas-stage` (`aspect-ratio: 16 / 9.4`, `border-radius: 24px`, `box-shadow: 0 24px 64px rgba(15, 23, 42, 0.12)`): **sin `frame-status` superior, sin `frame-controls` inferior (`0` botones), sin `aria-live` y sin `tabIndex` en `<canvas>`**. Mantiene `ResizeObserver`/DPR, bucle `rAF` con `dt` acotado, pausa automática por `IntersectionObserver` + `visibilitychange`, modo `prefers-reduced-motion: reduce` en vivo vía `matchMedia` (fotograma estático calmo oasis `15,0 s`), limpieza completa al desmontar y respaldo silencioso accesible cuando `getContext("2d")` retorna `null`. | RF-12 a RF-17, RNF-1 a RNF-4, CL-2 a CL-6 |
| `src/components/SeismicResilienceSection.tsx` + `src/components/seismic-resilience-section.css` | Estructura fiel al HTML original sobre `#ffffff` fijo (sin `data-navbar-dark-section`, sin `bg-switcher`, sin modal, sin kicker): encabezado (`Cuando la ciudad se detiene, tu hogar sigue encendido.` + subtítulo), `<SeismicCanvasStage />`, `.specs-row` (3 columnas en escritorio, 1 en móvil: `Anclaje antisísmico`, `Cambio en milisegundos`, `Autonomía continua`) y banda tipográfica `.statement-band` sobre `#f8fafc` con espaciado `clamp(110px, 17vw, 200px)`, `.statement-quote` (`Un oasis de luz cuando todo lo demás se apaga.` con `oasis de luz` en `linear-gradient(120deg, #b45309 0%, #d97706 48%, #059669 100%)` con `-webkit-background-clip: text; background-clip: text; color: transparent;`), botón pill `.cta-btn` oscuro (`#0f172a` + `#ffffff`, hover `#1e293b`, `border-radius: 999px`, `min-height: 44px`, foco `2px solid #0e7490`) como `<Link href="/cotizador">` con flecha decorativa (`aria-hidden="true"`), y nota inferior `Evaluación técnica de techo y respaldo solar sin costo.`. | RF-2, RF-4, RF-11, RF-18, RF-19, RNF-1, RNF-2, RNF-3 |

### 1.4 Preservado intacto
- `src/components/HomePillarsSection.tsx` (las 4 tarjetas verticales aprobadas, heredando `Inter` desde CSS global).
- `src/components/SpotlightCard.tsx` + `src/components/spotlight-card.css` (usados por `SavingsVisual`).
- Retiro completo ya realizado de `three`, `@types/three` y los 10 archivos exclusivos de Spec 004 (`RNF-5`).

---

## 2. Funciones puras y contratos deterministas (`src/lib/seismic-canvas-logic.ts`)

Todas las funciones reciben explícitamente el tiempo `t` (segundos) o `deltaMs` como parámetro (sin leer reloj global internamente):

```ts
export const CYCLE_DURATION_S = 20.5;
export const REDUCED_MOTION_OASIS_TIME_S = 15.0;

export interface SeismicTimelineSample {
  readonly t: number;
  readonly night: number;          // 0..1
  readonly photonStrength: number; // 0..1
  readonly quake: number;          // 0..1 (0 si reducedMotion = true)
  readonly backupActive: boolean;
  readonly shakeX: number;         // 0 si reducedMotion = true o quake = 0
  readonly shakeY: number;         // 0 si reducedMotion = true o quake = 0
}

export function normalizeCycleTime(t: number): number;
export function advanceCycleTime(currentT: number, deltaMs: number, maxDeltaMs?: number): number;
export function evaluateSeismicTimeline(t: number, reducedMotion?: boolean): SeismicTimelineSample;
export function computeEffectiveCanvasRunning(flags: {
  inViewport: boolean;
  documentHidden: boolean;
  reducedMotion: boolean;
}): boolean;
```

### Algoritmo de `evaluateSeismicTimeline(t, reducedMotion)` (pseudocódigo)
```text
t = normalizeCycleTime(t)  // módulo 20.5 en [0, 20.5)

// Factor noche (0 = día, 1 = noche cerrada)
si t < 5.4:         night = 0
si 5.4 <= t < 8.0:  night = smoothstep(5.4, 8.0, t)
si 8.0 <= t < 18.6: night = 1
si t >= 18.6:       night = 1 - smoothstep(18.6, 20.5, t)

// Intensidad de fotones solares (26 fotones atraídos en día y amanecer)
photonStrength = clamp(1 - smoothstep(4.8, 7.2, t) + smoothstep(18.9, 20.5, t), 0, 1)

// Intensidad de sismo y sacudida shakeX/shakeY (0 bajo reducedMotion)
si reducedMotion o t < 8.8 o t >= 14.0:
  quake = 0; shakeX = 0; shakeY = 0
sino:
  p = (t - 8.8) / (14.0 - 8.8)
  quake = sin(p * PI) * (0.65 + 0.35 * sin(p * PI * 7))
  shakeX = (sin(t * 53) * 0.6 + sin(t * 89) * 0.4) * quake * 8.5
  shakeY = (cos(t * 47) * 0.6 + sin(t * 73) * 0.4) * quake * 4.5

backupActive = (t >= 10.8 && t < 18.6)
```

### Verificación de paleta (`RNF-3`)
Todos los colores literales del `<canvas>` y de `.statement-band` (`#f8fafc`, `#0f172a`, `#1e293b`, `#b45309`, `#d97706`, `#059669`) se auditan contra `RETIRED_LEGACY_HEX_COLORS` (`src/lib/palette-audit.ts`) para garantizar `0` apariciones de los 21 colores retirados en todo `src/`.

---

## 3. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Cargar `Inter` (`400/500/600/700`) vía `next/font/google` con `variable: "--font-inter"` en `src/app/layout.tsx` y unificar `--font-sans`/`--font-display`. | Zero layout shift (`display: "swap"`), auto-hosting de Next.js sin peticiones externas en runtime y reemplazo uniforme de `Platypi` en todo el sitio (`RF-21`). | Cargar Google Fonts por `<link>` externo o mantener `Platypi` en subpáginas. |
| Eliminar por completo `frame-status`, `frame-controls` y `aria-live` de `SeismicCanvasStage`, conservando solo el `<canvas>` limpio con pausa automática (`IntersectionObserver`/`visibilitychange`) y `prefers-reduced-motion`. | Cumple exactamente la petición explícita del usuario de eliminar todas las descripciones y controles dentro de la animación, manteniendo rendimiento y accesibilidad sin ruido visual. | Ocultar visualmente los botones con CSS dejando nodos interactivos muertos en el DOM. |
| Reproducir literalmente las geometrías, 68 estrellas, 9 casas (con piscina/terraza/batería), 6 luminarias, 10 árboles, 26 fotones Bézier y `.statement-band` original con gradiente y botón pill `#0f172a` enlazando a `<Link href="/cotizador">`. | Fidelidad 1:1 con la maqueta entregada por el usuario, integrando navegación real de Next.js al cotizador sin modal duplicado (`RF-12`, `RF-19`). | Reinterpretar colores/proporciones o volver a abrir un modal de formulario en Inicio. |

---

## 4. Estrategia de tests (TDD — Vitest + React Testing Library)

1. **Tests primero (rojo → verde) en `T7`–`T9`:**
   - **Tipografía global (`HomePage.test.tsx` / auditoría estática CSS-TSX):** verificar `Inter` configurado en `layout.tsx` y `0` referencias a `Platypi` en `src/`.
   - **Lógica pura (`seismic-canvas-logic.test.ts`):** validar fases `[0, 20.5)`, `night`, `photonStrength`, `quake`, `backupActive`, `shakeX`/`shakeY` (`0` bajo `reducedMotion`), `computeEffectiveCanvasRunning` sin `userPaused`, y `0` colores retirados en `SEISMIC_CANVAS_PALETTE`.
   - **Escena `<canvas>` (`SeismicCanvasStage.test.tsx`):** verificar `0` botones y `0` textos superpuestos dentro del marco (`frame-status` y `frame-controls` ausentes), ausencia de `tabIndex` en `<canvas>`, pausa por `IntersectionObserver`/`visibilitychange`, `prefers-reduced-motion` inicial (`t = 15,0 s`) y dinámico (`matchMedia`), respaldo silencioso sin `getContext("2d")` y limpieza al desmontar.
   - **Sección `#resiliencia` (`SeismicResilienceSection.test.tsx`):** verificar titular, subtítulo, `.specs-row` (3 especificaciones), `.statement-band` con `oasis de luz` en clase de gradiente, enlace pill `Solicitar cotización` → `/cotizador` sin modal, `0` botones dentro de `#resiliencia` y `0` `bg-switcher`.
   - **Integración (`HomePage.test.tsx`) y auditoría (`palette-audit.test.ts`):** `10` secciones en orden, `#pilares` intacto, `13` enlaces enfocables en `<main>`, `0` botones en `#resiliencia`, `0` `%` en todo `<main>`, `VERIFIED_HOME_NUMBERS = {"5", "100", "37", "24", "7"}`, `0` menciones a `Platypi` y `0` de los 21 colores retirados.
2. **Validación final:** `npm test`, `npm run typecheck`, `npm run build` y verificación visual en escritorio (`1440×900`) y móvil (`360×640`).
