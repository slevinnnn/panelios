"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  SOL_ISO_X,
  SOL_ISO_Y,
  SOLUTION_PHOTONS,
  SOLUTION_STARS,
  SOLUTION_TREES,
  advanceSolutionTime,
  computeSolutionCanvasRunning,
  getSolutionMetrics,
  hash,
  lerp,
  mixRGB,
  type IsometricTreeSpec,
  type SolutionCanvasMetrics,
  type SolutionKey,
} from "@/lib/solutions-canvas-logic";
import "./solution-canvas-stage.css";

interface Point2D {
  x: number;
  y: number;
}

interface BoxColors {
  top: string;
  left: string;
  right: string;
}

export interface SolutionCanvasStageProps {
  readonly solution: SolutionKey;
  readonly ariaLabel: string;
}

function renderSolutionScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  solution: SolutionKey,
  t: number,
  reducedMotion: boolean,
): void {
  const m: SolutionCanvasMetrics = getSolutionMetrics(solution, t, { reducedMotion });
  const unit = Math.min(viewW / 640, viewH / 400);
  const originX = viewW * (m.hasGrid ? 0.44 : 0.50);
  const originY = viewH * 0.58;

  function iso(x: number, y: number, z: number): Point2D {
    return {
      x: originX + (x - y) * SOL_ISO_X * unit,
      y: originY + (x + y) * SOL_ISO_Y * unit - z * unit,
    };
  }

  function drawPoly(
    pts: readonly Point2D[],
    fill: string | CanvasGradient | null,
    stroke?: string | null,
    lineWidth = 1,
  ): void {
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
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawBox(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    colors: BoxColors,
    stroke: string | null = null,
    lineWidth = 0.85,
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

  // Sun screen position along gentle celestial arc (upper left sky)
  const sunScreenX = lerp(viewW * 0.11, viewW * 0.24, m.sunArcProgress);
  const sunScreenY = lerp(viewH * 0.30, viewH * 0.13, Math.sin(m.sunArcProgress * Math.PI));

  // Moon screen position along gentle celestial arc (upper left-center sky)
  const moonScreenX = lerp(viewW * 0.14, viewW * 0.30, m.moonArcProgress);
  const moonScreenY = lerp(viewH * 0.29, viewH * 0.13, Math.sin(m.moonArcProgress * Math.PI));

  function drawSkyAndGrid(): void {
    const skyTop = mixRGB([212, 226, 240], [10, 16, 28], m.nf);
    const skyBot = mixRGB([237, 242, 248], [6, 9, 15], m.nf);
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, skyTop);
    grad.addColorStop(1, skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Dusk / dawn atmospheric sunset wash
    if (m.duskGlow > 0.02) {
      const dg = ctx.createRadialGradient(
        viewW * 0.20,
        viewH * 0.18,
        18,
        viewW * 0.34,
        viewH * 0.36,
        Math.max(viewW, viewH) * 0.72,
      );
      dg.addColorStop(0, `rgba(251, 146, 60, ${0.30 * m.duskGlow})`);
      dg.addColorStop(0.52, `rgba(244, 114, 182, ${0.10 * m.duskGlow})`);
      dg.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Twinkling night stars
    if (m.nf > 0.30) {
      const vis = Math.min(1, (m.nf - 0.30) / 0.55);
      ctx.save();
      SOLUTION_STARS.forEach((st) => {
        const sx = st.nx * viewW;
        const sy = st.ny * viewH;
        const tw = 0.45 + 0.55 * Math.sin(m.t * st.twinkleSpeed + st.phase);
        const alpha = vis * tw * 0.88;
        ctx.fillStyle = `rgba(226, 238, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.sparkle && tw > 0.72) {
          ctx.strokeStyle = `rgba(226, 238, 255, ${alpha * 0.55})`;
          ctx.lineWidth = 0.7;
          const arm = st.r * 3.1;
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy);
          ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm);
          ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Refined atmospheric Sun disc + warm corona halo
    if (m.sunVisibility > 0.01) {
      const sunPulse = 1 + 0.04 * Math.sin(m.t * 2.4);
      const outerR = Math.max(viewW, viewH) * 0.44 * sunPulse;
      const sg = ctx.createRadialGradient(
        sunScreenX,
        sunScreenY,
        8 * unit,
        sunScreenX,
        sunScreenY,
        outerR,
      );
      sg.addColorStop(0, `rgba(254, 243, 199, ${0.72 * m.sunVisibility})`);
      sg.addColorStop(0.24, `rgba(253, 224, 71, ${0.28 * m.sunVisibility})`);
      sg.addColorStop(0.62, `rgba(251, 191, 36, ${0.07 * m.sunVisibility})`);
      sg.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, viewW, viewH);

      // Soft sun disc
      const discR = 24 * unit;
      const dg = ctx.createRadialGradient(
        sunScreenX - 3 * unit,
        sunScreenY - 3 * unit,
        2 * unit,
        sunScreenX,
        sunScreenY,
        discR,
      );
      dg.addColorStop(0, `rgba(255, 253, 240, ${0.98 * m.sunVisibility})`);
      dg.addColorStop(0.65, `rgba(253, 224, 71, ${0.92 * m.sunVisibility})`);
      dg.addColorStop(1, `rgba(245, 158, 11, ${0.25 * m.sunVisibility})`);
      ctx.save();
      ctx.shadowColor = `rgba(251, 191, 36, ${0.75 * m.sunVisibility})`;
      ctx.shadowBlur = 24 * unit;
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(sunScreenX, sunScreenY, discR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Refined atmospheric Crescent Moon + cool silver halo
    if (m.moonVisibility > 0.01) {
      const moonHaloR = 88 * unit;
      const mg = ctx.createRadialGradient(
        moonScreenX,
        moonScreenY,
        6 * unit,
        moonScreenX,
        moonScreenY,
        moonHaloR,
      );
      mg.addColorStop(0, `rgba(226, 238, 255, ${0.34 * m.moonVisibility})`);
      mg.addColorStop(0.5, `rgba(148, 197, 255, ${0.11 * m.moonVisibility})`);
      mg.addColorStop(1, "rgba(148, 197, 255, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moonScreenX, moonScreenY, moonHaloR, 0, Math.PI * 2);
      ctx.fill();

      // Stylized waxing/waning crescent via exact circle-circle intersection (zero chord kinks)
      const r = 18 * unit;
      const rCut = r * 0.86;
      const cutDist = r * 0.50;
      const a = (r * r - rCut * rCut + cutDist * cutDist) / (2 * cutDist);
      const h = Math.sqrt(Math.max(0, r * r - a * a));
      const outerAlpha = Math.atan2(h, a);
      const innerBeta = Math.atan2(h, a - cutDist);

      ctx.save();
      ctx.translate(moonScreenX, moonScreenY);
      ctx.rotate(-0.42);
      ctx.globalAlpha = m.moonVisibility;
      ctx.shadowColor = "rgba(226, 238, 255, 0.78)";
      ctx.shadowBlur = 14 * unit;
      const moonFill = ctx.createLinearGradient(-r, -r * 0.6, r * 0.6, r * 0.8);
      moonFill.addColorStop(0, "#ffffff");
      moonFill.addColorStop(0.55, "#f1f5f9");
      moonFill.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = moonFill;
      ctx.beginPath();
      ctx.arc(0, 0, r, outerAlpha, Math.PI * 2 - outerAlpha, false);
      ctx.arc(cutDist, 0, rCut, -innerBeta, innerBeta, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle architectural ground drafting grid
    ctx.save();
    ctx.strokeStyle =
      m.nf < 0.5
        ? `rgba(15, 23, 42, ${lerp(0.042, 0.015, m.nf * 2)})`
        : `rgba(148, 163, 184, ${lerp(0.015, 0.04, (m.nf - 0.5) * 2)})`;
    ctx.lineWidth = 1;
    const step = 48;
    for (let i = -8; i <= 8; i++) {
      const a1 = iso(i * step, -380, 0);
      const a2 = iso(i * step, 380, 0);
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.stroke();
      const b1 = iso(-380, i * step, 0);
      const b2 = iso(380, i * step, 0);
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Property plinth, garden, terrace, pool & optional street for grid pole
  const baseX0 = -195;
  const baseX1 = m.hasGrid ? 235 : 175;
  const baseY0 = -155;
  const baseY1 = 148;

  function drawPropertyBase(): void {
    // Soft drop shadow
    ctx.save();
    ctx.filter = "blur(18px)";
    drawPoly(
      [
        iso(baseX0 - 6, baseY0 - 6, -16),
        iso(baseX1 + 6, baseY0 - 6, -16),
        iso(baseX1 + 6, baseY1 + 6, -16),
        iso(baseX0 - 6, baseY1 + 6, -16),
      ],
      `rgba(10, 18, 30, ${lerp(0.20, 0.70, m.nf)})`,
    );
    ctx.restore();

    // Main architectural plinth slab
    drawBox(
      baseX0,
      baseY0,
      -14,
      baseX1 - baseX0,
      baseY1 - baseY0,
      14,
      {
        top: mixRGB([214, 223, 232], [14, 21, 33], m.nf),
        left: mixRGB([186, 198, 212], [10, 15, 25], m.nf),
        right: mixRGB([164, 178, 194], [7, 11, 19], m.nf),
      },
      m.nf < 0.5 ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.14)",
    );

    // Garden lawn
    const lotRightX = m.hasGrid ? 132 : baseX1 - 12;
    drawPoly(
      [
        iso(baseX0 + 12, baseY0 + 12, 0.5),
        iso(lotRightX, baseY0 + 12, 0.5),
        iso(lotRightX, baseY1 - 12, 0.5),
        iso(baseX0 + 12, baseY1 - 12, 0.5),
      ],
      mixRGB([188, 208, 200], [15, 28, 38], m.nf),
    );

    // Street + sidewalk strip on right when Grid is present (On-Grid & Híbrido)
    if (m.hasGrid) {
      drawPoly(
        [
          iso(146, baseY0 + 4, 0.7),
          iso(baseX1 - 6, baseY0 + 4, 0.7),
          iso(baseX1 - 6, baseY1 - 4, 0.7),
          iso(146, baseY1 - 4, 0.7),
        ],
        mixRGB([168, 179, 192], [11, 16, 26], m.nf),
      );
      ctx.save();
      ctx.strokeStyle = m.nf < 0.5 ? "rgba(255, 255, 255, 0.45)" : "rgba(148, 163, 184, 0.18)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 9]);
      const rA = iso(190, baseY0 + 16, 1.0);
      const rB = iso(190, baseY1 - 16, 1.0);
      ctx.beginPath();
      ctx.moveTo(rA.x, rA.y);
      ctx.lineTo(rB.x, rB.y);
      ctx.stroke();
      ctx.restore();
    }

    // Concrete house terrace deck
    drawBox(
      -126,
      -96,
      0.5,
      212,
      188,
      4.5,
      {
        top: mixRGB([224, 231, 238], [24, 34, 49], m.nf),
        left: mixRGB([195, 206, 218], [18, 26, 38], m.nf),
        right: mixRGB([176, 188, 202], [14, 21, 32], m.nf),
      },
      m.nf < 0.5 ? "rgba(15, 23, 42, 0.06)" : "rgba(148, 163, 184, 0.10)",
    );

    // Pool along front terrace (identical visual signature to SeismicCanvasStage)
    drawPoly(
      [iso(-42, 58, 5.4), iso(44, 58, 5.4), iso(44, 82, 5.4), iso(-42, 82, 5.4)],
      mixRGB([125, 198, 232], [12, 42, 66], m.nf),
      "rgba(56, 189, 248, 0.40)",
      1.0,
    );
  }

  function drawEnergyPath(
    points3D: readonly (readonly [number, number, number])[],
    rgbaFull: string,
    glowHex: string,
    speed: number,
    intensity: number,
    count: number,
    lineWidth = 2.6,
  ): void {
    if (intensity <= 0.02) return;
    const pts = points3D.map((p) => iso(p[0], p[1], p[2]));
    ctx.save();
    ctx.strokeStyle = rgbaFull.replace("1)", `${0.34 * intensity})`);
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    const segs: { a: Point2D; b: Point2D; len: number }[] = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segs.push({ a: pts[i], b: pts[i + 1], len });
      total += len;
    }

    function sample(d: number): Point2D {
      let rem = d;
      for (const s of segs) {
        if (rem <= s.len) {
          const k = s.len > 0 ? rem / s.len : 0;
          return { x: lerp(s.a.x, s.b.x, k), y: lerp(s.a.y, s.b.y, k) };
        }
        rem -= s.len;
      }
      return pts[pts.length - 1];
    }

    ctx.shadowColor = glowHex;
    ctx.shadowBlur = 12 * unit;
    for (let k = 0; k < count; k++) {
      const ph = ((m.t * speed + k / count) % 1 + 1) % 1;
      const head = sample(ph * total);
      const tail = sample(Math.max(0, ph * total - 22 * unit));
      ctx.strokeStyle = rgbaFull.replace("1)", `${0.96 * intensity})`);
      ctx.lineWidth = lineWidth + 0.6;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(head.x, head.y, 2.3 * Math.max(0.85, unit * 0.9), 0, Math.PI * 2);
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
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (dashed) ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // Hero House dimensions (close-up scale)
  const hx = -98;
  const hy = -68;
  const hdx = 148;
  const hdy = 108;
  const hz = 5;
  const hdz = 46;

  // Upper floor dimensions
  const ux = hx + 12;
  const uy = hy + 10;
  const udx = hdx - 24;
  const udy = hdy - 20;
  const uz = hz + hdz + 6;
  const udz = 40;
  const roofZ = uz + udz;

  // Wall Inverter position (far back-right end of facade x = hx + hdx = 50)
  const invX = hx + hdx;
  const invY = -62;
  const invZ = 18;
  const invDx = 9;
  const invDy = 26;
  const invDz = 30;

  // Smart Wall Battery position (front-right end of facade x = 50, wide 48u conduit span)
  const batX = hx + hdx;
  const batY = 12;
  const batZ = 14;
  const batDx = 10;
  const batDy = 24;
  const batDz = 36;

  // Electric Grid Pole position (right side of road when hasGrid)
  const poleX = 178;
  const poleY = 0;

  function drawHeroHouse(): void {
    const winGlow = m.houseLit;

    // Warm radiant home aura at night (amplified during Híbrido blackout oasis!)
    if (winGlow > 0.05) {
      const c = iso(hx + hdx * 0.5, hy + hdy * 0.55, 20);
      const rad = (m.backupActive ? 210 : 155) * unit;
      const g = ctx.createRadialGradient(c.x, c.y, 18, c.x, c.y, rad);
      const alpha = (m.backupActive ? 0.38 : 0.25) * winGlow;
      g.addColorStop(0, `rgba(255, 208, 108, ${alpha})`);
      g.addColorStop(0.55, `rgba(255, 178, 70, ${alpha * 0.34})`);
      g.addColorStop(1, "rgba(255, 178, 70, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const stroke = m.nf < 0.5 ? "rgba(15, 23, 42, 0.12)" : "rgba(148, 163, 184, 0.22)";

    // Ground floor body
    drawBox(
      hx,
      hy,
      hz,
      hdx,
      hdy,
      hdz,
      {
        top: mixRGB([244, 248, 252], [38, 50, 70], m.nf),
        left: mixRGB([224, 232, 241], [30, 41, 59], m.nf),
        right: mixRGB([200, 211, 224], [22, 31, 46], m.nf),
      },
      stroke,
    );

    // Front-left wide architectural glass windows (facing terrace & pool)
    const wy = hy + hdy + 0.5;
    const wMain = [
      iso(hx + 20, wy, hz + 8),
      iso(hx + hdx - 18, wy, hz + 8),
      iso(hx + hdx - 18, wy, hz + hdz - 8),
      iso(hx + 20, wy, hz + hdz - 8),
    ];

    ctx.save();
    if (winGlow > 0.08) {
      const lg = ctx.createLinearGradient(wMain[3].x, wMain[3].y, wMain[1].x, wMain[1].y);
      lg.addColorStop(0, `rgba(255, 232, 162, ${0.96 * winGlow})`);
      lg.addColorStop(1, `rgba(245, 158, 11, ${0.94 * winGlow})`);
      ctx.shadowColor = "rgba(251, 191, 36, 0.78)";
      ctx.shadowBlur = (m.backupActive ? 22 : 14) * unit;
      drawPoly(wMain, lg, "rgba(254, 243, 199, 0.48)", 1.0);
    } else {
      drawPoly(wMain, "rgba(110, 158, 198, 0.62)", "rgba(255, 255, 255, 0.45)", 0.9);
    }
    ctx.restore();

    // Subtle window mullions
    [0.33, 0.66].forEach((f) => {
      const mx = lerp(hx + 20, hx + hdx - 18, f);
      const a = iso(mx, wy + 0.2, hz + 8);
      const b = iso(mx, wy + 0.2, hz + hdz - 8);
      ctx.strokeStyle = m.nf < 0.5 ? "rgba(15, 23, 42, 0.22)" : "rgba(30, 41, 59, 0.45)";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // Mid-floor cantilevered architectural overhang slab
    drawBox(
      hx - 7,
      hy - 7,
      hz + hdz,
      hdx + 14,
      hdy + 14,
      6,
      {
        top: mixRGB([250, 252, 255], [48, 62, 86], m.nf),
        left: mixRGB([226, 234, 244], [36, 48, 68], m.nf),
        right: mixRGB([204, 214, 228], [28, 38, 55], m.nf),
      },
      stroke,
    );

    // Upper floor body
    drawBox(
      ux,
      uy,
      uz,
      udx,
      udy,
      udz,
      {
        top: mixRGB([246, 249, 253], [43, 56, 78], m.nf),
        left: mixRGB([224, 232, 242], [33, 45, 65], m.nf),
        right: mixRGB([200, 211, 224], [25, 35, 52], m.nf),
      },
      stroke,
    );

    // Upper floor windows (front-left & front-right)
    const uwy = uy + udy + 0.5;
    const uwL = [
      iso(ux + 16, uwy, uz + 7),
      iso(ux + udx - 16, uwy, uz + 7),
      iso(ux + udx - 16, uwy, uz + udz - 7),
      iso(ux + 16, uwy, uz + udz - 7),
    ];
    const uwR = [
      iso(ux + udx + 0.5, uy + 14, uz + 7),
      iso(ux + udx + 0.5, uy + udy - 14, uz + 7),
      iso(ux + udx + 0.5, uy + udy - 14, uz + udz - 7),
      iso(ux + udx + 0.5, uy + 14, uz + udz - 7),
    ];

    ctx.save();
    if (winGlow > 0.08) {
      ctx.shadowColor = "rgba(251, 191, 36, 0.70)";
      ctx.shadowBlur = (m.backupActive ? 18 : 11) * unit;
      drawPoly(uwL, `rgba(254, 215, 114, ${0.95 * winGlow})`, "rgba(254, 243, 199, 0.40)", 0.9);
      drawPoly(uwR, `rgba(251, 191, 36, ${0.88 * winGlow})`, "rgba(254, 243, 199, 0.32)", 0.9);
    } else {
      drawPoly(uwL, "rgba(110, 158, 198, 0.62)", "rgba(255, 255, 255, 0.42)", 0.85);
      drawPoly(uwR, "rgba(88, 134, 174, 0.62)", "rgba(255, 255, 255, 0.34)", 0.85);
    }
    ctx.restore();

    // Two tilted rooftop photovoltaic arrays
    const panelRows = [
      { y0: uy + 6, y1: uy + 40 },
      { y0: uy + 46, y1: uy + 80 },
    ];
    panelRows.forEach((row, rIdx) => {
      const zBack = roofZ + 8.5;
      const zFront = roofZ + 2.0;
      const p0 = iso(ux + 8, row.y0, zBack);
      const p1 = iso(ux + udx - 8, row.y0, zBack);
      const p2 = iso(ux + udx - 8, row.y1, zFront);
      const p3 = iso(ux + 8, row.y1, zFront);

      const pg = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      pg.addColorStop(0, m.photonStrength > 0.15 ? "#0f3968" : "#0d2645");
      pg.addColorStop(0.5, m.photonStrength > 0.15 ? "#1d5b96" : "#153b66");
      pg.addColorStop(1, m.photonStrength > 0.15 ? "#0c2c52" : "#0b1e36");

      const borderCol = m.backupActive
        ? "rgba(52, 211, 153, 0.68)"
        : m.photonStrength > 0.2
          ? "rgba(251, 191, 36, 0.78)"
          : "rgba(125, 211, 252, 0.45)";
      drawPoly([p0, p1, p2, p3], pg, borderCol, 1.3);

      // Photovoltaic cell grid
      ctx.strokeStyle =
        m.photonStrength > 0.2
          ? "rgba(254, 240, 138, 0.36)"
          : "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 0.85;
      for (let i = 1; i < 5; i++) {
        const cx = lerp(ux + 8, ux + udx - 8, i / 5);
        const a = iso(cx, row.y0, zBack);
        const b = iso(cx, row.y1, zFront);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      const my = (row.y0 + row.y1) * 0.5;
      const mz = (zBack + zFront) * 0.5;
      const ma = iso(ux + 8, my, mz);
      const mb = iso(ux + udx - 8, my, mz);
      ctx.beginPath();
      ctx.moveTo(ma.x, ma.y);
      ctx.lineTo(mb.x, mb.y);
      ctx.stroke();

      // Glint sweep under sunlight
      if (m.photonStrength > 0.05) {
        const gp = ((m.t * 0.45 + rIdx * 0.35) % 1.3) - 0.15;
        if (gp > 0 && gp < 1) {
          const gx1 = lerp(ux + 8, ux + udx - 8, Math.max(0, gp - 0.14));
          const gx2 = lerp(ux + 8, ux + udx - 8, Math.min(1, gp + 0.14));
          drawPoly(
            [
              iso(gx1, row.y0, zBack),
              iso(gx2, row.y0, zBack),
              iso(gx2, row.y1, zFront),
              iso(gx1, row.y1, zFront),
            ],
            `rgba(254, 240, 138, ${0.30 * m.photonStrength})`,
          );
        }
      }
    });

    // =========================================================================
    // 3D WALL INVERTER (always present on front-right architectural facade)
    // =========================================================================
    const invFaceCenter = iso(invX + invDx, invY + invDy * 0.5, invZ + invDz * 0.5);
    const invColorHex =
      m.housePowerSource === "grid"
        ? "#38bdf8"
        : m.flowPanelsToInverter > 0.25 && m.flowInverterToBattery <= 0.15 && m.flowInverterToGrid <= 0.15
          ? "#fbbf24"
          : "#34d399";

    // Subtle status aura around inverter
    if (m.flowInverterToHouse > 0.08) {
      const iaR = 34 * unit;
      const ig = ctx.createRadialGradient(invFaceCenter.x, invFaceCenter.y, 2, invFaceCenter.x, invFaceCenter.y, iaR);
      ig.addColorStop(
        0,
        m.housePowerSource === "grid"
          ? `rgba(56, 189, 248, ${0.32 * m.flowInverterToHouse})`
          : `rgba(52, 211, 153, ${0.32 * m.flowInverterToHouse})`,
      );
      ig.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(invFaceCenter.x, invFaceCenter.y, iaR, 0, Math.PI * 2);
      ctx.fill();
    }

    drawBox(
      invX,
      invY,
      invZ,
      invDx,
      invDy,
      invDz,
      {
        top: "#334155",
        left: "#1e293b",
        right: "#0f172a",
      },
      "rgba(148, 163, 184, 0.35)",
      0.95,
    );

    // Inverter status LED + subtle power indicator strip on right face (+x)
    const ledPt = iso(invX + invDx + 0.5, invY + invDy * 0.5, invZ + invDz * 0.68);
    ctx.save();
    ctx.fillStyle = invColorHex;
    ctx.shadowColor = invColorHex;
    ctx.shadowBlur = 10 * unit;
    ctx.beginPath();
    ctx.arc(ledPt.x, ledPt.y, 3.0 * Math.max(0.85, unit * 0.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle horizontal louver bars on inverter face
    [0.28, 0.40].forEach((fz) => {
      const a = iso(invX + invDx + 0.4, invY + 5, invZ + invDz * fz);
      const b = iso(invX + invDx + 0.4, invY + invDy - 5, invZ + invDz * fz);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // =========================================================================
    // 3D SMART WALL BATTERY (Off-Grid & Híbrido)
    // =========================================================================
    if (m.hasBattery) {
      const bCenter = iso(batX + batDx, batY + batDy * 0.5, batZ + batDz * 0.5);
      const batActiveGlow = Math.max(
        m.backupActive ? 1 : 0,
        m.flowInverterToBattery,
        m.flowBatteryToInverter,
        m.batteryFullPulse,
      );

      if (batActiveGlow > 0.05) {
        const auraR = (m.backupActive ? 54 : 38) * unit;
        const ag = ctx.createRadialGradient(bCenter.x, bCenter.y, 3, bCenter.x, bCenter.y, auraR);
        ag.addColorStop(0, `rgba(52, 211, 153, ${0.46 * batActiveGlow})`);
        ag.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(bCenter.x, bCenter.y, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      drawBox(
        batX,
        batY,
        batZ,
        batDx,
        batDy,
        batDz,
        {
          top: "#f8fafc",
          left: "#e2e8f0",
          right: "#cbd5e1",
        },
        m.batteryFullPulse > 0.1 || m.backupActive
          ? "rgba(52, 211, 153, 0.72)"
          : "rgba(15, 23, 42, 0.24)",
        1.0,
      );

      // 3 distinct vertical LED bars on battery front-right face (+x)
      const segCount = 3;
      const segMargin = 5;
      const segGap = 2.6;
      const availH = batDz - segMargin * 2;
      const segH = (availH - segGap * (segCount - 1)) / segCount;

      for (let s = 0; s < segCount; s++) {
        const segZ0 = batZ + segMargin + s * (segH + segGap);
        const segZ1 = segZ0 + segH;
        const barPts = [
          iso(batX + batDx + 0.5, batY + 6, segZ0),
          iso(batX + batDx + 0.5, batY + batDy - 6, segZ0),
          iso(batX + batDx + 0.5, batY + batDy - 6, segZ1),
          iso(batX + batDx + 0.5, batY + 6, segZ1),
        ];
        const isLit = s < m.batteryBars;
        if (isLit) {
          ctx.save();
          const barCol =
            m.flowInverterToBattery > 0.2 && !m.backupActive && m.batteryBars < 3
              ? "#10b981"
              : "#34d399";
          ctx.shadowColor = barCol;
          ctx.shadowBlur = (m.batteryFullPulse > 0.1 || m.backupActive ? 14 : 8) * unit;
          drawPoly(barPts, barCol);
          ctx.restore();
        } else {
          drawPoly(barPts, "rgba(15, 23, 42, 0.24)");
        }
      }

      // Full-charge 100% emerald halo ring
      if (m.batteryFullPulse > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.80 * m.batteryFullPulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(bCenter.x, bCenter.y, (16 + (1 - m.batteryFullPulse) * 28) * unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Blackout backup activation shockwave ring (Híbrido)
      if (m.backupRingProgress > 0 && m.backupRingProgress < 1) {
        const p = m.backupRingProgress;
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - p) * 0.85})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(bCenter.x, bCenter.y, (12 + p * 92) * unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // =========================================================================
    // 3D ENERGY CONDUITS AROUND THE HOUSE (Panels -> Inverter <-> Battery)
    // =========================================================================
    const pathPanelsToInv: readonly (readonly [number, number, number])[] = [
      [ux + udx - 10, uy + 14, roofZ + 2],
      [invX + 3, uy + 14, roofZ],
      [invX + 3, invY + invDy * 0.5, invZ + invDz + 2],
    ];
    drawStaticConduit(
      pathPanelsToInv,
      m.nf < 0.5 ? "rgba(15, 23, 42, 0.16)" : "rgba(148, 163, 184, 0.22)",
    );
    if (m.flowPanelsToInverter > 0.02) {
      drawEnergyPath(
        pathPanelsToInv,
        "rgba(52, 211, 153, 1)",
        "#34d399",
        0.58,
        m.flowPanelsToInverter,
        3,
      );
    }

    // Inverter <-> Battery conduit along full right facade span (y = -36 -> +12)
    if (m.hasBattery) {
      const pathInvToBat: readonly (readonly [number, number, number])[] = [
        [invX + invDx * 0.5, invY + invDy, invZ + 14],
        [invX + invDx * 0.5 + 2.5, invY + invDy + 8, invZ + 14],
        [batX + batDx * 0.5 + 2.5, batY - 8, invZ + 14],
        [batX + batDx * 0.5, batY, invZ + 14],
      ];
      drawStaticConduit(
        pathInvToBat,
        m.nf < 0.5 ? "rgba(15, 23, 42, 0.18)" : "rgba(148, 163, 184, 0.25)",
      );
      if (m.flowInverterToBattery > 0.02) {
        drawEnergyPath(
          pathInvToBat,
          "rgba(52, 211, 153, 1)",
          "#34d399",
          0.66,
          m.flowInverterToBattery,
          3,
          2.8,
        );
      }
      if (m.flowBatteryToInverter > 0.02) {
        drawEnergyPath(
          [...pathInvToBat].reverse(),
          "rgba(52, 211, 153, 1)",
          "#34d399",
          0.66,
          m.flowBatteryToInverter,
          3,
          2.8,
        );
      }
    }
  }

  function drawGridPoleAndConnection(): void {
    if (!m.hasGrid) return;

    const poleBase = iso(poleX, poleY, 1);
    const poleTop = iso(poleX, poleY, 126);
    const armL = iso(poleX - 18, poleY - 12, 114);
    const armR = iso(poleX + 18, poleY + 12, 114);
    const lampArm = iso(poleX - 24, poleY + 8, 122);

    // Streetlamp pool of light on road at night (dims/dies on Híbrido blackout)
    const lampGlow = m.nf * m.gridPower;
    if (lampGlow > 0.04) {
      const spot = iso(poleX - 24, poleY + 8, 1);
      const lg = ctx.createRadialGradient(spot.x, spot.y, 4, spot.x, spot.y, 68 * unit);
      lg.addColorStop(0, `rgba(254, 226, 153, ${0.34 * lampGlow})`);
      lg.addColorStop(1, "rgba(254, 226, 153, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 68 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Overhead distribution wire continuing along street
    const wireBack = iso(poleX, poleY - 135, 114);
    const wireFront = iso(poleX, poleY + 130, 114);
    ctx.save();
    ctx.strokeStyle =
      m.blackout > 0.3
        ? "rgba(239, 68, 68, 0.35)"
        : m.nf < 0.5
          ? "rgba(71, 85, 105, 0.38)"
          : "rgba(148, 163, 184, 0.32)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(wireBack.x, wireBack.y);
    ctx.lineTo(armL.x, armL.y);
    ctx.lineTo(wireFront.x, wireFront.y);
    ctx.stroke();
    ctx.restore();

    // Service connection line between Wall Inverter and Grid Pole Transformer
    const pathInvToGrid: readonly (readonly [number, number, number])[] = [
      [invX + invDx, invY + invDy * 0.5, invZ + 22],
      [invX + 54, invY + 26, 62],
      [poleX - 28, poleY - 12, 84],
      [poleX - 5, poleY - 2, 86],
    ];

    // Base service line (turns dashed crimson during Híbrido blackout!)
    if (m.blackout > 0.25) {
      drawStaticConduit(pathInvToGrid, `rgba(239, 68, 68, ${0.52 * m.blackout})`, true);
    } else {
      drawStaticConduit(
        pathInvToGrid,
        m.nf < 0.5 ? "rgba(71, 85, 105, 0.34)" : "rgba(148, 163, 184, 0.28)",
      );
    }

    // Daytime surplus flow Inverter -> Grid (emerald green)
    if (m.flowInverterToGrid > 0.02) {
      drawEnergyPath(
        pathInvToGrid,
        "rgba(52, 211, 153, 1)",
        "#34d399",
        0.54,
        m.flowInverterToGrid,
        4,
        2.8,
      );
    }

    // Nighttime grid supply flow Pole -> Inverter (sky blue / cyan)
    if (m.flowGridToInverter > 0.02) {
      drawEnergyPath(
        [...pathInvToGrid].reverse(),
        "rgba(56, 189, 248, 1)",
        "#38bdf8",
        0.56,
        m.flowGridToInverter,
        4,
        2.8,
      );
    }

    // Pole vertical shaft
    ctx.save();
    ctx.strokeStyle =
      m.blackout > 0.4
        ? "#7f1d1d"
        : m.nf < 0.5
          ? "#475569"
          : "#334155";
    ctx.lineWidth = 4.2 * Math.max(0.85, unit * 0.9);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(poleBase.x, poleBase.y);
    ctx.lineTo(poleTop.x, poleTop.y);
    ctx.stroke();

    // Crossarm & streetlamp bracket
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(armL.x, armL.y);
    ctx.lineTo(armR.x, armR.y);
    ctx.moveTo(poleTop.x, poleTop.y);
    ctx.lineTo(lampArm.x, lampArm.y);
    ctx.stroke();
    ctx.restore();

    // Streetlamp bulb
    ctx.fillStyle =
      lampGlow > 0.08
        ? `rgba(255, 245, 214, ${0.96 * lampGlow})`
        : m.nf < 0.5
          ? "#94a3b8"
          : "#1e293b";
    ctx.beginPath();
    ctx.arc(lampArm.x, lampArm.y + 1.5, 3.2 * Math.max(0.85, unit * 0.9), 0, Math.PI * 2);
    ctx.fill();

    // 3D Pole Transformer box
    const tx = poleX - 8;
    const ty = poleY - 8;
    const tz = 76;
    drawBox(
      tx,
      ty,
      tz,
      14,
      14,
      20,
      m.blackout > 0.35
        ? { top: "#991b1b", left: "#7f1d1d", right: "#450a0a" }
        : {
            top: mixRGB([148, 163, 184], [51, 65, 85], m.nf),
            left: mixRGB([100, 116, 139], [30, 41, 59], m.nf),
            right: mixRGB([71, 85, 105], [15, 23, 42], m.nf),
          },
      m.blackout > 0.35 ? "rgba(248, 113, 113, 0.72)" : "rgba(15, 23, 42, 0.25)",
      0.9,
    );

    const transCenter = iso(poleX, poleY, 88);

    // Pulsing crimson fault glow on transformer during Híbrido blackout (no text!)
    if (m.blackout > 0.15) {
      const faultPulse = 0.65 + 0.35 * Math.sin(m.t * 5.2);
      const fr = 42 * unit;
      const fg = ctx.createRadialGradient(transCenter.x, transCenter.y, 2, transCenter.x, transCenter.y, fr);
      fg.addColorStop(0, `rgba(239, 68, 68, ${0.65 * m.blackout * faultPulse})`);
      fg.addColorStop(0.55, `rgba(220, 38, 38, ${0.22 * m.blackout * faultPulse})`);
      fg.addColorStop(1, "rgba(220, 38, 38, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(transCenter.x, transCenter.y, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Electric arcs & sparks during Híbrido grid instability (exact SeismicCanvasStage spark physics!)
    if (m.sparksActive) {
      const p = m.gridFaultProgress;
      const burst = Math.sin(m.t * 36) > -0.2;
      const flashAlpha = burst ? 0.95 : 0.28;

      const haloR = (30 + p * 24) * unit;
      const sg = ctx.createRadialGradient(transCenter.x, transCenter.y, 1, transCenter.x, transCenter.y, haloR);
      sg.addColorStop(0, `rgba(255, 255, 255, ${0.95 * flashAlpha})`);
      sg.addColorStop(0.32, `rgba(56, 189, 248, ${0.80 * flashAlpha})`);
      sg.addColorStop(0.68, `rgba(253, 224, 71, ${0.32 * flashAlpha})`);
      sg.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(transCenter.x, transCenter.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      if (burst) {
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${0.92 * flashAlpha})`;
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 12 * unit;
        ctx.lineWidth = 1.6;
        const boltTick = Math.floor(m.t * 28);
        for (let b = 0; b < 4; b++) {
          const ang = hash(boltTick + b * 7.1) * Math.PI * 2;
          const len1 = (10 + hash(boltTick + b * 3.3) * 11) * unit;
          const len2 = (20 + hash(boltTick + b * 5.7) * 16) * unit;
          const midAng = ang + (hash(boltTick + b * 11.3) - 0.5) * 0.9;
          ctx.beginPath();
          ctx.moveTo(transCenter.x, transCenter.y);
          ctx.lineTo(transCenter.x + Math.cos(midAng) * len1, transCenter.y + Math.sin(midAng) * len1);
          ctx.lineTo(transCenter.x + Math.cos(ang) * len2, transCenter.y + Math.sin(ang) * len2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Ballistic falling sparks
      ctx.save();
      for (let k = 0; k < 10; k++) {
        const spP = ((m.t * 1.45 + hash(k * 13.7)) % 1 + 1) % 1;
        const vx = (hash(k * 19.3) - 0.5) * 56 * unit;
        const vy0 = (-16 - hash(k * 23.1) * 20) * unit;
        const sx = transCenter.x + vx * spP;
        const sy = transCenter.y + vy0 * spP + 64 * unit * spP * spP;
        const sAlpha = (1 - spP) * 0.95;
        ctx.fillStyle =
          k % 2 === 0
            ? `rgba(254, 240, 138, ${sAlpha})`
            : `rgba(186, 230, 253, ${sAlpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (1.8 - spP * 0.9) * Math.max(0.85, unit), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Micro-destellos "+$" (día vendiendo excedentes) y "−$" (noche pagando con crédito) en el poste
    if (typeof ctx.fillText === "function" && !m.gridFaultActive && m.blackout < 0.2) {
      const canEmitEarn = m.flowInverterToGrid > 0.12;
      const canEmitSpend = m.flowGridToInverter > 0.12;

      if (canEmitEarn) {
        const haloR = 30 * unit;
        const eg = ctx.createRadialGradient(
          transCenter.x,
          transCenter.y - 6 * unit,
          2,
          transCenter.x,
          transCenter.y - 6 * unit,
          haloR,
        );
        eg.addColorStop(0, `rgba(52, 211, 153, ${0.34 * m.flowInverterToGrid})`);
        eg.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(transCenter.x, transCenter.y - 6 * unit, haloR, 0, Math.PI * 2);
        ctx.fill();

        const badgeCount = reducedMotion ? 1 : 3;
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fontPx = Math.max(9.5, 10.5 * unit);
        ctx.font = `700 ${fontPx}px Inter, system-ui, -apple-system, sans-serif`;

        for (let k = 0; k < badgeCount; k++) {
          const p = reducedMotion ? 0.45 : ((m.t * 0.42 + k / badgeCount) % 1 + 1) % 1;
          const alpha = Math.sin(p * Math.PI) * m.flowInverterToGrid;
          if (alpha <= 0.04) continue;
          const sway = Math.sin(p * Math.PI * 2 + k * 2.1) * 7 * unit;
          const px = transCenter.x + sway + (k - 1) * 5 * unit;
          const py = transCenter.y - (12 + p * 36) * unit;
          const r = (9.5 + 1.2 * Math.sin(p * Math.PI)) * Math.max(0.82, unit * 0.92);

          ctx.globalAlpha = Math.min(1, alpha);
          ctx.fillStyle =
            m.nf < 0.5 ? "rgba(236, 253, 245, 0.94)" : "rgba(6, 78, 59, 0.88)";
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = m.nf < 0.5 ? "#065f46" : "#a7f3d0";
          ctx.fillText("+$", px, py + 0.5);
        }
        ctx.restore();
      }

      if (canEmitSpend) {
        const lineMid = iso(poleX - 58, poleY - 18, 76);
        const haloR = 28 * unit;
        const sg = ctx.createRadialGradient(
          transCenter.x,
          transCenter.y - 4 * unit,
          2,
          transCenter.x,
          transCenter.y - 4 * unit,
          haloR,
        );
        sg.addColorStop(0, `rgba(133, 206, 209, ${0.32 * m.flowGridToInverter})`);
        sg.addColorStop(1, "rgba(133, 206, 209, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(transCenter.x, transCenter.y - 4 * unit, haloR, 0, Math.PI * 2);
        ctx.fill();

        const badgeCount = reducedMotion ? 1 : 2;
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fontPx = Math.max(9.5, 10.5 * unit);
        ctx.font = `700 ${fontPx}px Inter, system-ui, -apple-system, sans-serif`;

        for (let k = 0; k < badgeCount; k++) {
          const p = reducedMotion ? 0.45 : ((m.t * 0.36 + k / badgeCount) % 1 + 1) % 1;
          const alpha = Math.sin(p * Math.PI) * m.flowGridToInverter;
          if (alpha <= 0.04) continue;
          const px = lerp(transCenter.x - 4 * unit, lineMid.x, p);
          const py = lerp(transCenter.y - 10 * unit, lineMid.y - 16 * unit, p) - Math.sin(p * Math.PI) * 10 * unit;
          const r = 9.2 * Math.max(0.82, unit * 0.92);

          ctx.globalAlpha = Math.min(1, alpha);
          ctx.fillStyle = "rgba(11, 21, 38, 0.86)";
          ctx.strokeStyle = "#85ced1";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#a7f0f3";
          ctx.fillText("−$", px, py + 0.5);
        }
        ctx.restore();
      }
    }
  }

  function drawTree(tr: IsometricTreeSpec): void {
    const sway = Math.sin(m.t * 1.15 + tr.y * 0.08) * 0.55;
    const base = iso(tr.x, tr.y, 1);
    const r = 13 * tr.s * unit;
    const h = 30 * tr.s * unit;
    ctx.fillStyle = `rgba(10, 18, 28, ${lerp(0.16, 0.45, m.nf)})`;
    ctx.beginPath();
    ctx.ellipse(base.x + 5 * unit, base.y + 2 * unit, r * 1.05, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mixRGB([112, 124, 132], [28, 38, 52], m.nf);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x + sway * 0.4, base.y - h * 0.42);
    ctx.stroke();
    ctx.fillStyle = mixRGB([116, 152, 140], [16, 30, 38], m.nf);
    ctx.beginPath();
    ctx.arc(base.x + sway, base.y - h * 0.66, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixRGB([142, 178, 164], [22, 40, 50], m.nf);
    ctx.beginPath();
    ctx.arc(base.x - r * 0.22 + sway, base.y - h * 0.75, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAttractedPhotons(): void {
    if (m.photonStrength <= 0.02) return;

    // Soft solar field glow over the rooftop panels
    const panelCenter = iso(ux + udx * 0.5, uy + udy * 0.5, roofZ + 6);
    const fieldGrad = ctx.createRadialGradient(
      panelCenter.x,
      panelCenter.y - 10 * unit,
      6,
      panelCenter.x,
      panelCenter.y - 10 * unit,
      110 * unit,
    );
    fieldGrad.addColorStop(0, `rgba(253, 224, 71, ${0.24 * m.photonStrength})`);
    fieldGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.08 * m.photonStrength})`);
    fieldGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = fieldGrad;
    ctx.beginPath();
    ctx.arc(panelCenter.x, panelCenter.y - 10 * unit, 110 * unit, 0, Math.PI * 2);
    ctx.fill();

    // Curve each golden photon directly from the Sun's current sky position onto the rooftop panels
    function bezierToPanel(p: (typeof SOLUTION_PHOTONS)[number], u: number): Point2D {
      const e = u * u * (0.45 + 0.55 * u);
      const inv = 1 - e;
      const startPt: Point2D = {
        x: sunScreenX + (hash(p.sx) - 0.5) * 18 * unit,
        y: sunScreenY + (hash(p.sy) - 0.5) * 18 * unit,
      };
      const endPt = iso(p.tx, p.ty, roofZ + 5);
      const ctrlPt: Point2D = {
        x: lerp(startPt.x, endPt.x, 0.52) + (hash(p.cx) - 0.5) * 34 * unit,
        y: Math.min(startPt.y, endPt.y) - (16 + hash(p.cz) * 28) * unit,
      };
      return {
        x: inv * inv * startPt.x + 2 * inv * e * ctrlPt.x + e * e * endPt.x,
        y: inv * inv * startPt.y + 2 * inv * e * ctrlPt.y + e * e * endPt.y,
      };
    }

    ctx.save();
    SOLUTION_PHOTONS.forEach((p) => {
      const u = ((m.t * p.speed + p.phaseOffset) % 1 + 1) % 1;
      if (u < 0.80) {
        const norm = u / 0.80;
        const alpha = Math.min(1, norm * 3.5) * m.photonStrength;
        const head = bezierToPanel(p, norm);
        const mid = bezierToPanel(p, Math.max(0, norm - 0.055));
        const tail = bezierToPanel(p, Math.max(0, norm - 0.11));
        const tGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        tGrad.addColorStop(0, "rgba(253, 224, 71, 0)");
        tGrad.addColorStop(0.6, `rgba(251, 191, 36, ${0.58 * alpha})`);
        tGrad.addColorStop(1, `rgba(255, 255, 255, ${0.96 * alpha})`);
        ctx.strokeStyle = tGrad;
        ctx.lineWidth = p.size * 0.9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.quadraticCurveTo(mid.x, mid.y, head.x, head.y);
        ctx.stroke();

        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 10 * unit;
        ctx.fillStyle = `rgba(255, 252, 235, ${alpha})`;
        ctx.beginPath();
        ctx.arc(head.x, head.y, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        const hitP = (u - 0.80) / 0.20;
        const hitPt = iso(p.tx, p.ty, roofZ + 5);
        const alpha = (1 - hitP) * m.photonStrength;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.86 * alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(
          hitPt.x,
          hitPt.y,
          (3 + hitP * 12) * unit,
          (1.8 + hitP * 6.5) * unit,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * alpha})`;
        ctx.beginPath();
        ctx.arc(hitPt.x, hitPt.y, 2.2 * (1 - hitP), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawBlackoutContrast(): void {
    if (m.blackout <= 0.02) return;
    const heroCenter = iso(hx + hdx * 0.5, hy + hdy * 0.5, 42);
    const grad = ctx.createRadialGradient(
      heroCenter.x,
      heroCenter.y,
      85 * unit,
      heroCenter.x,
      heroCenter.y,
      400 * unit,
    );
    grad.addColorStop(0, "rgba(3, 6, 12, 0)");
    grad.addColorStop(0.5, `rgba(4, 7, 14, ${0.24 * m.blackout})`);
    grad.addColorStop(1, `rgba(2, 5, 11, ${0.52 * m.blackout})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function drawNetBillingCreditHud(): void {
    if (!m.hasGrid || typeof ctx.fillText !== "function") return;

    const scale = Math.max(0.74, Math.min(1.06, viewW / 760));
    const hudW = Math.round(238 * scale);
    const hudH = Math.round(64 * scale);
    const hudX = viewW - hudW - Math.round(16 * scale);
    const hudY = Math.round(14 * scale);
    const radius = 14 * scale;

    const isDark = m.nf > 0.45;
    const isEarning = m.gridCreditPhase === "earning";
    const isStored = m.gridCreditPhase === "stored";
    const isSpending = m.gridCreditPhase === "spending";
    const isPaused = m.gridCreditPhase === "paused";
    const isBatteryFirst = m.gridCreditPhase === "battery-first";

    let statusText = "En espera";
    let subText = "Generación solar directa";
    let accentHex = isDark ? "#94a3b8" : "#64748b";
    let badgeBg = isDark ? "rgba(148, 163, 184, 0.18)" : "rgba(11, 21, 38, 0.07)";

    if (isEarning) {
      statusText = "+$ Vendiendo";
      subText = "Acumulando crédito en la red";
      accentHex = isDark ? "#34d399" : "#059669";
      badgeBg = isDark ? "rgba(16, 185, 129, 0.24)" : "rgba(16, 185, 129, 0.16)";
    } else if (isStored) {
      statusText = "Acumulado";
      subText = "Crédito listo para la noche";
      accentHex = isDark ? "#34d399" : "#059669";
      badgeBg = isDark ? "rgba(52, 211, 153, 0.22)" : "rgba(16, 185, 129, 0.14)";
    } else if (isSpending) {
      statusText = "−$ En uso";
      subText = "Pagando consumo nocturno";
      accentHex = isDark ? "#a7f0f3" : "#0284c7";
      badgeBg = isDark ? "rgba(133, 206, 209, 0.22)" : "rgba(2, 132, 199, 0.14)";
    } else if (isPaused) {
      statusText = "En pausa";
      subText = "Red caída · respaldo batería";
      accentHex = isDark ? "#f87171" : "#ef4444";
      badgeBg = "rgba(239, 68, 68, 0.18)";
    } else if (isBatteryFirst) {
      statusText = "Batería primero";
      subText = "Cargando respaldo al 100 %";
      accentHex = isDark ? "#34d399" : "#059669";
      badgeBg = isDark ? "rgba(52, 211, 153, 0.18)" : "rgba(16, 185, 129, 0.12)";
    }

    ctx.save();

    // Soft glass backdrop adapted smoothly to day/night sky
    const bgFill = mixRGB([255, 255, 255], [11, 21, 38], m.nf);
    const bgAlpha = lerp(0.88, 0.82, m.nf);
    const borderCol = isPaused
      ? "rgba(248, 113, 113, 0.45)"
      : isEarning
        ? `rgba(52, 211, 153, ${lerp(0.55, 0.62, m.nf)})`
        : isSpending
          ? `rgba(133, 206, 209, ${lerp(0.50, 0.58, m.nf)})`
          : isDark
            ? "rgba(148, 163, 184, 0.24)"
            : "rgba(11, 21, 38, 0.11)";

    ctx.shadowColor = isDark ? "rgba(2, 6, 14, 0.46)" : "rgba(11, 21, 38, 0.12)";
    ctx.shadowBlur = 16 * scale;
    ctx.shadowOffsetY = 4 * scale;
    drawRoundedRect(hudX, hudY, hudW, hudH, radius);
    ctx.fillStyle = bgFill.replace("rgb(", "rgba(").replace(")", `, ${bgAlpha})`);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Left circular "$" icon badge with gentle live pulse
    const iconR = 14 * scale;
    const iconCx = hudX + 14 * scale + iconR;
    const iconCy = hudY + hudH * 0.5;

    if ((isEarning || isSpending) && !reducedMotion) {
      const pulse = 0.5 + 0.5 * Math.sin(m.t * 4.4);
      ctx.strokeStyle = isEarning
        ? `rgba(52, 211, 153, ${0.38 * pulse})`
        : `rgba(133, 206, 209, ${0.42 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR + (2.2 + pulse * 2.4) * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = badgeBg;
    ctx.beginPath();
    ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accentHex;
    ctx.font = `700 ${Math.round(13.5 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", iconCx, iconCy + 0.5);

    // Content column to the right of the "$" badge
    const contentX = iconCx + iconR + 10 * scale;
    const contentRight = hudX + hudW - 12 * scale;
    const contentW = Math.max(40, contentRight - contentX);

    // Top row: title on left + semantic status on right
    const titleY = hudY + 17 * scale;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = isDark ? "#f8fafc" : "#0b1526";
    ctx.font = `600 ${Math.round(10.5 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillText("Crédito Net Billing", contentX, titleY);

    ctx.textAlign = "right";
    ctx.fillStyle = accentHex;
    ctx.font = `700 ${Math.round(10 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillText(statusText, contentRight, titleY);

    // Middle row: sleek credit level bar
    const barY = hudY + 31 * scale;
    const barH = Math.max(5, Math.round(6 * scale));
    const barR = barH / 2;

    drawRoundedRect(contentX, barY, contentW, barH, barR);
    ctx.fillStyle = isDark ? "rgba(148, 163, 184, 0.22)" : "rgba(11, 21, 38, 0.10)";
    ctx.fill();

    const fillW = Math.max(0, contentW * m.gridCreditLevel);
    if (fillW > 1.5) {
      const barGrad = ctx.createLinearGradient(contentX, barY, contentX + contentW, barY);
      if (isPaused) {
        barGrad.addColorStop(0, "#64748b");
        barGrad.addColorStop(1, "#94a3b8");
      } else if (isSpending) {
        barGrad.addColorStop(0, "#0284c7");
        barGrad.addColorStop(0.55, "#85ced1");
        barGrad.addColorStop(1, "#a7f0f3");
      } else {
        barGrad.addColorStop(0, "#059669");
        barGrad.addColorStop(0.6, "#34d399");
        barGrad.addColorStop(1, "#85ced1");
      }

      drawRoundedRect(contentX, barY, Math.max(barH, fillW), barH, barR);
      ctx.fillStyle = barGrad;
      ctx.fill();

      // Active leading spark dot when credit is rising or draining
      if ((isEarning || isSpending) && fillW > barH) {
        const tipX = contentX + fillW - barR * 0.5;
        const tipY = barY + barH * 0.5;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = isEarning ? "#34d399" : "#85ced1";
        ctx.shadowBlur = 7 * scale;
        ctx.beginPath();
        ctx.arc(tipX, tipY, Math.max(2, 2.4 * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    // Bottom micro-caption
    const subY = hudY + 49 * scale;
    ctx.textAlign = "left";
    ctx.fillStyle = isDark ? "#cbd5e1" : "#475569";
    ctx.font = `500 ${Math.round(9.5 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillText(subText, contentX, subY);

    ctx.restore();
  }

  // Render pipeline in strict painter's depth order
  drawSkyAndGrid();
  drawPropertyBase();

  // Back trees behind house
  SOLUTION_TREES.filter((tr) => tr.x + tr.y < -80).forEach(drawTree);

  // Extra serene trees on right side in Off-Grid (replacing street/pole)
  if (!m.hasGrid) {
    drawTree({ x: 118, y: -96, s: 1.15 });
    drawTree({ x: 132, y: 18, s: 1.05 });
    drawTree({ x: 108, y: 98, s: 0.96 });
  }

  // Protagonist house, solar panels, inverter & optional smart wall battery
  drawHeroHouse();

  // Foreground trees
  SOLUTION_TREES.filter((tr) => tr.x + tr.y >= -80).forEach(drawTree);

  // Electric grid pole, transformer, service line & fault sparks (On-Grid & Híbrido)
  drawGridPoleAndConnection();

  // Golden Bézier solar photons raining onto rooftop panels
  drawAttractedPhotons();

  // Subtle oasis blackout contrast vignette (Híbrido blackout only)
  drawBlackoutContrast();

  // Net Billing credit HUD pill in top-right sky (On-Grid & Híbrido only)
  drawNetBillingCreditHud();
}

export function SolutionCanvasStage({
  solution,
  ariaLabel,
}: SolutionCanvasStageProps) {
  const frameRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const simTimeRef = useRef<number>(0);
  const lastFrameRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const solutionRef = useRef<SolutionKey>(solution);

  const [inViewport, setInViewport] = useState<boolean>(true);
  const [documentHidden, setDocumentHidden] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [contextUnavailable, setContextUnavailable] = useState<boolean>(false);

  const drawCurrentFrame = useCallback(() => {
    const ctx = ctxRef.current;
    const { w, h } = sizeRef.current;
    if (!ctx || w <= 0 || h <= 0) return;
    renderSolutionScene(ctx, w, h, solutionRef.current, simTimeRef.current, reducedMotion);
  }, [reducedMotion]);

  // Reset cycle cleanly to t = 0 whenever the selected solution changes
  useEffect(() => {
    solutionRef.current = solution;
    simTimeRef.current = 0;
    lastFrameRef.current = null;
    drawCurrentFrame();
  }, [solution, drawCurrentFrame]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", onChange);
      return () => mediaQuery.removeEventListener("change", onChange);
    }
    mediaQuery.addListener(onChange);
    return () => mediaQuery.removeListener(onChange);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const syncVisibility = () => setDocumentHidden(Boolean(document.hidden));
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInViewport(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      ctxRef.current = null;
      setContextUnavailable(true);
      return;
    }
    ctxRef.current = ctx;
    setContextUnavailable(false);

    const resize = () => {
      const rect = frame.getBoundingClientRect();
      const w = rect.width > 0 ? rect.width : 920;
      const h = rect.height > 0 ? rect.height : 540;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { w, h };
      renderSolutionScene(ctx, w, h, solutionRef.current, simTimeRef.current, reducedMotion);
    };

    resize();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => resize());
      ro.observe(frame);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [reducedMotion]);

  const effectiveRunning = computeSolutionCanvasRunning({
    inViewport,
    documentHidden,
    reducedMotion,
  });

  useEffect(() => {
    drawCurrentFrame();
    if (!effectiveRunning || contextUnavailable) {
      lastFrameRef.current = null;
      return;
    }

    let cancelled = false;
    const tick = (now: number) => {
      if (cancelled) return;
      if (lastFrameRef.current !== null) {
        const dt = (now - lastFrameRef.current) / 1000;
        simTimeRef.current = advanceSolutionTime(simTimeRef.current, dt);
      }
      lastFrameRef.current = now;
      drawCurrentFrame();
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
    };
  }, [effectiveRunning, contextUnavailable, drawCurrentFrame]);

  return (
    <figure
      ref={frameRef}
      className="sw-solution-frame"
      role="img"
      aria-label={ariaLabel}
      data-solution-stage={solution}
      data-running={effectiveRunning ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
    >
      <canvas
        ref={canvasRef}
        className="sw-solution-canvas"
        aria-hidden="true"
      />
    </figure>
  );
}
