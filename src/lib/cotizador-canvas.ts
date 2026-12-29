import { MAX_PANELS, type RoofType } from "@/lib/cotizador-logic";

export const ISO_X = 0.866;
export const ISO_Y = 0.46;

export interface CanvasSize {
  w: number;
  h: number;
}

export interface PanelTrack {
  progress: number; // 0 = high above off-screen, 1 = seated on roof
  target: 0 | 1;
  startTime: number;
  delay: number;
  duration: number;
  fromVal: number;
}

export interface EquipmentTrack {
  progress: number;
  target: 0 | 1;
  startTime: number;
  fromVal: number;
}

export interface BatteryTrack {
  progress: number;
  target: 0 | 1;
  startTime: number;
  fromVal: number;
  delay: number;
}

export interface HouseAnimState {
  roofInstallStart: number;
  displayedPanelCount: number;
  panelTracks: PanelTrack[];
  inverterTrack: EquipmentTrack;
  batteryTracks: [BatteryTrack, BatteryTrack, BatteryTrack];
}

export interface HouseRenderConfig {
  roof: RoofType | null;
  isFullBlack: boolean;
  blackRoofApplied: boolean;
}

interface IsoPoint {
  x: number;
  y: number;
}

interface BoxColors {
  top: string;
  left: string;
  right: string;
}

export function createHouseAnimState(): HouseAnimState {
  return {
    roofInstallStart: -999,
    displayedPanelCount: 0,
    panelTracks: Array.from({ length: MAX_PANELS }, (_, i) => ({
      progress: 0,
      target: 0,
      startTime: 0,
      delay: 0,
      duration: 0.72 + (i % 4) * 0.08,
      fromVal: 0,
    })),
    inverterTrack: { progress: 0, target: 0, startTime: 0, fromVal: 0 },
    batteryTracks: [
      { progress: 0, target: 0, startTime: 0, fromVal: 0, delay: 0 },
      { progress: 0, target: 0, startTime: 0, fromVal: 0, delay: 0 },
      { progress: 0, target: 0, startTime: 0, fromVal: 0, delay: 0 },
    ],
  };
}

export function triggerRoofInstall(anim: HouseAnimState, nowSec: number): void {
  anim.roofInstallStart = nowSec;
}

// Differential panel update: only newly added panels descend in shuffled order; only removed panels retract!
export function syncPanelsDifferential(
  anim: HouseAnimState,
  newCount: number,
  nowSec: number,
  randomFn: () => number = Math.random
): void {
  const clamped = Math.max(0, Math.min(MAX_PANELS, newCount));
  const adding: number[] = [];
  const removing: number[] = [];

  for (let i = 0; i < MAX_PANELS; i++) {
    const shouldBeOn: 0 | 1 = i < clamped ? 1 : 0;
    const tr = anim.panelTracks[i];
    if (tr.target !== shouldBeOn) {
      if (shouldBeOn === 1) adding.push(i);
      else removing.push(i);
    }
  }

  // Shuffle newly added panels so they arrive in dynamic varied order
  for (let i = adding.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = adding[i];
    adding[i] = adding[j];
    adding[j] = tmp;
  }
  adding.forEach((idx, rank) => {
    const tr = anim.panelTracks[idx];
    tr.fromVal = tr.progress;
    tr.target = 1;
    tr.startTime = nowSec;
    tr.delay = rank * 0.14;
  });

  // Shuffle removed panels slightly so retraction also feels dynamic
  for (let i = removing.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = removing[i];
    removing[i] = removing[j];
    removing[j] = tmp;
  }
  removing.forEach((idx, rank) => {
    const tr = anim.panelTracks[idx];
    tr.fromVal = tr.progress;
    tr.target = 0;
    tr.startTime = nowSec;
    tr.delay = rank * 0.09;
  });

  anim.displayedPanelCount = clamped;
}

