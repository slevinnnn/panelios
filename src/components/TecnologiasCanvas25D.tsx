"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePanelWattsLabel } from "@/components/PanelWattsContext";
import {
  ANCHOR_GUARANTEED_INTEGRITY,
  INVERTER_NODES,
  type TechTabKey,
} from "@/lib/tecnologias-data";
import {
  advanceSimulationClock,
  type BatterySimulationResult,
  type InverterSimulationResult,
  type PanelsSimulationResult,
  type SeismicSimulationResult,
} from "@/lib/tecnologias-logic";

export type TecnologiasCanvas25DProps =
  | {
      readonly tab: "paneles";
      readonly simulation: PanelsSimulationResult;
      readonly ariaLabel?: string;
      readonly className?: string;
    }
  | {
      readonly tab: "inversor";
      readonly simulation: InverterSimulationResult;
      readonly ariaLabel?: string;
      readonly className?: string;
    }
  | {
      readonly tab: "bateria";
      readonly simulation: BatterySimulationResult;
      readonly ariaLabel?: string;
      readonly className?: string;
    }
  | {
      readonly tab: "anclaje";
      readonly simulation: SeismicSimulationResult;
      readonly ariaLabel?: string;
      readonly className?: string;
    };

type ScenePayload =
  | { readonly tab: "paneles"; readonly simulation: PanelsSimulationResult }
  | { readonly tab: "inversor"; readonly simulation: InverterSimulationResult }
  | { readonly tab: "bateria"; readonly simulation: BatterySimulationResult }
  | { readonly tab: "anclaje"; readonly simulation: SeismicSimulationResult };

interface Point2D {
  x: number;
  y: number;
}

interface BoxColors {
  readonly top: string;
  readonly left: string;
  readonly right: string;
}

