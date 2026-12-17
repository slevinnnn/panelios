/**
 * Lógica pura y geometría determinista de la maqueta isométrica 2.5D
 * de resiliencia sísmica de Panelios (Spec 005 — RF-12, RF-13, RF-14, RF-16, RF-17, RNF-3).
 *
 * Portado literalmente 1:1 desde el script HTML original entregado por el usuario.
 * Todas las funciones reciben el tiempo explícitamente y no leen relojes globales.
 */

// Timeline (seconds)
export const TOTAL_DURATION = 20.5;
export const DAY_END = 5.4;
export const NIGHT_FULL = 8.0;
export const QUAKE_START = 8.8;
export const QUAKE_END = 14.0;
export const DAWN_START = 18.6;
export const REDUCED_MOTION_STATIC_TIME = 15.0;

/** Alias compatibles con la nomenclatura del plan técnico */
export const CYCLE_DURATION_S = TOTAL_DURATION;
export const REDUCED_MOTION_OASIS_TIME_S = REDUCED_MOTION_STATIC_TIME;

// Isometric projection
export const ISO_X = 0.866;
export const ISO_Y = 0.47;

export type RGBTuple = readonly [number, number, number];

export interface SeismicCanvasMetrics {
  readonly t: number;
  readonly nf: number;
  readonly night: number;
  readonly duskGlow: number;
  readonly photonStrength: number;
  readonly quake: number;
  readonly blackout: number;
  readonly backupActive: boolean;
  readonly batteryPct: number;
  readonly shakeX: number;
  readonly shakeY: number;
}

export type SeismicTimelineSample = SeismicCanvasMetrics;

export interface EffectiveCanvasRunningFlags {
  readonly inViewport: boolean;
  readonly documentHidden: boolean;
  readonly reducedMotion: boolean;
}

export interface IsometricHouseSpec {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  readonly twoStory?: boolean;
  readonly isSolar?: boolean;
  readonly failAt: number;
}

export interface IsometricStreetlightSpec {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly armDx: number;
  readonly armDy: number;
  readonly failAt: number;
  readonly spark: boolean;
}

export interface IsometricTreeSpec {
  readonly x: number;
  readonly y: number;
  readonly s: number;
}

export interface SkyStarSpec {
  readonly nx: number;
  readonly ny: number;
  readonly r: number;
  readonly phase: number;
  readonly twinkleSpeed: number;
  readonly sparkle: boolean;
}

export interface SolarPhotonSpec {
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly tx: number;
  readonly ty: number;
  readonly tz: number;
  readonly phaseOffset: number;
  readonly speed: number;
  readonly size: number;
}

export function lerp(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return a + (b - a) * k;
}