// Differential inverter & battery sync: never restarts already-installed modules!
export function syncEquipmentDifferential(
  anim: HouseAnimState,
  hasSystem: boolean,
  batteryModules: number,
  nowSec: number
): void {
  const invTarget: 0 | 1 = hasSystem ? 1 : 0;

  if (anim.inverterTrack.target !== invTarget) {
    anim.inverterTrack.fromVal = anim.inverterTrack.progress;
    anim.inverterTrack.target = invTarget;
    anim.inverterTrack.startTime = nowSec;
  }

  const clampedBatteries = Math.max(0, Math.min(3, batteryModules));
  let addRank = 0;
  let remRank = 0;
  for (let b = 0; b < 3; b++) {
    const bTarget: 0 | 1 = b < clampedBatteries ? 1 : 0;
    const bt = anim.batteryTracks[b];
    if (bt.target !== bTarget) {
      bt.fromVal = bt.progress;
      bt.target = bTarget;
      bt.startTime = nowSec;
      bt.delay = bTarget === 1 ? addRank++ * 0.14 : remRank++ * 0.1;
    }
  }
}

export function resizeCanvas(
  canvasEl: HTMLCanvasElement | null,
  dpr?: number
): CanvasSize | null {
  if (!canvasEl || !canvasEl.parentElement) return null;
  const r = canvasEl.parentElement.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return null;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return null;
  const rawDpr =
    dpr ??
    (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const cappedDpr = Math.min(rawDpr > 0 ? rawDpr : 1, 2);
  canvasEl.width = Math.floor(r.width * cappedDpr);
  canvasEl.height = Math.floor(r.height * cappedDpr);
  ctx.setTransform(cappedDpr, 0, 0, cappedDpr, 0, 0);
  return { w: r.width, h: r.height };
}

export function renderHouseOn(
  canvasEl: HTMLCanvasElement | null,
  size: CanvasSize,
  nowSec: number,
  config: HouseRenderConfig,
  anim: HouseAnimState
): void {
  if (!canvasEl || size.w < 20) return;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return;

  const W = size.w;
  const H = size.h;
  ctx.clearRect(0, 0, W, H);

  const scale = Math.min(W / 440, H / 380);
  const cx = W * 0.5;
  const cy = H * 0.59;

  function iso(x: number, y: number, z: number): IsoPoint {
    return {
      x: cx + (x - y) * ISO_X * scale,
      y: cy + (x + y) * ISO_Y * scale - z * scale,
    };
  }

  function poly(
    pts: readonly IsoPoint[],
    fill?: string,
    stroke?: string,
    lw = 1
  ): void {
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function box(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    cols: BoxColors,
    stroke = "rgba(15,23,42,0.12)"
  ): void {
    const p000 = iso(x, y, z);
    const p100 = iso(x + dx, y, z);
    const p110 = iso(x + dx, y + dy, z);
    const p010 = iso(x, y + dy, z);
    const p001 = iso(x, y, z + dz);
    const p101 = iso(x + dx, y, z + dz);
    const p111 = iso(x + dx, y + dy, z + dz);
    const p011 = iso(x, y + dy, z + dz);
    poly([p100, p110, p111, p101], cols.right, stroke, 0.8);
    poly([p010, p110, p111, p011], cols.left, stroke, 0.8);
    poly([p001, p101, p111, p011], cols.top, stroke, 0.8);
  }

  // Subtle architectural drafting grid
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.045)";
  ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    const a1 = iso(i * 44, -220, 0);
    const a2 = iso(i * 44, 220, 0);
    ctx.beginPath();
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(a2.x, a2.y);
    ctx.stroke();
    const b1 = iso(-220, i * 44, 0);
    const b2 = iso(220, i * 44, 0);
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Site plinth + subtle shadow
  ctx.save();
  ctx.filter = "blur(12px)";
  poly(
    [
      iso(-125, -105, -10),
      iso(125, -105, -10),
      iso(125, 115, -10),
      iso(-125, 115, -10),
    ],
    "rgba(15, 23, 42, 0.16)"
  );
  ctx.restore();

  box(
    -120,
    -100,
    -10,
    240,
    210,
    10,
    { top: "#e2e8f0", left: "#cbd5e1", right: "#b8c4d4" },
    "rgba(15,23,42,0.08)"
  );
  poly(
    [
      iso(-110, -90, 0.5),
      iso(110, -90, 0.5),
      iso(110, 100, 0.5),
      iso(-110, 100, 0.5),
    ],
    "#d8e4dc"
  );

  // Patio slab
  box(
    -88,
    -68,
    0.5,
    176,
    142,
    4,
    { top: "#f1f5f9", left: "#dce3ec", right: "#cbd5e1" },
    "rgba(15,23,42,0.07)"
  );

  // BASE HOUSE BODY (Clean middle-class contemporary home)
  const hx = -78;
  const hy = -54;
  const hdx = 156;
  const hdy = 104;
  const hz = 4.5;
  const hdz = 66;
  box(
    hx,
    hy,
    hz,
    hdx,
    hdy,
    hdz,
    {
      top: "#f8fafc",
      left: "#eef2f6",
      right: "#dde4ed",
    },
    "rgba(15,23,42,0.14)"
  );

  // Front door + warm welcoming windows on front-left (+y = 50)
  const wy = hy + hdy + 0.4;
  // Door
  poly(
    [
      iso(-58, wy, hz),
      iso(-34, wy, hz),
      iso(-34, wy, hz + 40),
      iso(-58, wy, hz + 40),
    ],
    "#8c6244",
    "rgba(15,23,42,0.2)",
    0.9
  );
  // Living room window
  poly(
    [
      iso(-18, wy, hz + 14),
      iso(58, wy, hz + 14),
      iso(58, wy, hz + 48),
      iso(-18, wy, hz + 48),
    ],
    "#bae6fd",
    "rgba(15,23,42,0.22)",
    1
  );
  // Window mullion
  const mBot = iso(20, wy + 0.2, hz + 14);
  const mTop = iso(20, wy + 0.2, hz + 48);
  ctx.strokeStyle = "rgba(15,23,42,0.35)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mBot.x, mBot.y);
  ctx.lineTo(mTop.x, mTop.y);
  ctx.stroke();

  // SIDE WALL EQUIPMENT (Differential per-module animations: never restarts existing inverter/batteries!)
  const wx = hx + hdx;
  const { inverterTrack, batteryTracks, panelTracks } = anim;

  // Advance inverter track smoothly
  if (inverterTrack.progress !== inverterTrack.target) {
    const tInv = Math.min(
      1,
      Math.max(0, (nowSec - inverterTrack.startTime) / 0.42)
    );
    const ease = 1 - Math.pow(1 - tInv, 3);
    inverterTrack.progress =
      inverterTrack.fromVal +
      (inverterTrack.target - inverterTrack.fromVal) * ease;
  }
  if (inverterTrack.progress > 0.01) {
    const invY = -28;
    const invH = 22 * inverterTrack.progress;
    box(
      wx,
      invY,
      hz + 22,
      6,
      18,
      invH,
      {
        top: "#334155",
        left: "#1e293b",
        right: "#0f172a",
      },
      "rgba(15,23,42,0.3)"
    );
    if (inverterTrack.progress > 0.4) {
      const led = iso(wx + 6.4, invY + 9, hz + 22 + invH * 0.65);
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(led.x, led.y, 2.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Advance & render each modular smart wall battery independently!
  for (let b = 0; b < 3; b++) {
    const bt = batteryTracks[b];
    if (bt.progress !== bt.target) {
      const tB = Math.min(
        1,
        Math.max(0, (nowSec - bt.startTime - bt.delay) / 0.42)
      );
      const ease = 1 - Math.pow(1 - tB, 3);
      bt.progress = bt.fromVal + (bt.target - bt.fromVal) * ease;
    }
    if (bt.progress > 0.01) {
      const by = -2 + b * 17;
      const bh = 28 * bt.progress;
      box(
        wx,
        by,
        hz + 14,
        6.5,
        13,
        bh,
        {
          top: "#ffffff",
          left: "#e2e8f0",
          right: "#cbd5e1",
        },
        "rgba(15,23,42,0.22)"
      );
      if (bt.progress > 0.35) {
        const bBot = iso(wx + 6.8, by + 6.5, hz + 18);
        const bTop = iso(wx + 6.8, by + 6.5, hz + 14 + bh - 4);
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 2.4 * scale;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bBot.x, bBot.y);
        ctx.lineTo(bTop.x, bTop.y);
        ctx.stroke();
      }
    }
  }

  // ROOF RENDERING WITH INSTALLATION ANIMATION (drops smoothly into place with settle bounce!)
  const roofElapsed = nowSec - anim.roofInstallStart;
  let roofDropZ = 0;
  let roofProgress = 1;
  if (config.roof && roofElapsed >= 0 && roofElapsed < 0.85) {
    roofProgress = Math.min(1, roofElapsed / 0.72);
    // Smooth drop with subtle structural settle
    const ease = 1 - Math.pow(1 - roofProgress, 3);
    const settle =
      roofProgress > 0.78
        ? Math.sin(((roofProgress - 0.78) / 0.22) * Math.PI) * 3.5
        : 0;
    roofDropZ = (1 - ease) * 78 + settle;
  }
  const roofZ = hz + hdz + roofDropZ;
  const isFlat = config.roof === "losa-cemento";
  const peakH = isFlat ? 5 : 36;

  // Roof palette by material
  let roofFront = "#cbd5e1";
  let roofBack = "#94a3b8";
  const gableCol = "#e2e8f0";
  if (config.roof === "teja-chilena") {
    roofFront = "#b9542b";
    roofBack = "#9a411f";
  } else if (config.roof === "teja-asfaltica") {
    roofFront = config.blackRoofApplied ? "#181c24" : "#3f4754";
    roofBack = config.blackRoofApplied ? "#0f1218" : "#2d333d";
  } else if (config.roof === "zinc") {
    roofFront = config.blackRoofApplied ? "#202630" : "#94a3b8";
    roofBack = config.blackRoofApplied ? "#141820" : "#64748b";
  } else if (config.roof === "pizarreno") {
    roofFront = "#6b7280";
    roofBack = "#4b5563";
  } else if (config.roof === "teja-cemento") {
    roofFront = config.blackRoofApplied ? "#1c1f26" : "#c65d3b";
    roofBack = config.blackRoofApplied ? "#111318" : "#a3492c";
  } else if (config.roof === "losa-cemento") {
    roofFront = "#cbd5e1";
    roofBack = "#b8c4d4";
  }

  const rx0 = hx - 6;
  const rx1 = hx + hdx + 6;
  const ry0 = hy - 6;
  const ry1 = hy + hdy + 6;
  const rym = (ry0 + ry1) * 0.5;

  if (isFlat) {
    // Flat concrete parapet roof
    box(
      rx0,
      ry0,
      roofZ,
      rx1 - rx0,
      ry1 - ry0,
      7,
      {
        top: "#cbd5e1",
        left: "#b8c4d4",
        right: "#94a3b8",
      },
      "rgba(15,23,42,0.18)"
    );
    poly(
      [
        iso(rx0 + 7, ry0 + 7, roofZ + 7.2),
        iso(rx1 - 7, ry0 + 7, roofZ + 7.2),
        iso(rx1 - 7, ry1 - 7, roofZ + 7.2),
        iso(rx0 + 7, ry1 - 7, roofZ + 7.2),
      ],
      "#94a3b8"
    );
  } else {
    // Pitched architectural roof (back slope, front-facing visible slope, and right gable triangle)
    const b0 = iso(rx0, ry0, roofZ);
    const b1 = iso(rx1, ry0, roofZ);
    const ridge0 = iso(rx0, rym, roofZ + peakH);
    const ridge1 = iso(rx1, rym, roofZ + peakH);
    const f0 = iso(rx0, ry1, roofZ);
    const f1 = iso(rx1, ry1, roofZ);

    // Back slope
    poly([b0, b1, ridge1, ridge0], roofBack, "rgba(15,23,42,0.16)", 0.9);
    // Right gable wall (+x)
    poly(
      [
        iso(hx + hdx, hy, roofZ),
        iso(hx + hdx, hy + hdy, roofZ),
        iso(hx + hdx, rym, roofZ + peakH - 2),
      ],
      gableCol,
      "rgba(15,23,42,0.12)",
      0.8
    );
    // Front slope (faces viewer — where panels land!)
    poly([ridge0, ridge1, f1, f0], roofFront, "rgba(15,23,42,0.2)", 1);

    // Rich architectural textures distinct for every roof material!
    ctx.save();
    if (config.roof === "teja-chilena") {
      // Overlapping curved clay barrel tiles in staggered horizontal rows
      const rowsT = 7;
      const colsT = 14;
      for (let r = 0; r < rowsT; r++) {
        const fA = r / rowsT;
        const fB = (r + 1) / rowsT;
        const yA = rym + (ry1 - rym) * fA;
        const yB = rym + (ry1 - rym) * fB;
        const zA = roofZ + peakH * (1 - fA);
        const zB = roofZ + peakH * (1 - fB);
        for (let c = 0; c < colsT; c++) {
          const xA = rx0 + ((rx1 - rx0) * c) / colsT;
          const xB = rx0 + ((rx1 - rx0) * (c + 1)) / colsT;
          const xMid = (xA + xB) * 0.5;
          const pL = iso(xA, yB, zB);
          const pR = iso(xB, yB, zB);
          const pMid = iso(xMid, yB + 1.8, zB - 1.2);
          const pTopL = iso(xA, yA, zA);
          // Clay barrel highlight ridge
          ctx.strokeStyle = "rgba(255, 214, 178, 0.28)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(pTopL.x, pTopL.y);
          ctx.lineTo(pL.x, pL.y);
          ctx.stroke();
          // Overlapping curved tile lip shadow
          ctx.strokeStyle = "rgba(72, 24, 8, 0.42)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(pL.x, pL.y);
          ctx.quadraticCurveTo(pMid.x, pMid.y, pR.x, pR.y);
          ctx.stroke();
        }
      }
    } else if (config.roof === "teja-asfaltica") {
      // Staggered architectural asphalt shingles with subtle tonal variation
      const rowsS = 8;
      const colsS = 10;
      for (let r = 0; r < rowsS; r++) {
        const fA = r / rowsS;
        const fB = (r + 1) / rowsS;
        const y0 = rym + (ry1 - rym) * fA;
        const y1 = rym + (ry1 - rym) * fB;
        const z0 = roofZ + peakH * (1 - fA);
        const z1 = roofZ + peakH * (1 - fB);
        const offset = (r % 2) * 0.5;
        for (let c = 0; c < colsS; c++) {
          const x0 = Math.max(rx0, rx0 + ((rx1 - rx0) * (c - offset)) / colsS);
          const x1 = Math.min(
            rx1,
            rx0 + ((rx1 - rx0) * (c + 1 - offset)) / colsS
          );
          if (x1 <= x0) continue;
          const shade =
            (r * 7 + c * 13) % 3 === 0
              ? "rgba(255,255,255,0.06)"
              : "rgba(0,0,0,0.08)";
          poly(
            [iso(x0, y0, z0), iso(x1, y0, z0), iso(x1, y1, z1), iso(x0, y1, z1)],
            shade,
            "rgba(0,0,0,0.22)",
            0.65
          );
        }
      }
    } else if (config.roof === "zinc") {
      // Sharp raised standing-seam metallic ribs with bright specular sheen
      const ribs = 16;
      for (let i = 1; i < ribs; i++) {
        const tx = rx0 + ((rx1 - rx0) * i) / ribs;
        const pTop = iso(tx, rym, roofZ + peakH);
        const pBot = iso(tx, ry1, roofZ);
        ctx.strokeStyle = config.blackRoofApplied
          ? "rgba(255, 255, 255, 0.14)"
          : "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
        const pTop2 = iso(tx + 1.4, rym, roofZ + peakH);
        const pBot2 = iso(tx + 1.4, ry1, roofZ);
        ctx.strokeStyle = "rgba(15, 23, 42, 0.30)";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(pTop2.x, pTop2.y);
        ctx.lineTo(pBot2.x, pBot2.y);
        ctx.stroke();
      }
    } else if (config.roof === "pizarreno") {
      // Corrugated fibrocement waves + horizontal sheet overlap seams
      const waves = 22;
      for (let i = 1; i < waves; i++) {
        const tx = rx0 + ((rx1 - rx0) * i) / waves;
        const pTop = iso(tx, rym, roofZ + peakH);
        const pBot = iso(tx, ry1, roofZ);
        ctx.strokeStyle =
          i % 2 === 0
            ? "rgba(255, 255, 255, 0.16)"
            : "rgba(15, 23, 42, 0.28)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
      }
      // Horizontal fibrocement panel overlap joints
      [0.33, 0.66].forEach((f) => {
        const ty = rym + (ry1 - rym) * f;
        const tz = roofZ + peakH * (1 - f);
        const a = iso(rx0, ty, tz);
        const b = iso(rx1, ty, tz);
        ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });
    } else if (config.roof === "teja-cemento") {
      // Sculpted interlocking terracotta concrete tiles (crisp horizontal courses + bold matte wave grooves)
      const rowsC = 7;
      const colsC = 11;
      for (let r = 1; r < rowsC; r++) {
        const f = r / rowsC;
        const ty = rym + (ry1 - rym) * f;
        const tz = roofZ + peakH * (1 - f);
        const a = iso(rx0, ty, tz);
        const b = iso(rx1, ty, tz);
        ctx.strokeStyle = "rgba(88, 30, 14, 0.36)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let c = 1; c < colsC; c++) {
        const tx = rx0 + ((rx1 - rx0) * c) / colsC;
        const a = iso(tx, rym, roofZ + peakH);
        const b = iso(tx, ry1, roofZ);
        ctx.strokeStyle = "rgba(255, 224, 198, 0.28)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        const a2 = iso(tx + 1.5, rym, roofZ + peakH);
        const b2 = iso(tx + 1.5, ry1, roofZ);
        ctx.strokeStyle = "rgba(88, 30, 14, 0.26)";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(a2.x, a2.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Subtle vertical rigging lines while the new roof descends into place
  if (roofDropZ > 1.5) {
    ctx.save();
    ctx.strokeStyle = `rgba(15, 23, 42, ${Math.min(0.4, roofDropZ / 90)})`;
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 4]);
    [
      iso(rx0 + 10, ry1 - 6, roofZ),
      iso(rx1 - 10, ry1 - 6, roofZ),
      iso(rx0 + 10, ry0 + 6, roofZ),
    ].forEach((pt) => {
      ctx.beginPath();
      ctx.moveTo(pt.x, 0);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  // SOLAR PANELS (MORE RECTANGULAR PROPORTION) DESCENDING IN DYNAMIC SHUFFLED ORDER!
  // Update all 20 differential panel tracks independently
  let highestActiveIdx = -1;
  for (let i = 0; i < MAX_PANELS; i++) {
    const tr = panelTracks[i];
    if (tr.progress !== tr.target) {
      const rawT = Math.max(
        0,
        Math.min(1, (nowSec - tr.startTime - tr.delay) / tr.duration)
      );
      const ease = 1 - Math.pow(1 - rawT, 3);
      tr.progress = tr.fromVal + (tr.target - tr.fromVal) * ease;
    }
    if (tr.progress > 0.01) highestActiveIdx = i;
  }

  const activeSlots = Math.max(anim.displayedPanelCount, highestActiveIdx + 1);
  if (activeSlots > 0) {
    const rows = activeSlots > 6 ? 2 : 1;
    const cols = Math.max(1, Math.ceil(activeSlots / rows));
    const pGapX = 3.5;
    const usableW = rx1 - rx0 - 20;
    const pw = Math.min(14.5, (usableW - pGapX * (cols - 1)) / cols);
    const totalGridW = cols * pw + (cols - 1) * pGapX;
    const startX = (rx0 + rx1 - totalGridW) * 0.5;

    for (let idx = 0; idx < activeSlots; idx++) {
      const tr = panelTracks[idx];
      if (tr.progress <= 0.01) continue;
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const localT = tr.progress;
      const bounce =
        tr.target === 1 && localT > 0.82 && localT < 0.995
          ? Math.sin(((localT - 0.82) / 0.18) * Math.PI) * 3.0
          : 0;
      const dropZ = (1 - localT) * 165 + bounce;

      const px0 = startX + c * (pw + pGapX);
      const px1 = px0 + pw;

      // Clearly rectangular panel 3D quad sitting cleanly on roof slope (or angled rack on flat losa)
      let py0: number;
      let py1: number;
      let pz0: number;
      let pz1: number;
      if (isFlat) {
        py0 = rows === 1 ? -16 : -34 + r * 38;
        py1 = py0 + 30;
        pz0 = roofZ + 19 + dropZ;
        pz1 = roofZ + 9 + dropZ;
      } else {
        const frac0 = rows === 1 ? 0.18 : 0.08 + r * 0.46;
        const frac1 = rows === 1 ? 0.74 : frac0 + 0.41;
        py0 = rym + (ry1 - rym) * frac0;
        py1 = rym + (ry1 - rym) * frac1;
        pz0 = roofZ + peakH * (1 - frac0) + 2 + dropZ;
        pz1 = roofZ + peakH * (1 - frac1) + 2 + dropZ;
      }

      const q0 = iso(px0, py0, pz0);
      const q1 = iso(px1, py0, pz0);
      const q2 = iso(px1, py1, pz1);
      const q3 = iso(px0, py1, pz1);

      // Fine suspended vertical threads while the panel is descending!
      if (localT < 0.99 && localT > 0.01) {
        const threadAlpha = (1 - localT) * 0.55;
        ctx.save();
        ctx.strokeStyle = `rgba(15, 23, 42, ${threadAlpha})`;
        ctx.lineWidth = 0.85;
        ctx.setLineDash([3, 3]);
        [q0, q1].forEach((corner) => {
          ctx.beginPath();
          ctx.moveTo(corner.x, 0);
          ctx.lineTo(corner.x, corner.y);
          ctx.stroke();
        });
        ctx.restore();
      }

      // Panel body: Full Black (estética > 5) vs Standard Silver-Frame Navy
      const panelFill = config.isFullBlack ? "#0b101b" : "#12325c";
      const panelBorder = config.isFullBlack ? "#273043" : "#e2e8f0";
      poly([q0, q1, q2, q3], panelFill, panelBorder, config.isFullBlack ? 0.9 : 1.3);

      // Subtle internal cell line (faint on Full Black, crisp silver-blue on Standard)
      const midA = iso((px0 + px1) * 0.5, py0, pz0);
      const midB = iso((px0 + px1) * 0.5, py1, pz1);
      ctx.strokeStyle = config.isFullBlack
        ? "rgba(148, 163, 184, 0.14)"
        : "rgba(226, 232, 240, 0.45)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(midA.x, midA.y);
      ctx.lineTo(midB.x, midB.y);
      ctx.stroke();
    }
  }
}