const ISO_X = 0.866;
const ISO_Y = 0.48;
const REDUCED_MOTION_STATIC_TIME = 1.6;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createIsoHelpers(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  unit: number,
) {
  function iso(x: number, y: number, z: number): Point2D {
    return {
      x: originX + (x - y) * ISO_X * unit,
      y: originY + (x + y) * ISO_Y * unit - z * unit,
    };
  }

  function drawPoly(
    pts: readonly Point2D[],
    fill: string | CanvasGradient | null,
    stroke: string | null = null,
    lineWidth = 1,
  ): void {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawBox(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    colors: BoxColors,
    stroke: string | null = "rgba(15, 23, 42, 0.14)",
    lineWidth = 0.9,
  ): void {
    const p100 = iso(x + dx, y, z);
    const p110 = iso(x + dx, y + dy, z);
    const p010 = iso(x, y + dy, z);
    const p001 = iso(x, y, z + dz);
    const p101 = iso(x + dx, y, z + dz);
    const p111 = iso(x + dx, y + dy, z + dz);
    const p011 = iso(x, y + dy, z + dz);

    drawPoly([p100, p110, p111, p101], colors.right, stroke, lineWidth);
    drawPoly([p010, p110, p111, p011], colors.left, stroke, lineWidth);
    drawPoly([p001, p101, p111, p011], colors.top, stroke, lineWidth);
  }

  function drawIsoGrid(
    span: number,
    step: number,
    strokeColor: string,
    z = 0,
  ): void {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    for (let i = -span; i <= span; i += step) {
      const a1 = iso(i, -span, z);
      const a2 = iso(i, span, z);
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.stroke();

      const b1 = iso(-span, i, z);
      const b2 = iso(span, i, z);
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnergyPath(
    points3D: readonly (readonly [number, number, number])[],
    baseStroke: string,
    pulseStroke: string,
    glowColor: string,
    t: number,
    speed: number,
    count: number,
    lineWidth = 2.4,
  ): void {
    const pts = points3D.map((p) => iso(p[0], p[1], p[2]));
    ctx.save();
    ctx.strokeStyle = baseStroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    const segs: { a: Point2D; b: Point2D; len: number }[] = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segs.push({ a: pts[i], b: pts[i + 1], len });
      total += len;
    }

    const sample = (dist: number): Point2D => {
      let rem = dist;
      for (const s of segs) {
        if (rem <= s.len) {
          const k = s.len > 0 ? rem / s.len : 0;
          return { x: lerp(s.a.x, s.b.x, k), y: lerp(s.a.y, s.b.y, k) };
        }
        rem -= s.len;
      }
      return pts[pts.length - 1];
    };

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 9 * Math.max(0.75, unit);
    for (let k = 0; k < count; k += 1) {
      const phase = (((t * speed + k / count) % 1) + 1) % 1;
      const head = sample(phase * total);
      const tail = sample(Math.max(0, phase * total - 18 * unit));

      ctx.strokeStyle = pulseStroke;
      ctx.lineWidth = lineWidth + 0.8;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(head.x, head.y, 2.3 * Math.max(0.8, unit * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStaticConduit(
    points3D: readonly (readonly [number, number, number])[],
    stroke: string,
    dashed = false,
  ): void {
    const pts = points3D.map((p) => iso(p[0], p[1], p[2]));
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  return { iso, drawPoly, drawBox, drawIsoGrid, drawEnergyPath, drawStaticConduit };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width * 0.5, height * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPillTag(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  text: string,
  bgColor: string,
  textColor: string,
  borderColor?: string,
  fontSize = 11,
): void {
  ctx.save();
  ctx.font = `600 ${fontSize}px "Host Grotesk", system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 9;
  const boxW = Math.max(38, metrics.width + padX * 2);
  const boxH = fontSize + 10;
  const x = centerX - boxW * 0.5;
  const y = centerY - boxH * 0.5;

  drawRoundedRectPath(ctx, x, y, boxW, boxH, boxH * 0.5);
  ctx.fillStyle = bgColor;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, centerX, centerY + 0.5);
  ctx.restore();
}

// ── Escena 1: Paneles Monocristalinos 585 W ─────────────────────────────────

function renderPanelsScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  sim: PanelsSimulationResult,
  t: number,
): void {
  const isSummer = sim.season === "verano";
  const unit = Math.min(viewW / 620, viewH / 380);
  const originX = viewW * 0.5;
  const originY = viewH * 0.62;
  const { iso, drawPoly, drawBox, drawIsoGrid, drawEnergyPath } = createIsoHelpers(
    ctx,
    originX,
    originY,
    unit,
  );

  // Fondo atmosférico Platino & Aqua Splash
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  if (isSummer) {
    skyGrad.addColorStop(0, "#e6f4f5");
    skyGrad.addColorStop(0.55, "#f4f8fa");
    skyGrad.addColorStop(1, "#edf1f4");
  } else {
    skyGrad.addColorStop(0, "#cbd5e1");
    skyGrad.addColorStop(0.55, "#dfe7ee");
    skyGrad.addColorStop(1, "#edf1f4");
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  drawIsoGrid(300, 44, "rgba(15, 23, 42, 0.045)");

  // Sol radiante en Verano vs nubes suaves en Invierno
  if (isSummer) {
    const sunX = viewW * 0.16;
    const sunY = viewH * 0.2;
    const pulse = 1 + 0.05 * Math.sin(t * 2.2);
    const halo = ctx.createRadialGradient(
      sunX,
      sunY,
      8 * unit,
      sunX,
      sunY,
      140 * unit * pulse,
    );
    halo.addColorStop(0, "rgba(254, 243, 199, 0.92)");
    halo.addColorStop(0.32, "rgba(253, 224, 71, 0.34)");
    halo.addColorStop(0.7, "rgba(133, 206, 209, 0.14)");
    halo.addColorStop(1, "rgba(133, 206, 209, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.fillStyle = "#fde047";
    ctx.shadowColor = "rgba(245, 158, 11, 0.45)";
    ctx.shadowBlur = 18 * unit;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 20 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Haz fotónico limpio hacia el módulo solar único en cubierta
    const panelTarget = iso(-10, -10, 102);
    ctx.save();
    for (let i = 0; i < 5; i += 1) {
      const ph = (((t * 0.65 + i * 0.2) % 1) + 1) % 1;
      const sx = sunX + (i - 2) * 14 * unit;
      const sy = sunY + 18 * unit + (i % 2) * 8 * unit;
      const tx = panelTarget.x + (i - 2) * 18 * unit;
      const ty = panelTarget.y + (i % 2) * 6 * unit;
      const px = lerp(sx, tx, ph);
      const py = lerp(sy, ty, ph);
      const qx = lerp(sx, tx, Math.max(0, ph - 0.18));
      const qy = lerp(sy, ty, Math.max(0, ph - 0.18));

      ctx.strokeStyle = `rgba(245, 158, 11, ${0.42 * (1 - Math.abs(ph - 0.5))})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(qx, qy);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Nubes estilizadas en Invierno + luz difusa suave
    const drawCloud = (cx: number, cy: number, scale: number, alpha: number) => {
      ctx.save();
      ctx.fillStyle = `rgba(248, 250, 252, ${alpha})`;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 20 * scale * unit, 0, Math.PI * 2);
      ctx.arc(cx + 18 * scale * unit, cy - 6 * scale * unit, 24 * scale * unit, 0, Math.PI * 2);
      ctx.arc(cx + 40 * scale * unit, cy, 18 * scale * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    const drift1 = Math.sin(t * 0.45) * 14 * unit;
    const drift2 = Math.cos(t * 0.35) * 12 * unit;
    drawCloud(viewW * 0.14 + drift1, viewH * 0.19, 1.0, 0.88);
    drawCloud(viewW * 0.34 + drift2, viewH * 0.14, 0.8, 0.72);
    drawCloud(viewW * 0.68 - drift1 * 0.6, viewH * 0.18, 0.9, 0.78);
  }

  // Plataforma arquitectónica base
  drawBox(
    -155,
    -115,
    -10,
    310,
    230,
    10,
    { top: "#e2e8f0", left: "#cbd5e1", right: "#b6c2cc" },
    "rgba(15, 23, 42, 0.08)",
  );

  // Jardín platino-aqua sutil
  drawPoly(
    [iso(-140, -100, 0.4), iso(140, -100, 0.4), iso(140, 100, 0.4), iso(-140, 100, 0.4)],
    isSummer ? "#d9eceb" : "#d5e0e6",
  );

  // Vivienda moderna isométrica (planta principal + segundo nivel)
  drawBox(
    -92,
    -68,
    0.5,
    158,
    118,
    46,
    { top: "#f8fafc", left: "#e2e8f0", right: "#cbd5e1" },
    "rgba(15, 23, 42, 0.12)",
  );

  // Ventanal frontal iluminado según cobertura energética
  const winGlow = sim.isOverloaded ? "rgba(220, 38, 38, 0.25)" : "rgba(133, 206, 209, 0.55)";
  const winStroke = sim.isOverloaded ? "rgba(220, 38, 38, 0.65)" : "rgba(42, 125, 129, 0.5)";
  drawPoly(
    [iso(-72, 50.6, 10), iso(44, 50.6, 10), iso(44, 50.6, 38), iso(-72, 50.6, 38)],
    winGlow,
    winStroke,
    1.1,
  );

  // Losa superior y segundo nivel
  drawBox(
    -98,
    -74,
    46.5,
    170,
    130,
    5,
    { top: "#ffffff", left: "#e2e8f0", right: "#cbd5e1" },
    "rgba(15, 23, 42, 0.10)",
  );
  drawBox(
    -80,
    -58,
    51.5,
    134,
    98,
    36,
    { top: "#f8fafc", left: "#e2e8f0", right: "#cbd5e1" },
    "rgba(15, 23, 42, 0.12)",
  );

  // Único módulo monocristalino 585 W representativo en el techo (SIN multiplicar N paneles)
  const roofZ = 87.5;
  const p0 = iso(-62, -44, roofZ + 16);
  const p1 = iso(36, -44, roofZ + 16);
  const p2 = iso(36, 26, roofZ + 4);
  const p3 = iso(-62, 26, roofZ + 4);

  const panelGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
  panelGrad.addColorStop(0, isSummer ? "#0d2645" : "#152b44");
  panelGrad.addColorStop(0.5, isSummer ? "#1d4e89" : "#224368");
  panelGrad.addColorStop(1, "#0b1526");

  const panelBorder = sim.isOverloaded ? "#dc2626" : isSummer ? "#85ced1" : "#64748b";
  drawPoly([p0, p1, p2, p3], panelGrad, panelBorder, 1.8);

  // Grilla interna de celdas Half-Cell N-Type
  ctx.save();
  ctx.strokeStyle = isSummer ? "rgba(133, 206, 209, 0.45)" : "rgba(203, 213, 225, 0.35)";
  ctx.lineWidth = 0.9;
  for (let i = 1; i < 6; i += 1) {
    const cx = lerp(-62, 36, i / 6);
    const a = iso(cx, -44, roofZ + 16);
    const b = iso(cx, 26, roofZ + 4);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const midA = iso(-62, -9, roofZ + 10);
  const midB = iso(36, -9, roofZ + 10);
  ctx.beginPath();
  ctx.moveTo(midA.x, midA.y);
  ctx.lineTo(midB.x, midB.y);
  ctx.stroke();
  ctx.restore();

  // Destello de radiación sobre el módulo
  const glintPos = (((t * (isSummer ? 0.5 : 0.22)) % 1.4) + 1.4) % 1.4 - 0.2;
  if (glintPos > 0 && glintPos < 1) {
    const gx1 = lerp(-62, 36, Math.max(0, glintPos - 0.14));
    const gx2 = lerp(-62, 36, Math.min(1, glintPos + 0.14));
    drawPoly(
      [
        iso(gx1, -44, roofZ + 16),
        iso(gx2, -44, roofZ + 16),
        iso(gx2, 26, roofZ + 4),
        iso(gx1, 26, roofZ + 4),
      ],
      isSummer ? "rgba(133, 206, 209, 0.28)" : "rgba(248, 250, 252, 0.16)",
    );
  }

  // Flujo energético animado desde el módulo hacia la vivienda (intensidad ligada a N y estación)
  const powerNorm = Math.min(1, sim.panelCount / 12);
  const particleCount = Math.max(2, Math.round(2 + powerNorm * 4));
  const flowSpeed = isSummer ? 0.65 + powerNorm * 0.3 : 0.35 + powerNorm * 0.18;
  const flowColor = sim.isOverloaded ? "#dc2626" : "#2a7d81";
  const flowBase = sim.isOverloaded
    ? "rgba(220, 38, 38, 0.28)"
    : "rgba(42, 125, 129, 0.32)";
  const flowGlow = sim.isOverloaded ? "#f87171" : "#85ced1";

  drawEnergyPath(
    [
      [36, 4, roofZ + 7],
      [66, 4, roofZ + 4],
      [66, 4, 24],
      [66, 36, 24],
      [44, 48, 24],
    ],
    flowBase,
    flowColor,
    flowGlow,
    t,
    flowSpeed,
    particleCount,
    2.6,
  );

  // Indicador limpio de intensidad/potencia en el lienzo (sin multiplicar paneles)
  const meterX = viewW - 148 * Math.min(1.1, Math.max(0.82, unit));
  const meterY = 24;
  const meterW = 132 * Math.min(1.1, Math.max(0.82, unit));
  const meterH = 54;
  ctx.save();
  drawRoundedRectPath(ctx, meterX, meterY, meterW, meterH, 12);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.strokeStyle = sim.isOverloaded ? "#dc2626" : "#b6c2cc";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = `600 11px "Host Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `${sim.panelCount} ${sim.panelCount === 1 ? "panel" : "paneles"} · ${sim.availableWatts} W`,
    meterX + 10,
    meterY + 9,
  );

  // Barra limpia de capacidad escalada
  const barX = meterX + 10;
  const barY = meterY + 30;
  const barW = meterW - 20;
  const barH = 7;
  drawRoundedRectPath(ctx, barX, barY, barW, barH, 4);
  ctx.fillStyle = "#edf1f4";
  ctx.fill();

  const fillW = Math.max(8, barW * powerNorm);
  drawRoundedRectPath(ctx, barX, barY, fillW, barH, 4);
  ctx.fillStyle = sim.isOverloaded ? "#dc2626" : "#2a7d81";
  ctx.fill();

  ctx.fillStyle = "#475569";
  ctx.font = `500 10px "Host Grotesk", system-ui, sans-serif`;
  ctx.fillText(
    isSummer ? "Verano · 100 % radiación" : "Invierno · 46 % radiación",
    meterX + 10,
    meterY + 40,
  );
  ctx.restore();
}

// ── Escena 2: Inversor Huawei SUN2000 Híbrido L1 ────────────────────────────

function renderInverterScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  sim: InverterSimulationResult,
  t: number,
  panelWattsLabel: string,
): void {
  const isNight = sim.moment === "noche";
  const isDawn = sim.moment === "madrugada";
  const isDarkSky = isNight || isDawn;

  const unit = Math.min(viewW / 660, viewH / 400);
  const originX = viewW * 0.5;
  const originY = viewH * 0.56;
  const { iso, drawPoly, drawBox, drawIsoGrid, drawEnergyPath, drawStaticConduit } =
    createIsoHelpers(ctx, originX, originY, unit);

  // Cielo reactivo al momento del día
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  if (isNight) {
    bg.addColorStop(0, "#0b1526");
    bg.addColorStop(1, "#142026");
  } else if (isDawn) {
    bg.addColorStop(0, "#142026");
    bg.addColorStop(1, "#1e293b");
  } else {
    bg.addColorStop(0, "#e8f4f5");
    bg.addColorStop(1, "#edf1f4");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  drawIsoGrid(
    320,
    48,
    isDarkSky ? "rgba(133, 206, 209, 0.08)" : "rgba(15, 23, 42, 0.05)",
  );

  // Plataforma isométrica del ecosistema Huawei
  drawBox(
    -175,
    -145,
    -10,
    350,
    290,
    10,
    isDarkSky
      ? { top: "#142026", left: "#0f172a", right: "#0b1526" }
      : { top: "#f8fafc", left: "#e2e8f0", right: "#cbd5e1" },
    isDarkSky ? "rgba(133, 206, 209, 0.16)" : "rgba(15, 23, 42, 0.09)",
  );

  // Coordenadas 3D de los 5 nodos del diagrama
  const P_POS: readonly [number, number, number] = [-105, -85, 26];
  const B_POS: readonly [number, number, number] = [-105, 85, 24];
  const I_POS: readonly [number, number, number] = [0, 0, 26];
  const H_POS: readonly [number, number, number] = [105, -85, 24];
  const G_POS: readonly [number, number, number] = [105, 85, 24];

  const idleConduit = isDarkSky
    ? "rgba(148, 163, 184, 0.28)"
    : "rgba(100, 116, 139, 0.30)";

  // 1) Paneles -> Inversor
  const pathPanelsToInv: readonly (readonly [number, number, number])[] = [
    [-82, -62, 16],
    [-40, -32, 16],
    [-14, -10, 16],
  ];
  if (sim.flows.panelsToInverter) {
    drawEnergyPath(
      pathPanelsToInv,
      "rgba(245, 158, 11, 0.32)",
      "#f59e0b",
      "#fbbf24",
      t,
      0.75,
      4,
      2.6,
    );
  } else {
    drawStaticConduit(pathPanelsToInv, idleConduit);
  }

  // 2) Inversor <-> Batería LUNA2000
  const pathInvToBat: readonly (readonly [number, number, number])[] = [
    [-14, 10, 16],
    [-46, 40, 16],
    [-82, 68, 16],
  ];
  const pathBatToInv: readonly (readonly [number, number, number])[] = [
    [-82, 68, 16],
    [-46, 40, 16],
    [-14, 10, 16],
  ];
  if (sim.flows.inverterToBattery) {
    drawEnergyPath(
      pathInvToBat,
      isDarkSky ? "rgba(248, 250, 252, 0.28)" : "rgba(11, 21, 38, 0.22)",
      isDarkSky ? "#f8fafc" : "#0b1526",
      isDarkSky ? "#cbd5e1" : "#475569",
      t,
      0.7,
      4,
      2.6,
    );
  } else if (sim.flows.batteryToInverter) {
    drawEnergyPath(
      pathBatToInv,
      isDarkSky || sim.blackout ? "rgba(248, 250, 252, 0.32)" : "rgba(11, 21, 38, 0.28)",
      isDarkSky || sim.blackout ? "#ffffff" : "#0b1526",
      isDarkSky || sim.blackout ? "#cbd5e1" : "#475569",
      t,
      sim.blackout ? 0.95 : 0.72,
      4,
      2.8,
    );
  } else {
    drawStaticConduit(pathInvToBat, idleConduit);
  }

  // 3) Inversor -> Tu Hogar
  const pathInvToHome: readonly (readonly [number, number, number])[] = [
    [14, -10, 16],
    [48, -38, 16],
    [82, -66, 16],
  ];
  if (sim.flows.inverterToHome) {
    drawEnergyPath(
      pathInvToHome,
      isDarkSky || sim.blackout ? "rgba(248, 250, 252, 0.3)" : "rgba(11, 21, 38, 0.26)",
      isDarkSky || sim.blackout ? "#ffffff" : "#0b1526",
      isDarkSky || sim.blackout ? "#cbd5e1" : "#475569",
      t,
      0.85,
      4,
      2.8,
    );
  } else {
    drawStaticConduit(pathInvToHome, idleConduit);
  }

  // 4) Red Eléctrica -> Inversor
  const pathGridToInv: readonly (readonly [number, number, number])[] = [
    [82, 68, 16],
    [46, 38, 16],
    [14, 10, 16],
  ];
  if (sim.gridDisconnected) {
    drawStaticConduit(pathGridToInv, "rgba(220, 38, 38, 0.55)", true);
    const mid = iso(52, 42, 18);
    ctx.save();
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mid.x - 6, mid.y - 6);
    ctx.lineTo(mid.x + 6, mid.y + 6);
    ctx.moveTo(mid.x + 6, mid.y - 6);
    ctx.lineTo(mid.x - 6, mid.y + 6);
    ctx.stroke();
    ctx.restore();
  } else if (sim.flows.gridToInverter) {
    drawEnergyPath(
      pathGridToInv,
      "rgba(148, 163, 184, 0.35)",
      "#94a3b8",
      "#cbd5e1",
      t,
      0.65,
      3,
      2.4,
    );
  } else {
    drawStaticConduit(pathGridToInv, idleConduit);
  }

  // ── Nodo 1: Paneles 585 W ──
  drawBox(-132, -110, 1, 56, 52, 10, {
    top: "#e2e8f0",
    left: "#cbd5e1",
    right: "#94a3b8",
  });
  const pp0 = iso(-128, -104, 24);
  const pp1 = iso(-80, -104, 24);
  const pp2 = iso(-80, -64, 14);
  const pp3 = iso(-128, -64, 14);
  drawPoly(
    [pp0, pp1, pp2, pp3],
    sim.flows.panelsToInverter ? "#1e293b" : "#0b1526",
    sim.flows.panelsToInverter ? "#cbd5e1" : "#64748b",
    1.4,
  );

  // ── Nodo 2: Huawei LUNA2000 (torre blanca con SoC y línea de reserva) ──
  const batX = -124;
  const batY = 66;
  const batH = 56;
  drawBox(batX, batY, 1, 34, 28, batH, {
    top: "#ffffff",
    left: "#f1f5f9",
    right: "#cbd5e1",
  });
  // Cabezal oscuro Huawei LUNA2000
  drawBox(batX, batY, 1 + batH, 34, 28, 8, {
    top: "#334155",
    left: "#1e293b",
    right: "#0f172a",
  });

  // Medidor visual SoC + línea horizontal de Reserva Intocable
  const gaugeBottom = 6;
  const gaugeHeight = batH - 12;
  const socTop = gaugeBottom + (gaugeHeight * sim.socPct) / 100;
  const reserveZ = gaugeBottom + (gaugeHeight * sim.reservePct) / 100;
  const gx1 = batX + 10;
  const gx2 = batX + 24;
  const gy = batY + 28.4;

  drawPoly(
    [
      iso(gx1, gy, gaugeBottom),
      iso(gx2, gy, gaugeBottom),
      iso(gx2, gy, gaugeBottom + gaugeHeight),
      iso(gx1, gy, gaugeBottom + gaugeHeight),
    ],
    "rgba(15, 23, 42, 0.16)",
  );
  drawPoly(
    [
      iso(gx1, gy, gaugeBottom),
      iso(gx2, gy, gaugeBottom),
      iso(gx2, gy, socTop),
      iso(gx1, gy, socTop),
    ],
    sim.blackout ? "#0f172a" : "#475569",
  );

  // Línea de umbral de Reserva Intocable
  const rA = iso(gx1 - 3, gy + 0.3, reserveZ);
  const rB = iso(gx2 + 3, gy + 0.3, reserveZ);
  ctx.save();
  ctx.strokeStyle = "#0b1526";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(rA.x, rA.y);
  ctx.lineTo(rB.x, rB.y);
  ctx.stroke();
  ctx.restore();

  // ── Nodo 3: Huawei SUN2000 central con pulso monocromático ──
  const invCenter = iso(I_POS[0], I_POS[1], 32);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  const auraR = (38 + pulse * 14) * unit;
  const aura = ctx.createRadialGradient(
    invCenter.x,
    invCenter.y,
    4,
    invCenter.x,
    invCenter.y,
    auraR,
  );
  aura.addColorStop(
    0,
    isDarkSky
      ? `rgba(255, 255, 255, ${sim.blackout ? 0.28 : 0.18})`
      : `rgba(11, 21, 38, ${sim.blackout ? 0.24 : 0.14})`,
  );
  aura.addColorStop(1, "rgba(11, 21, 38, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(invCenter.x, invCenter.y, auraR, 0, Math.PI * 2);
  ctx.fill();

  drawBox(-24, -22, 1, 48, 44, 42, {
    top: "#ffffff",
    left: "#f8fafc",
    right: "#cbd5e1",
  }, "#0b1526", 1.3);

  // Indicador frontal monocromático del Huawei SUN2000
  const ledPt = iso(24.4, 0, 26);
  ctx.save();
  ctx.fillStyle = sim.blackout ? "#dc2626" : "#0b1526";
  ctx.shadowColor = sim.blackout ? "#dc2626" : "#475569";
  ctx.shadowBlur = 8 * unit;
  ctx.beginPath();
  ctx.arc(ledPt.x, ledPt.y, 4.2 * Math.max(0.8, unit), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ── Nodo 4: Tu Hogar ──
  drawBox(76, -114, 1, 60, 56, 36, {
    top: "#f8fafc",
    left: "#e2e8f0",
    right: "#cbd5e1",
  });
  drawBox(82, -108, 37, 48, 44, 16, {
    top: "#ffffff",
    left: "#e2e8f0",
    right: "#b6c2cc",
  });
  const homeWinFill = sim.flows.inverterToHome
    ? isDarkSky
      ? "#f8fafc"
      : "#1e293b"
    : "#94a3b8";
  drawPoly(
    [iso(86, -57.6, 10), iso(124, -57.6, 10), iso(124, -57.6, 28), iso(86, -57.6, 28)],
    homeWinFill,
    "rgba(15, 23, 42, 0.25)",
    0.9,
  );

  // ── Nodo 5: Red Eléctrica ──
  const poleBase = iso(106, 86, 1);
  const poleTop = iso(106, 86, 62);
  const armL = iso(92, 86, 54);
  const armR = iso(120, 86, 54);
  ctx.save();
  ctx.strokeStyle = sim.gridDisconnected
    ? "#dc2626"
    : isDarkSky
      ? "#cbd5e1"
      : "#475569";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(poleBase.x, poleBase.y);
  ctx.lineTo(poleTop.x, poleTop.y);
  ctx.moveTo(armL.x, armL.y);
  ctx.lineTo(armR.x, armR.y);
  ctx.stroke();
  ctx.restore();

  // Etiquetas limpias de los 5 nodos
  const tagBg = isDarkSky ? "rgba(15, 23, 42, 0.88)" : "rgba(255, 255, 255, 0.94)";
  const tagInk = isDarkSky ? "#f8fafc" : "#0f172a";
  const tagBorder = isDarkSky ? "rgba(203, 213, 225, 0.35)" : "#b6c2cc";

  const labelPanels = iso(P_POS[0], P_POS[1], 44);
  const labelBat = iso(B_POS[0], B_POS[1], 78);
  const labelInv = iso(I_POS[0], I_POS[1], 58);
  const labelHome = iso(H_POS[0], H_POS[1], 66);
  const labelGrid = iso(G_POS[0], G_POS[1], 74);

  drawPillTag(ctx, labelPanels.x, labelPanels.y, `Paneles ${panelWattsLabel}`, tagBg, tagInk, tagBorder, 10);
  drawPillTag(
    ctx,
    labelBat.x,
    labelBat.y,
    `${INVERTER_NODES[1].label} · ${sim.socPct} %`,
    tagBg,
    tagInk,
    tagBorder,
    10,
  );
  drawPillTag(
    ctx,
    labelInv.x,
    labelInv.y,
    INVERTER_NODES[2].label,
    "#0b1526",
    "#ffffff",
    "#0b1526",
    10.5,
  );
  drawPillTag(ctx, labelHome.x, labelHome.y, INVERTER_NODES[3].label, tagBg, tagInk, tagBorder, 10);
  drawPillTag(
    ctx,
    labelGrid.x,
    labelGrid.y,
    sim.gridDisconnected ? "Red desconectada" : INVERTER_NODES[4].label,
    sim.gridDisconnected ? "#fef2f2" : tagBg,
    sim.gridDisconnected ? "#dc2626" : tagInk,
    sim.gridDisconnected ? "#dc2626" : tagBorder,
    10,
  );

  // Insignia de conmutación UPS < 10 ms en corte de luz + etiqueta de reserva
  if (sim.blackout && sim.transferTimeLabel) {
    drawPillTag(
      ctx,
      invCenter.x,
      invCenter.y - 54 * unit,
      `Respaldo UPS ${sim.transferTimeLabel}`,
      "#0b1526",
      "#ffffff",
      "#0b1526",
      11,
    );
  }
  drawPillTag(
    ctx,
    labelBat.x,
    labelBat.y + 22,
    `Reserva ${sim.reservePct} %`,
    "#edf1f4",
    "#0b1526",
    "#64748b",
    9.5,
  );
}

// ── Escena 3: Batería Modular Huawei LUNA2000-5-E0 ──────────────────────────

function renderBatteryScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  sim: BatterySimulationResult,
  t: number,
): void {
  const unit = Math.min(viewW / 620, viewH / 380);
  const originX = viewW * 0.48;
  const originY = viewH * 0.62;
  const { iso, drawPoly, drawBox, drawIsoGrid, drawEnergyPath, drawStaticConduit } =
    createIsoHelpers(ctx, originX, originY, unit);

  // Fondo claro de estudio Platino & Aqua Splash
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, "#eef6f7");
  bg.addColorStop(0.55, "#f8fafc");
  bg.addColorStop(1, "#edf1f4");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  drawIsoGrid(300, 44, "rgba(15, 23, 42, 0.045)");

  // Base arquitectónica
  drawBox(
    -160,
    -110,
    -10,
    330,
    220,
    10,
    { top: "#f1f5f9", left: "#e2e8f0", right: "#cbd5e1" },
    "rgba(15, 23, 42, 0.08)",
  );

  // Pulso suave Aqua Splash detrás de la torre Huawei LUNA2000
  const towerCenter = iso(-76, 4, 54);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  const haloR = (68 + pulse * 18) * unit;
  const halo = ctx.createRadialGradient(
    towerCenter.x,
    towerCenter.y,
    10,
    towerCenter.x,
    towerCenter.y,
    haloR,
  );
  halo.addColorStop(0, `rgba(133, 206, 209, ${0.42 + pulse * 0.14})`);
  halo.addColorStop(0.6, "rgba(42, 125, 129, 0.12)");
  halo.addColorStop(1, "rgba(133, 206, 209, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(towerCenter.x, towerCenter.y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Única torre blanca Huawei LUNA2000 (0 torres duplicadas; escala indicada con segmentos LED)
  const bx = -104;
  const by = -20;
  const bdx = 54;
  const bdy = 42;
  const bdz = 94;

  // Pedestal base
  drawBox(bx - 4, by - 4, 0.5, bdx + 8, bdy + 8, 6, {
    top: "#cbd5e1",
    left: "#94a3b8",
    right: "#64748b",
  });

  // Cuerpo blanco icónico Huawei LUNA2000
  drawBox(
    bx,
    by,
    6.5,
    bdx,
    bdy,
    bdz,
    { top: "#ffffff", left: "#f8fafc", right: "#e2e8f0" },
    "rgba(15, 23, 42, 0.14)",
    1.1,
  );

  // Módulo de potencia superior oscuro Huawei
  drawBox(bx, by, 6.5 + bdz, bdx, bdy, 15, {
    top: "#334155",
    left: "#1e293b",
    right: "#0f172a",
  });

  // Aro LED Aqua Splash en el módulo superior
  const ledCenter = iso(bx + bdx * 0.5, by + bdy + 0.5, 6.5 + bdz + 7.5);
  ctx.save();
  ctx.strokeStyle = "#85ced1";
  ctx.shadowColor = "#85ced1";
  ctx.shadowBlur = 10 * unit;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ledCenter.x, ledCenter.y, 5.2 * Math.max(0.8, unit), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Indicador de energía útil 90 % DoD + 10 % buffer en la cara frontal
  const fy = by + bdy + 0.5;
  const gx1 = bx + 12;
  const gx2 = bx + 26;
  const gBot = 14;
  const gH = 74;
  const dodSplit = gBot + gH * 0.1;

  // 10 % buffer protegido
  drawPoly(
    [
      iso(gx1, fy, gBot),
      iso(gx2, fy, gBot),
      iso(gx2, fy, dodSplit),
      iso(gx1, fy, dodSplit),
    ],
    "#cbd5e1",
    "rgba(15, 23, 42, 0.16)",
    0.8,
  );

  // 90 % energía útil DoD en Aqua Splash
  const dodFillTop = dodSplit + gH * 0.9;
  const dodGrad = ctx.createLinearGradient(
    iso(gx1, fy, dodFillTop).x,
    iso(gx1, fy, dodFillTop).y,
    iso(gx1, fy, dodSplit).x,
    iso(gx1, fy, dodSplit).y,
  );
  dodGrad.addColorStop(0, "#85ced1");
  dodGrad.addColorStop(1, "#2a7d81");
  drawPoly(
    [
      iso(gx1, fy, dodSplit),
      iso(gx2, fy, dodSplit),
      iso(gx2, fy, dodFillTop),
      iso(gx1, fy, dodFillTop),
    ],
    dodGrad,
    "#2a7d81",
    0.9,
  );

  // 4 segmentos LED limpios que indican la escala de 1..4 módulos sin apilar copias
  for (let i = 0; i < 4; i += 1) {
    const isLit = i < sim.modules;
    const z0 = 18 + i * 18;
    drawPoly(
      [
        iso(bx + 34, fy, z0),
        iso(bx + 44, fy, z0),
        iso(bx + 44, fy, z0 + 11),
        iso(bx + 34, fy, z0 + 11),
      ],
      isLit ? "#85ced1" : "#e2e8f0",
      isLit ? "#2a7d81" : "#b6c2cc",
      0.9,
    );
  }

  // Vivienda respaldada a la derecha
  drawBox(56, -54, 0.5, 92, 86, 46, {
    top: "#f8fafc",
    left: "#e2e8f0",
    right: "#cbd5e1",
  });
  drawBox(64, -46, 46.5, 76, 70, 24, {
    top: "#ffffff",
    left: "#e2e8f0",
    right: "#b6c2cc",
  });
  const homeActive = sim.activeLoadWatts > 0;
  drawPoly(
    [iso(68, 32.5, 12), iso(134, 32.5, 12), iso(134, 32.5, 36), iso(68, 32.5, 36)],
    homeActive ? "rgba(133, 206, 209, 0.65)" : "rgba(148, 163, 184, 0.3)",
    homeActive ? "#2a7d81" : "#94a3b8",
    1.1,
  );

  // Flujo de respaldo desde Huawei LUNA2000 hacia Tu Hogar
  const backupPath: readonly (readonly [number, number, number])[] = [
    [bx + bdx, 2, 40],
    [4, 2, 40],
    [4, -8, 22],
    [56, -8, 22],
  ];
  if (homeActive) {
    const speed = 0.45 + Math.min(0.65, sim.activeLoadWatts / 900);
    drawEnergyPath(
      backupPath,
      "rgba(42, 125, 129, 0.34)",
      "#2a7d81",
      "#85ced1",
      t,
      speed,
      4,
      2.8,
    );
  } else {
    drawStaticConduit(backupPath, "rgba(100, 116, 139, 0.32)", true);
  }

  // Etiquetas de telemetría limpias
  const usableLabel = String(sim.usableKwh).replace(".", ",");
  const batTagPos = iso(bx + bdx * 0.5, by + bdy * 0.5, 126);
  const homeTagPos = iso(102, -10, 86);
  drawPillTag(
    ctx,
    batTagPos.x,
    batTagPos.y,
    `Huawei LUNA2000 · 90 % DoD (${usableLabel} kWh)`,
    "#85ced1",
    "#04262b",
    "#2a7d81",
    10.5,
  );
  drawPillTag(
    ctx,
    homeTagPos.x,
    homeTagPos.y,
    homeActive ? `Hogar · ${sim.activeLoadWatts} W` : "Hogar · En espera",
    "rgba(255, 255, 255, 0.94)",
    "#0f172a",
    "#b6c2cc",
    10,
  );
}

// ── Escena 4: Anclaje Antisísmico Panelios 9.0+ ─────────────────────────────

function renderAnchorScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  sim: SeismicSimulationResult,
  t: number,
  reducedMotion: boolean,
): void {
  const unit = Math.min(viewW / 620, viewH / 380);
  const vibAmp = reducedMotion ? 0 : sim.intensity * 6.5 * unit;
  const vibX = vibAmp * Math.sin(t * 28);
  const vibY = vibAmp * 0.45 * Math.cos(t * 23);

  const originX = viewW * 0.5 + vibX * 0.35;
  const originY = viewH * 0.6 + vibY * 0.35;
  const { iso, drawPoly, drawBox, drawIsoGrid } = createIsoHelpers(
    ctx,
    originX,
    originY,
    unit,
  );

  // Fondo técnico claro Platino & Aqua Splash
  const bg = ctx.createLinearGradient(0, 0, 0, viewH);
  bg.addColorStop(0, "#eef3f6");
  bg.addColorStop(1, "#f8fafc");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  drawIsoGrid(300, 40, "rgba(15, 23, 42, 0.045)");

  // Onda sísmica en sustrato inferior proporcional a stressPct (0–100 %)
  ctx.save();
  const waveBaseY = viewH - 34;
  ctx.strokeStyle =
    sim.stressPct >= 50
      ? "rgba(220, 38, 38, 0.65)"
      : sim.stressPct > 0
        ? "rgba(11, 21, 38, 0.55)"
        : "rgba(148, 163, 184, 0.55)";
  ctx.lineWidth = sim.stressPct > 0 ? 2 : 1.2;
  ctx.beginPath();
  for (let px = 24; px <= viewW - 24; px += 4) {
    const normX = (px - 24) / Math.max(1, viewW - 48);
    const envelope = Math.sin(normX * Math.PI);
    const freq = 10 + sim.intensity * 16;
    const amp = sim.waveAmplitude * 15 * envelope;
    const py =
      waveBaseY +
      Math.sin(normX * freq * Math.PI - (reducedMotion ? 0.8 : t * 14)) * amp;
    if (px === 24) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // Sustrato base con vibración proporcional (mientras el conjunto estructural permanece rígido 0,0 mm)
  drawBox(
    -155 + (reducedMotion ? 0 : vibX * 0.6),
    -95,
    -16,
    310,
    190,
    12,
    { top: "#e2e8f0", left: "#cbd5e1", right: "#b6c2cc" },
    "rgba(15, 23, 42, 0.1)",
  );

  // 1) Cercha estructural portante (Hotspot 1)
  const isHot1 = sim.activeHotspot.id === 1;
  drawBox(
    -135,
    -24,
    -4,
    270,
    48,
    32,
    {
      top: isHot1 ? "#334155" : "#475569",
      left: "#1e293b",
      right: "#0f172a",
    },
    isHot1 ? "#0b1526" : "rgba(15, 23, 42, 0.25)",
    isHot1 ? 1.8 : 1,
  );

  // 2) Cubierta de techumbre sobre cercha
  drawBox(
    -140,
    -74,
    28,
    280,
    148,
    9,
    { top: "#e2e8f0", left: "#cbd5e1", right: "#94a3b8" },
    "rgba(15, 23, 42, 0.12)",
  );

  // 3) Sello EPDM bicapa impermeable (Hotspot 3)
  const isHot3 = sim.activeHotspot.id === 3;
  drawBox(
    -22,
    -22,
    37,
    44,
    44,
    8,
    { top: "#1e293b", left: "#0f172a", right: "#0b1526" },
    isHot3 ? "#0b1526" : "#475569",
    isHot3 ? 2.2 : 1.2,
  );
  // Junta superior impermeable
  const epdmCenter = iso(0, 0, 45.5);
  ctx.save();
  ctx.strokeStyle = isHot3 ? "#0b1526" : "rgba(71, 85, 105, 0.7)";
  ctx.lineWidth = isHot3 ? 2.4 : 1.4;
  ctx.beginPath();
  ctx.ellipse(epdmCenter.x, epdmCenter.y, 24 * unit, 13 * unit, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4) Perno inoxidable A2/304 + escuadra estructural atravesando cubierta hasta cercha (Hotspot 2)
  const isHot2 = sim.activeHotspot.id === 2;
  // Vástago de anclaje penetrando cercha
  drawBox(
    -6,
    -6,
    4,
    12,
    12,
    66,
    { top: "#ffffff", left: "#cbd5e1", right: "#64748b" },
    isHot2 ? "#0b1526" : "rgba(15, 23, 42, 0.28)",
    isHot2 ? 2 : 1,
  );
  // Cabeza hexagonal + escuadra L inoxidable
  drawBox(
    -16,
    -14,
    45,
    32,
    28,
    28,
    { top: "#f8fafc", left: "#e2e8f0", right: "#94a3b8" },
    isHot2 ? "#0b1526" : "rgba(15, 23, 42, 0.25)",
    isHot2 ? 2 : 1,
  );

  // 5) Riel de aluminio anodizado 6005-T5
  drawBox(
    -128,
    -12,
    73,
    256,
    24,
    14,
    { top: "#f8fafc", left: "#cbd5e1", right: "#94a3b8" },
    "rgba(15, 23, 42, 0.18)",
  );

  // 6) Panel solar rígido fijado solidariamente al riel (0,0 mm desplazamiento relativo)
  const p0 = iso(-112, -52, 92);
  const p1 = iso(112, -52, 92);
  const p2 = iso(112, 46, 87);
  const p3 = iso(-112, 46, 87);
  const pGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
  pGrad.addColorStop(0, "#0f172a");
  pGrad.addColorStop(0.5, "#1e293b");
  pGrad.addColorStop(1, "#0b1526");
  drawPoly([p0, p1, p2, p3], pGrad, "#cbd5e1", 1.8);

  // Grilla interna del panel solar
  ctx.save();
  ctx.strokeStyle = "rgba(203, 213, 225, 0.28)";
  ctx.lineWidth = 0.85;
  for (let i = 1; i < 6; i += 1) {
    const x = lerp(-112, 112, i / 6);
    const a = iso(x, -52, 92);
    const b = iso(x, 46, 87);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();

  // Vectores de fuerza disipada (viento y corte sísmico)
  const drawArrow = (from: Point2D, to: Point2D, color: string, width: number) => {
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    const head = 7 * Math.max(0.8, unit);
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - head * Math.cos(ang - 0.45), to.y - head * Math.sin(ang - 0.45));
    ctx.lineTo(to.x - head * Math.cos(ang + 0.45), to.y - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (sim.windForceVector > 0) {
    const len = (24 + sim.windForceVector * 36) * unit;
    const pulseShift = reducedMotion ? 0 : Math.sin(t * 7) * 4 * unit;
    for (let i = 0; i < 2; i += 1) {
      const target = iso(-115, -24 + i * 38, 92);
      drawArrow(
        { x: target.x - len + pulseShift, y: target.y - 8 * unit },
        { x: target.x - 6 * unit + pulseShift, y: target.y },
        "#475569",
        2.2,
      );
    }
    // Reacción disipada hacia la cercha estructural
    drawArrow(iso(0, 0, 56), iso(0, 0, 12), "#0b1526", 2.4);
  }

  if (sim.seismicShearVector > 0) {
    const shearLen = (22 + sim.seismicShearVector * 34) * unit;
    const dir = reducedMotion ? 1 : Math.sin(t * 16) >= 0 ? 1 : -1;
    const baseL = iso(-95, 24, 10);
    const baseR = iso(95, 24, 10);
    drawArrow(
      baseL,
      { x: baseL.x + shearLen * dir, y: baseL.y },
      "#dc2626",
      2.2,
    );
    drawArrow(
      baseR,
      { x: baseR.x - shearLen * dir, y: baseR.y },
      "#dc2626",
      2.2,
    );
  }

  // Pines visuales de los 3 hotspots con resaltado activo monocromático
  const hotspotCoords: readonly { readonly id: 1 | 2 | 3; readonly pt: Point2D }[] = [
    { id: 1, pt: iso(-72, 24, 12) },
    { id: 2, pt: iso(10, 14, 62) },
    { id: 3, pt: iso(24, 24, 42) },
  ];

  for (const h of hotspotCoords) {
    const isActive = h.id === sim.activeHotspot.id;
    const r = (isActive ? 13 : 10) * Math.max(0.85, unit);

    if (isActive) {
      const ringPulse = reducedMotion ? 1.35 : 1.2 + 0.35 * Math.sin(t * 4);
      ctx.save();
      ctx.strokeStyle = "rgba(11, 21, 38, 0.45)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(h.pt.x, h.pt.y, r * ringPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = isActive ? "#0b1526" : "#ffffff";
    ctx.strokeStyle = isActive ? "#0b1526" : "#64748b";
    ctx.lineWidth = isActive ? 2 : 1.3;
    ctx.beginPath();
    ctx.arc(h.pt.x, h.pt.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isActive ? "#ffffff" : "#0f172a";
    ctx.font = `700 ${isActive ? 12 : 10}px "Host Grotesk", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(h.id), h.pt.x, h.pt.y + 0.5);
    ctx.restore();
  }

  // Etiqueta de desplazamiento relativo garantizado 0,0 mm + estado estructural
  drawPillTag(
    ctx,
    viewW * 0.5,
    24,
    `${sim.statusLabel} · Desplazamiento ${ANCHOR_GUARANTEED_INTEGRITY.displacement}`,
    "#0b1526",
    "#ffffff",
    "#0b1526",
    11,
  );
}

// ── Despachador principal y utilidades de accesibilidad ─────────────────────

function renderTechScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  payload: ScenePayload,
  t: number,
  reducedMotion: boolean,
  panelWattsLabel: string,
): void {
  switch (payload.tab) {
    case "paneles":
      renderPanelsScene(ctx, viewW, viewH, payload.simulation, t);
      return;
    case "inversor":
      renderInverterScene(
        ctx,
        viewW,
        viewH,
        payload.simulation,
        t,
        panelWattsLabel,
      );
      return;
    case "bateria":
      renderBatteryScene(ctx, viewW, viewH, payload.simulation, t);
      return;
    case "anclaje":
      renderAnchorScene(ctx, viewW, viewH, payload.simulation, t, reducedMotion);
      return;
  }
}

function buildDefaultAriaLabel(
  payload: ScenePayload,
  panelWattsLabel: string,
): string {
  switch (payload.tab) {
    case "paneles":
      return `Escena 2.5D de ${payload.simulation.panelCount} paneles monocristalinos ${panelWattsLabel} en ${payload.simulation.season}, potencia disponible ${payload.simulation.availableWatts} W`;
    case "inversor":
      return `Diagrama 2.5D del inversor Huawei SUN2000 con 5 nodos en modo ${payload.simulation.moment}${payload.simulation.blackout ? " con respaldo UPS menor a 10 ms" : ""}, batería al ${payload.simulation.socPct} %`;
    case "bateria":
      return `Escena 2.5D de la batería modular blanca Huawei LUNA2000 con ${payload.simulation.modules} módulo(s) y ${payload.simulation.usableKwh} kWh útiles al 90 % DoD`;
    case "anclaje":
      return `Corte isométrico 2.5D del anclaje antisísmico Panelios 9.0+ en estado ${payload.simulation.statusLabel}, desplazamiento relativo 0,0 mm y punto activo ${payload.simulation.activeHotspot.title}`;
  }
}

function buildFallbackSummary(
  payload: ScenePayload,
  panelWattsLabel: string,
): {
  readonly title: string;
  readonly detail: string;
} {
  switch (payload.tab) {
    case "paneles":
      return {
        title: `Paneles Monocristalinos ${panelWattsLabel}`,
        detail: `${payload.simulation.panelCount} paneles · ${payload.simulation.availableWatts} W disponibles (${payload.simulation.season})`,
      };
    case "inversor":
      return {
        title: "Inversor Huawei SUN2000 Híbrido L1",
        detail: payload.simulation.blackout
          ? `Respaldo UPS < 10 ms · SoC ${payload.simulation.socPct} %`
          : `${payload.simulation.bannerTitle} · SoC ${payload.simulation.socPct} %`,
      };
    case "bateria":
      return {
        title: "Batería Huawei LUNA2000-5-E0",
        detail: `${payload.simulation.modules} módulo(s) · ${payload.simulation.usableKwh} kWh útiles (90 % DoD)`,
      };
    case "anclaje":
      return {
        title: "Anclaje Antisísmico Panelios 9.0+",
        detail: `${payload.simulation.statusLabel} · ${ANCHOR_GUARANTEED_INTEGRITY.displacement} · ${ANCHOR_GUARANTEED_INTEGRITY.waterproofing}`,
      };
  }
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function TecnologiasCanvas25D(props: TecnologiasCanvas25DProps) {
  const { tab, ariaLabel, className } = props;
  const panelWattsLabel = usePanelWattsLabel();
  const panelWattsLabelRef = useRef<string>(panelWattsLabel);
  panelWattsLabelRef.current = panelWattsLabel;
  const payload: ScenePayload =
    props.tab === "paneles"
      ? { tab: "paneles", simulation: props.simulation }
      : props.tab === "inversor"
        ? { tab: "inversor", simulation: props.simulation }
        : props.tab === "bateria"
          ? { tab: "bateria", simulation: props.simulation }
          : { tab: "anclaje", simulation: props.simulation };

  const frameRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({
    width: 640,
    height: 360,
  });
  const payloadRef = useRef<ScenePayload>(payload);
  payloadRef.current = payload;

  const reducedMotionRef = useRef<boolean>(false);
  const simTimeRef = useRef<number>(0);
  const inViewportRef = useRef<boolean>(true);
  const documentHiddenRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const renderFrame = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { width, height } = sizeRef.current;
    renderTechScene(
      ctx,
      width,
      height,
      payloadRef.current,
      simTimeRef.current,
      reducedMotionRef.current,
      panelWattsLabelRef.current,
    );
  }, []);

  const stopLoop = useCallback(() => {
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    lastFrameRef.current = null;
    setIsRunning(false);
  }, []);

  const scheduleLoop = useCallback(() => {
    const shouldRun =
      inViewportRef.current &&
      !documentHiddenRef.current &&
      !reducedMotionRef.current;

    if (!shouldRun || !ctxRef.current) {
      stopLoop();
      return;
    }

    if (animFrameRef.current !== null) {
      return;
    }

    setIsRunning(true);
    lastFrameRef.current =
      typeof performance !== "undefined" ? performance.now() : null;

    const tick = (timestamp: number) => {
      animFrameRef.current = null;

      if (lastFrameRef.current !== null) {
        const dtSec = (timestamp - lastFrameRef.current) / 1000;
        simTimeRef.current = advanceSimulationClock(simTimeRef.current, dtSec, 0.05);
      }
      lastFrameRef.current = timestamp;

      renderFrame();

      const keepRunning =
        inViewportRef.current &&
        !documentHiddenRef.current &&
        !reducedMotionRef.current;

      if (keepRunning && ctxRef.current) {
        animFrameRef.current = window.requestAnimationFrame(tick);
      } else {
        setIsRunning(false);
      }
    };

    animFrameRef.current = window.requestAnimationFrame(tick);
  }, [renderFrame, stopLoop]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;

    const initialReduced = getInitialReducedMotion();
    reducedMotionRef.current = initialReduced;
    setReducedMotion(initialReduced);

    simTimeRef.current = initialReduced ? REDUCED_MOTION_STATIC_TIME : 0;
    documentHiddenRef.current =
      typeof document !== "undefined" ? Boolean(document.hidden) : false;

    const ctx = canvas.getContext("2d");
    ctxRef.current = ctx;

    const resize = () => {
      if (!ctxRef.current) return;
      const rect = frame.getBoundingClientRect();
      const viewW = Math.max(300, Math.round(rect.width || 640));
      const viewH = Math.max(200, Math.round(rect.height || 360));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      if (typeof ctxRef.current.setTransform === "function") {
        ctxRef.current.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctxRef.current.scale(dpr, dpr);
      }
      sizeRef.current = { width: viewW, height: viewH };
      renderFrame();
    };

    if (!ctx) {
      setIsFallback(true);
      setIsRunning(false);
    } else {
      setIsFallback(false);
      resize();
      scheduleLoop();
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        resize();
      });
      resizeObserver.observe(frame);
    }
    window.addEventListener("resize", resize);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          inViewportRef.current = entry.isIntersecting;
          scheduleLoop();
        },
        { threshold: 0.05 },
      );
      intersectionObserver.observe(frame);
    }

    const handleVisibilityChange = () => {
      documentHiddenRef.current = Boolean(document.hidden);
      scheduleLoop();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      const nextReduced = event.matches;
      reducedMotionRef.current = nextReduced;
      setReducedMotion(nextReduced);

      if (nextReduced) {
        stopLoop();
        simTimeRef.current = REDUCED_MOTION_STATIC_TIME;
        renderFrame();
      } else {
        renderFrame();
        scheduleLoop();
      }
    };

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleReducedMotionChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleReducedMotionChange);
      }
    }

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resize);
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleReducedMotionChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleReducedMotionChange);
        }
      }
    };
  }, [renderFrame, scheduleLoop, stopLoop]);

  // Redibuja inmediatamente cuando cambia pestaña o parámetros (incluido reduced-motion)
  useEffect(() => {
    renderFrame();
  }, [props.tab, props.simulation, panelWattsLabel, renderFrame]);

  const computedAriaLabel =
    ariaLabel ?? buildDefaultAriaLabel(payload, panelWattsLabel);
  const fallbackInfo = isFallback
    ? buildFallbackSummary(payload, panelWattsLabel)
    : null;
  const figureClassName = className
    ? `sw-tech-canvas-stage ${className}`
    : "sw-tech-canvas-stage";

  return (
    <figure
      ref={frameRef}
      className={figureClassName}
      role="img"
      aria-label={computedAriaLabel}
      data-tech-scene={tab as TechTabKey}
      data-canvas-fallback={isFallback ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      data-running={isRunning ? "true" : "false"}
    >
      <canvas
        ref={canvasRef}
        className="sw-tech-canvas"
        aria-hidden="true"
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {fallbackInfo ? (
        <div
          className="sw-tech-canvas-fallback"
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            padding: "16px",
            background: "#edf1f4",
            color: "#0f172a",
            textAlign: "center",
          }}
        >
          <span
            style={{
              padding: "4px 10px",
              borderRadius: "999px",
              background: "#0b1526",
              color: "#ffffff",
              fontSize: "0.75rem",
              fontWeight: 600,
            }}
          >
            Escena 2.5D
          </span>
          <strong style={{ fontSize: "0.95rem", color: "#0f172a" }}>
            {fallbackInfo.title}
          </strong>
          <span style={{ fontSize: "0.85rem", color: "#475569" }}>
            {fallbackInfo.detail}
          </span>
        </div>
      ) : null}
    </figure>
  );
}