export function mixRGB(c1: RGBTuple, c2: RGBTuple, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(c1[0] + (c2[0] - c1[0]) * k)},${Math.round(c1[1] + (c2[1] - c1[1]) * k)},${Math.round(c1[2] + (c2[2] - c1[2]) * k)})`;
}

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function normalizeCycleTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const mod = t % TOTAL_DURATION;
  return mod < 0 ? mod + TOTAL_DURATION : mod;
}

export function advanceSimulationTime(
  t: number,
  dtSec: number,
  maxDtSec = 0.05,
): number {
  const safeT = normalizeCycleTime(t);
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return safeT;
  }
  const clampedDt = Math.min(dtSec, maxDtSec);
  return normalizeCycleTime(safeT + clampedDt);
}

export function advanceCycleTime(
  currentT: number,
  deltaMs: number,
  maxDeltaMs = 50,
): number {
  return advanceSimulationTime(currentT, deltaMs / 1000, maxDeltaMs / 1000);
}

export function getMetrics(
  t: number,
  options?: { readonly reducedMotion?: boolean },
): SeismicCanvasMetrics {
  const tNorm = normalizeCycleTime(t);
  const reducedMotion = Boolean(options?.reducedMotion);

  let nightFactor = 0;
  if (tNorm < DAY_END) nightFactor = 0;
  else if (tNorm < NIGHT_FULL) nightFactor = (tNorm - DAY_END) / (NIGHT_FULL - DAY_END);
  else if (tNorm < DAWN_START) nightFactor = 1;
  else nightFactor = 1 - (tNorm - DAWN_START) / (TOTAL_DURATION - DAWN_START);

  const nf = nightFactor * nightFactor * (3 - 2 * nightFactor);
  const duskGlow = Math.sin(nf * Math.PI);
  const photonStrength = Math.max(0, 1 - nf * 1.35);

  let quake = 0;
  if (!reducedMotion && tNorm >= QUAKE_START && tNorm <= QUAKE_END) {
    const p = (tNorm - QUAKE_START) / (QUAKE_END - QUAKE_START);
    quake = Math.pow(Math.sin(p * Math.PI), 1.45);
  }

  let blackout = 0;
  if (tNorm >= 10.1 && tNorm < 12.0) blackout = (tNorm - 10.1) / 1.9;
  else if (tNorm >= 12.0 && tNorm < DAWN_START) blackout = 1;
  else if (tNorm >= DAWN_START) blackout = Math.max(0, 1 - (tNorm - DAWN_START) / 1.2);

  const backupActive = tNorm >= 10.8 && tNorm < DAWN_START;
  let batteryPct = 100;
  if (tNorm < NIGHT_FULL) batteryPct = lerp(48, 100, Math.min(1, tNorm / (DAY_END + 1.2)));
  else if (backupActive) batteryPct = lerp(100, 95, (tNorm - 10.8) / (DAWN_START - 10.8));
  else if (tNorm >= DAWN_START) batteryPct = lerp(95, 62, (tNorm - DAWN_START) / (TOTAL_DURATION - DAWN_START));

  const shakeX =
    quake > 0
      ? (Math.sin(tNorm * 53) * 0.6 + Math.sin(tNorm * 89) * 0.4) * quake * 8.5
      : 0;
  const shakeY =
    quake > 0
      ? (Math.cos(tNorm * 47) * 0.6 + Math.sin(tNorm * 73) * 0.4) * quake * 4.5
      : 0;

  return {
    t: tNorm,
    nf,
    night: nf,
    duskGlow,
    photonStrength,
    quake,
    blackout,
    backupActive,
    batteryPct,
    shakeX,
    shakeY,
  };
}

export const getSeismicCanvasMetrics = getMetrics;

export function evaluateSeismicTimeline(
  t: number,
  reducedMotion = false,
): SeismicTimelineSample {
  return getMetrics(t, { reducedMotion });
}

export function getGridPower(t: number, failAt: number, seed: number): number {
  const tNorm = normalizeCycleTime(t);
  if (tNorm >= DAWN_START) return 1;
  if (tNorm < failAt - 0.6) return 1;
  if (tNorm < failAt) {
    const f = Math.sin(tNorm * 52 + seed * 17) * Math.cos(tNorm * 33 + seed * 11);
    return f > -0.15 ? 0.95 : 0.08;
  }
  if (tNorm < failAt + 0.22 && hash(Math.floor(tNorm * 24) + seed) > 0.72) return 0.4;
  return 0;
}

export function computeEffectiveCanvasRunning(
  flags: EffectiveCanvasRunningFlags,
): boolean {
  return flags.inViewport && !flags.documentHidden && !flags.reducedMotion;
}

// 3x3 modern neighborhood
export const HOUSES: readonly IsometricHouseSpec[] = [
  { id: 0, x: -206, y: -172, dx: 72, dy: 58, dz: 34, twoStory: false, failAt: 10.1 },
  { id: 1, x: -46,  y: -178, dx: 92, dy: 62, dz: 38, twoStory: true,  failAt: 10.5 },
  { id: 2, x: 112,  y: -172, dx: 76, dy: 58, dz: 34, twoStory: false, failAt: 11.1 },
  { id: 3, x: -208, y: -44,  dx: 74, dy: 78, dz: 38, twoStory: true,  failAt: 10.3 },
  { id: 4, x: -54,  y: -46,  dx: 110, dy: 82, dz: 42, isSolar: true, failAt: 999 },
  { id: 5, x: 112,  y: -44,  dx: 78, dy: 76, dz: 38, twoStory: true,  failAt: 11.4 },
  { id: 6, x: -204, y: 122,  dx: 72, dy: 56, dz: 30, twoStory: false, failAt: 10.7 },
  { id: 7, x: -46,  y: 124,  dx: 94, dy: 54, dz: 28, twoStory: false, failAt: 10.9 },
  { id: 8, x: 112,  y: 122,  dx: 76, dy: 56, dz: 30, twoStory: false, failAt: 11.7 },
];

export const STREETLIGHTS: readonly IsometricStreetlightSpec[] = [
  { id: 0, x: -108, y: -110, armDx: 12, armDy: 0, failAt: 10.2, spark: true },
  { id: 1, x: -108, y: 42,   armDx: 12, armDy: 0, failAt: 10.7, spark: true },
  { id: 2, x: 80,   y: -110, armDx: -12, armDy: 0, failAt: 11.3, spark: true },
  { id: 3, x: 80,   y: 54,   armDx: -12, armDy: 0, failAt: 11.7, spark: true },
  { id: 4, x: -8,   y: 98,   armDx: 0, armDy: -12, failAt: 11.0, spark: true },
  { id: 5, x: 152,  y: 98,   armDx: 0, armDy: -12, failAt: 12.0, spark: true },
];

export const STARS: readonly SkyStarSpec[] = (() => {
  const list: SkyStarSpec[] = [];
  for (let i = 0; i < 68; i++) {
    list.push({
      nx: hash(i * 41.3 + 7),
      ny: hash(i * 53.7 + 13) * 0.72,
      r: 0.7 + hash(i * 61.1) * 1.15,
      phase: hash(i * 71.9) * Math.PI * 2,
      twinkleSpeed: 1.2 + hash(i * 83.3) * 2.2,
      sparkle: hash(i * 97.1) > 0.85,
    });
  }
  return list;
})();

export const TREES: readonly IsometricTreeSpec[] = [
  { x: -126, y: -168, s: 0.9 }, { x: 66, y: -166, s: 0.95 }, { x: 204, y: -140, s: 0.9 },
  { x: -126, y: -26, s: 0.85 }, { x: 68, y: -38, s: 0.95 }, { x: 68, y: 34, s: 0.85 },
  { x: 204, y: 10, s: 0.95 }, { x: -122, y: 162, s: 0.88 }, { x: 74, y: 168, s: 0.92 },
  { x: 204, y: 152, s: 0.85 },
];

export const PHOTON_COUNT = 26;

export const PHOTONS: readonly SolarPhotonSpec[] = (() => {
  const list: SolarPhotonSpec[] = [];
  for (let i = 0; i < PHOTON_COUNT; i++) {
    const targetRow = i % 2;
    const tx = lerp(-36, 38, hash(i * 3.1 + 1));
    const ty = targetRow === 0 ? lerp(-28, -4, hash(i * 5.7)) : lerp(4, 26, hash(i * 7.3));
    const tz = targetRow === 0 ? 88 : 85;
    const angle = hash(i * 11.3) * Math.PI * 2;
    const dist = 34 + hash(i * 13.7) * 48;
    const sx = tx + Math.cos(angle) * dist - 14;
    const sy = ty + Math.sin(angle) * dist - 10;
    const sz = tz + 30 + hash(i * 17.9) * 46;
    const sideSign = i % 2 === 0 ? 1 : -1;
    list.push({
      sx, sy, sz,
      cx: lerp(sx, tx, 0.45) + sideSign * (14 + hash(i * 19.1) * 18),
      cy: lerp(sy, ty, 0.42) - sideSign * (12 + hash(i * 23.3) * 16),
      cz: lerp(sz, tz, 0.52) + 12,
      tx, ty, tz,
      phaseOffset: i / PHOTON_COUNT,
      speed: 0.14 + hash(i * 29.3) * 0.08,
      size: 2.2 + hash(i * 31.1) * 1.3,
    });
  }
  return list;
})();
