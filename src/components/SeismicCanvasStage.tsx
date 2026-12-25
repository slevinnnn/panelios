"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  HOUSES,
  ISO_X,
  ISO_Y,
  PHOTONS,
  QUAKE_END,
  QUAKE_START,
  REDUCED_MOTION_STATIC_TIME,
  STARS,
  STREETLIGHTS,
  TREES,
  advanceSimulationTime,
  computeEffectiveCanvasRunning,
  getGridPower,
  getMetrics,
  hash,
  lerp,
  mixRGB,
  type IsometricHouseSpec,
  type IsometricStreetlightSpec,
  type IsometricTreeSpec,
  type SeismicCanvasMetrics,
} from "@/lib/seismic-canvas-logic";
import "./seismic-canvas-stage.css";

interface Point2D {
  x: number;
  y: number;
}

interface BoxColors {
  top: string;
  left: string;
  right: string;
}

function renderSeismicScene(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  reducedMotion: boolean,
): void {
  const m: SeismicCanvasMetrics = getMetrics(t, { reducedMotion });
  const unit = Math.min(viewW / 860, viewH / 510);
  const shakeX = reducedMotion ? 0 : m.shakeX;
  const shakeY = reducedMotion ? 0 : m.shakeY;
  const originX = viewW * 0.5 + shakeX;
  const originY = viewH * 0.54 + shakeY;

  function iso(x: number, y: number, z: number): Point2D {
    return {
      x: originX + (x - y) * ISO_X * unit,
      y: originY + (x + y) * ISO_Y * unit - z * unit,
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
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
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
  ): void {
    const p000 = iso(x, y, z), p100 = iso(x + dx, y, z), p110 = iso(x + dx, y + dy, z), p010 = iso(x, y + dy, z);
    const p001 = iso(x, y, z + dz), p101 = iso(x + dx, y, z + dz), p111 = iso(x + dx, y + dy, z + dz), p011 = iso(x, y + dy, z + dz);
    void p000;
    drawPoly([p100, p110, p111, p101], colors.right, stroke, 0.75);
    drawPoly([p010, p110, p111, p011], colors.left, stroke, 0.75);
    drawPoly([p001, p101, p111, p011], colors.top, stroke, 0.75);
  }

  function drawSkyAndGrid(): void {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, mixRGB([212, 226, 240], [10, 16, 28], m.nf));
    grad.addColorStop(1, mixRGB([237, 242, 248], [6, 9, 15], m.nf));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    if (m.duskGlow > 0.02) {
      const dg = ctx.createRadialGradient(viewW * 0.22, viewH * 0.16, 20, viewW * 0.35, viewH * 0.35, Math.max(viewW, viewH) * 0.7);
      dg.addColorStop(0, `rgba(251, 146, 60, ${0.28 * m.duskGlow})`);
      dg.addColorStop(0.55, `rgba(244, 114, 182, ${0.09 * m.duskGlow})`);
      dg.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (m.photonStrength > 0.02) {
      const sg = ctx.createRadialGradient(viewW * 0.16, viewH * 0.12, 10, viewW * 0.22, viewH * 0.18, Math.max(viewW, viewH) * 0.55);
      sg.addColorStop(0, `rgba(254, 243, 199, ${0.65 * m.photonStrength})`);
      sg.addColorStop(0.45, `rgba(253, 224, 71, ${0.18 * m.photonStrength})`);
      sg.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (m.nf > 0.35) {
      const vis = Math.min(1, (m.nf - 0.35) / 0.55);
      ctx.save();
      STARS.forEach((st) => {
        const sx = st.nx * viewW;
        const sy = st.ny * viewH;
        const tw = 0.45 + 0.55 * Math.sin(t * st.twinkleSpeed + st.phase);
        const alpha = vis * tw * 0.85;
        ctx.fillStyle = `rgba(226, 238, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.sparkle && tw > 0.72) {
          ctx.strokeStyle = `rgba(226, 238, 255, ${alpha * 0.55})`;
          ctx.lineWidth = 0.7;
          const arm = st.r * 3.2;
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy); ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm); ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = m.nf < 0.5
      ? `rgba(15, 23, 42, ${lerp(0.04, 0.015, m.nf * 2)})`
      : `rgba(148, 163, 184, ${lerp(0.015, 0.038, (m.nf - 0.5) * 2)})`;
    ctx.lineWidth = 1;
    const step = 56;
    for (let i = -9; i <= 9; i++) {
      const a1 = iso(i * step, -460, 0), a2 = iso(i * step, 460, 0);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
      const b1 = iso(-460, i * step, 0), b2 = iso(460, i * step, 0);
      ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawNeighborhoodBase(): void {
    // Sombra blanda multicapa sin ctx.filter("blur(18px)") para mantener 60 FPS en scroll
    const baseAlpha = lerp(0.22, 0.68, m.nf);
    drawPoly(
      [iso(-258, -222, -20), iso(248, -222, -20), iso(248, 234, -20), iso(-258, 234, -20)],
      `rgba(10, 18, 30, ${(baseAlpha * 0.24).toFixed(3)})`,
    );
    drawPoly(
      [iso(-250, -214, -19), iso(240, -214, -19), iso(240, 226, -19), iso(-250, 226, -19)],
      `rgba(10, 18, 30, ${(baseAlpha * 0.38).toFixed(3)})`,
    );
    drawPoly(
      [iso(-243, -207, -18), iso(233, -207, -18), iso(233, 219, -18), iso(-243, 219, -18)],
      `rgba(10, 18, 30, ${(baseAlpha * 0.56).toFixed(3)})`,
    );

    drawBox(-240, -205, -14, 470, 422, 14, {
      top: mixRGB([214, 223, 232], [14, 21, 33], m.nf),
      left: mixRGB([186, 198, 212], [10, 15, 25], m.nf),
      right: mixRGB([164, 178, 194], [7, 11, 19], m.nf),
    }, m.nf < 0.5 ? "rgba(15, 23, 42, 0.08)" : "rgba(148, 163, 184, 0.12)");

    const grassColor = mixRGB([198, 214, 206], [13, 23, 31], m.nf);
    const lots: readonly [number, number, number, number][] = [
      [-230, -196, 112, 92], [-72, -196, 146, 92], [94, -196, 126, 92],
      [-230, -68, 112, 134], [-72, -68, 146, 134], [94, -68, 126, 134],
      [-230, 108, 112, 98], [-72, 108, 146, 98], [94, 108, 126, 98],
    ];
    lots.forEach(([lx, ly, lw, lh], idx) => {
      drawPoly(
        [iso(lx, ly, 0.4), iso(lx + lw, ly, 0.4), iso(lx + lw, ly + lh, 0.4), iso(lx, ly + lh, 0.4)],
        idx === 4 ? mixRGB([188, 208, 200], [16, 29, 39], m.nf) : grassColor,
      );
    });

    const roadColor = mixRGB([168, 179, 192], [11, 16, 26], m.nf);
    [[-114, -76], [76, 92]].forEach(([x0, x1]) => {
      drawPoly([iso(x0, -205, 0.6), iso(x1, -205, 0.6), iso(x1, 217, 0.6), iso(x0, 217, 0.6)], roadColor);
    });
    [[-102, -72], [70, 104]].forEach(([y0, y1]) => {
      drawPoly([iso(-240, y0, 0.6), iso(230, y0, 0.6), iso(230, y1, 0.6), iso(-240, y1, 0.6)], roadColor);
    });

    ctx.save();
    ctx.strokeStyle = m.nf < 0.5 ? "rgba(255, 255, 255, 0.45)" : "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([7, 9]);
    [[-95, -195, -95, 205], [-230, 87, 220, 87], [-230, -87, 220, -87]].forEach(([x1, y1, x2, y2]) => {
      const a = iso(x1, y1, 0.9), b = iso(x2, y2, 0.9);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    ctx.restore();

    drawBox(-64, -56, 0.5, 130, 114, 3.5, {
      top: mixRGB([224, 231, 238], [24, 34, 49], m.nf),
      left: mixRGB([195, 206, 218], [18, 26, 38], m.nf),
      right: mixRGB([176, 188, 202], [14, 21, 32], m.nf),
    });
    drawPoly([iso(8, 38, 4.3), iso(56, 38, 4.3), iso(56, 54, 4.3), iso(8, 54, 4.3)], mixRGB([125, 198, 232], [12, 39, 61], m.nf), "rgba(56, 189, 248, 0.35)", 0.9);

    if (t >= QUAKE_START && t <= QUAKE_END + 1.1) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const dt = t - (QUAKE_START + i * 0.95);
        if (dt > 0 && dt < 2.8) {
          const p = dt / 2.8;
          const r = p * 380;
          ctx.strokeStyle = `rgba(248, 113, 113, ${(1 - p) * (0.24 + m.quake * 0.2)})`;
          ctx.lineWidth = 1.8 * (1 - p * 0.5);
          ctx.beginPath();
          for (let a = 0; a <= 48; a++) {
            const ang = (a / 48) * Math.PI * 2;
            const pt = iso(-70 + Math.cos(ang) * r, 20 + Math.sin(ang) * r, 1.5);
            if (a === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawNeighborHouse(h: IsometricHouseSpec): void {
    const gridOn = getGridPower(t, h.failAt, h.id + 1);
    const winGlow = m.nf * gridOn;
    if (winGlow > 0.05) {
      const c = iso(h.x + h.dx * 0.5, h.y + h.dy * 0.85, 2);
      const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 65 * unit);
      g.addColorStop(0, `rgba(255, 202, 102, ${0.22 * winGlow})`);
      g.addColorStop(1, "rgba(255, 202, 102, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c.x, c.y, 65 * unit, 0, Math.PI * 2); ctx.fill();
    }
    const darkExtra = m.nf * (1 - gridOn) * 0.35;
    const stroke = m.nf < 0.5 ? "rgba(15, 23, 42, 0.10)" : "rgba(148, 163, 184, 0.12)";
    drawBox(h.x, h.y, 1, h.dx, h.dy, h.dz, {
      top: mixRGB([236, 241, 246], [26 - darkExtra * 20, 35 - darkExtra * 25, 50 - darkExtra * 30], m.nf),
      left: mixRGB([212, 221, 232], [20 - darkExtra * 15, 28 - darkExtra * 20, 41 - darkExtra * 25], m.nf),
      right: mixRGB([188, 199, 214], [15 - darkExtra * 12, 22 - darkExtra * 16, 33 - darkExtra * 20], m.nf),
    }, stroke);

    const dayGlass = "rgba(120, 152, 186, 0.55)", nightDarkGlass = "rgba(12, 18, 28, 0.88)", litGlass = `rgba(255, 208, 106, ${0.92 * winGlow})`;
    const wy = h.y + h.dy + 0.3;
    const wl = [iso(h.x + h.dx * 0.16, wy, 9), iso(h.x + h.dx * 0.82, wy, 9), iso(h.x + h.dx * 0.82, wy, h.dz - 7), iso(h.x + h.dx * 0.16, wy, h.dz - 7)];
    if (winGlow > 0.08) { drawPoly(wl, litGlass, `rgba(254, 243, 199, ${(0.4 * winGlow).toFixed(2)})`, 0.9); }
    else drawPoly(wl, m.nf < 0.5 ? dayGlass : nightDarkGlass);

    const wx = h.x + h.dx + 0.3;
    const wr = [iso(wx, h.y + h.dy * 0.22, 9), iso(wx, h.y + h.dy * 0.78, 9), iso(wx, h.y + h.dy * 0.78, h.dz - 7), iso(wx, h.y + h.dy * 0.22, h.dz - 7)];
    if (winGlow > 0.08) { drawPoly(wr, litGlass, `rgba(254, 243, 199, ${(0.35 * winGlow).toFixed(2)})`, 0.8); }
    else drawPoly(wr, m.nf < 0.5 ? "rgba(98, 128, 162, 0.55)" : nightDarkGlass);

    if (h.twoStory) {
      const ux = h.x + 10, uy = h.y + 8, udx = h.dx - 20, udy = h.dy - 18, udz = 24;
      drawBox(ux, uy, 1 + h.dz, udx, udy, udz, {
        top: mixRGB([244, 247, 251], [31 - darkExtra * 20, 42 - darkExtra * 25, 58 - darkExtra * 30], m.nf),
        left: mixRGB([220, 228, 238], [24 - darkExtra * 15, 33 - darkExtra * 20, 48 - darkExtra * 25], m.nf),
        right: mixRGB([196, 206, 220], [18 - darkExtra * 12, 26 - darkExtra * 16, 38 - darkExtra * 20], m.nf),
      }, stroke);
      const uwy = uy + udy + 0.3;
      const uw = [iso(ux + 10, uwy, 1 + h.dz + 5), iso(ux + udx - 10, uwy, 1 + h.dz + 5), iso(ux + udx - 10, uwy, 1 + h.dz + udz - 5), iso(ux + 10, uwy, 1 + h.dz + udz - 5)];
      if (winGlow > 0.08) { drawPoly(uw, litGlass, `rgba(254, 243, 199, ${(0.35 * winGlow).toFixed(2)})`, 0.8); }
      else drawPoly(uw, m.nf < 0.5 ? dayGlass : nightDarkGlass);
    }
  }

  function drawEnergyPath(
    points3D: readonly (readonly [number, number, number])[],
    color: string,
    glow: string,
    speed: number,
    intensity: number,
    count: number,
  ): void {
    const pts = points3D.map((p) => iso(p[0], p[1], p[2]));
    ctx.save();
    ctx.strokeStyle = color.replace("1)", `${0.32 * intensity})`);
    ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    const segs: { a: Point2D; b: Point2D; len: number }[] = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segs.push({ a: pts[i], b: pts[i + 1], len }); total += len;
    }
    function sample(d: number): Point2D {
      let r = d;
      for (const s of segs) {
        if (r <= s.len) { const k = s.len > 0 ? r / s.len : 0; return { x: lerp(s.a.x, s.b.x, k), y: lerp(s.a.y, s.b.y, k) }; }
        r -= s.len;
      }
      return pts[pts.length - 1];
    }
    for (let k = 0; k < count; k++) {
      const ph = ((t * speed + k / count) % 1 + 1) % 1;
      const head = sample(ph * total), tail = sample(Math.max(0, ph * total - 16 * unit));
      ctx.strokeStyle = color.replace("1)", `${0.32 * intensity})`);
      ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      ctx.strokeStyle = color.replace("1)", `${0.95 * intensity})`);
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(head.x, head.y, 2.0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawHeroSolarHouse(h: IsometricHouseSpec): void {
    const transferBlink = (t > 10.72 && t < 10.83) ? 0.55 : 1.0;
    const winGlow = m.nf * transferBlink;
    if (winGlow > 0.05) {
      const c = iso(h.x + h.dx * 0.5, h.y + h.dy * 0.6, 12);
      const rad = (m.backupActive ? 155 : 115) * unit;
      const g = ctx.createRadialGradient(c.x, c.y, 14, c.x, c.y, rad);
      const alpha = (m.backupActive ? 0.36 : 0.25) * winGlow;
      g.addColorStop(0, `rgba(255, 208, 108, ${alpha})`);
      g.addColorStop(0.55, `rgba(255, 178, 70, ${alpha * 0.35})`);
      g.addColorStop(1, "rgba(255, 178, 70, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c.x, c.y, rad, 0, Math.PI * 2); ctx.fill();
    }

    const stroke = m.nf < 0.5 ? "rgba(15, 23, 42, 0.12)" : "rgba(148, 163, 184, 0.22)";
    drawBox(h.x, h.y, 4, h.dx, h.dy, h.dz, {
      top: mixRGB([244, 248, 252], [38, 50, 70], m.nf),
      left: mixRGB([224, 232, 241], [30, 41, 59], m.nf),
      right: mixRGB([200, 211, 224], [22, 31, 46], m.nf),
    }, stroke);

    const wy = h.y + h.dy + 0.4;
    const wL = [iso(h.x + 18, wy, 10), iso(h.x + h.dx - 14, wy, 10), iso(h.x + h.dx - 14, wy, 4 + h.dz - 6), iso(h.x + 18, wy, 4 + h.dz - 6)];
    const wR = [iso(h.x + h.dx + 0.4, h.y + 16, 10), iso(h.x + h.dx + 0.4, h.y + h.dy - 14, 10), iso(h.x + h.dx + 0.4, h.y + h.dy - 14, 4 + h.dz - 6), iso(h.x + h.dx + 0.4, h.y + 16, 4 + h.dz - 6)];

    if (winGlow > 0.08) {
      const lg = ctx.createLinearGradient(wL[3].x, wL[3].y, wL[1].x, wL[1].y);
      lg.addColorStop(0, `rgba(255, 232, 162, ${0.95 * winGlow})`);
      lg.addColorStop(1, `rgba(245, 158, 11, ${0.95 * winGlow})`);
      drawPoly(wL, lg, "rgba(254, 243, 199, 0.55)", 1.1);
      drawPoly(wR, lg, "rgba(254, 243, 199, 0.45)", 1.1);
    } else {
      drawPoly(wL, "rgba(110, 158, 198, 0.62)", "rgba(255, 255, 255, 0.45)", 0.8);
      drawPoly(wR, "rgba(88, 134, 174, 0.62)", "rgba(255, 255, 255, 0.35)", 0.8);
    }

    drawBox(h.x - 5, h.y - 5, 4 + h.dz, h.dx + 10, h.dy + 10, 4.5, {
      top: mixRGB([250, 252, 255], [48, 62, 86], m.nf),
      left: mixRGB([226, 234, 244], [36, 48, 68], m.nf),
      right: mixRGB([204, 214, 228], [28, 38, 55], m.nf),
    }, stroke);

    const ux = h.x + 8, uy = h.y + 7, udx = h.dx - 16, udy = h.dy - 14, uz = 4 + h.dz + 4.5, udz = 32;
    drawBox(ux, uy, uz, udx, udy, udz, {
      top: mixRGB([246, 249, 253], [43, 56, 78], m.nf),
      left: mixRGB([224, 232, 242], [33, 45, 65], m.nf),
      right: mixRGB([200, 211, 224], [25, 35, 52], m.nf),
    }, stroke);

    const uwy = uy + udy + 0.4;
    const uw = [iso(ux + 12, uwy, uz + 6), iso(ux + udx - 12, uwy, uz + 6), iso(ux + udx - 12, uwy, uz + udz - 6), iso(ux + 12, uwy, uz + udz - 6)];
    if (winGlow > 0.08) { drawPoly(uw, `rgba(254, 215, 114, ${0.95 * winGlow})`, "rgba(254, 243, 199, 0.5)", 1); }
    else drawPoly(uw, "rgba(110, 158, 198, 0.62)", "rgba(255, 255, 255, 0.4)", 0.8);

    const roofZ = uz + udz;
    [{ y0: uy + 5, y1: uy + 31 }, { y0: uy + 37, y1: uy + 63 }].forEach((row, rIdx) => {
      const zBack = roofZ + 6.5, zFront = roofZ + 1.5;
      const p0 = iso(ux + 6, row.y0, zBack), p1 = iso(ux + udx - 6, row.y0, zBack), p2 = iso(ux + udx - 6, row.y1, zFront), p3 = iso(ux + 6, row.y1, zFront);
      const pg = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      pg.addColorStop(0, m.photonStrength > 0.15 ? "#0f3968" : "#0d2645");
      pg.addColorStop(0.5, m.photonStrength > 0.15 ? "#1d5b96" : "#153b66");
      pg.addColorStop(1, m.photonStrength > 0.15 ? "#0c2c52" : "#0b1e36");
      const borderCol = m.backupActive ? "rgba(52, 211, 153, 0.65)" : (m.photonStrength > 0.2 ? "rgba(251, 191, 36, 0.72)" : "rgba(125, 211, 252, 0.45)");
      drawPoly([p0, p1, p2, p3], pg, borderCol, 1.2);

      ctx.strokeStyle = m.photonStrength > 0.2 ? "rgba(254, 240, 138, 0.34)" : "rgba(148, 163, 184, 0.26)";
      ctx.lineWidth = 0.8;
      for (let i = 1; i < 4; i++) {
        const cx = lerp(ux + 6, ux + udx - 6, i / 4);
        const a = iso(cx, row.y0, zBack), b = iso(cx, row.y1, zFront);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      const my = (row.y0 + row.y1) / 2, mz = (zBack + zFront) / 2;
      const ma = iso(ux + 6, my, mz), mb = iso(ux + udx - 6, my, mz);
      ctx.beginPath(); ctx.moveTo(ma.x, ma.y); ctx.lineTo(mb.x, mb.y); ctx.stroke();

      if (m.photonStrength > 0.05) {
        const gp = ((t * 0.45 + rIdx * 0.35) % 1.3) - 0.15;
        if (gp > 0 && gp < 1) {
          const gx1 = lerp(ux + 6, ux + udx - 6, Math.max(0, gp - 0.14)), gx2 = lerp(ux + 6, ux + udx - 6, Math.min(1, gp + 0.14));
          drawPoly([iso(gx1, row.y0, zBack), iso(gx2, row.y0, zBack), iso(gx2, row.y1, zFront), iso(gx1, row.y1, zFront)], `rgba(254, 240, 138, ${0.28 * m.photonStrength})`);
        }
      }
    });

    // Smart wall battery
    const bx = h.x + 2, by = h.y + h.dy, bz = 11, bdx = 11, bdy = 4.5, bdz = 24;
    const bCenter = iso(bx + bdx * 0.5, by + bdy, bz + bdz * 0.5);
    if (m.backupActive || m.photonStrength > 0.1) {
      const auraR = (m.backupActive ? 42 : 26) * unit;
      const ag = ctx.createRadialGradient(bCenter.x, bCenter.y, 2, bCenter.x, bCenter.y, auraR);
      ag.addColorStop(0, m.backupActive ? "rgba(52, 211, 153, 0.45)" : `rgba(251, 191, 36, ${0.32 * m.photonStrength})`);
      ag.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(bCenter.x, bCenter.y, auraR, 0, Math.PI * 2); ctx.fill();
    }
    drawBox(bx, by, bz, bdx, bdy, bdz, { top: "#f8fafc", left: "#e2e8f0", right: "#94a3b8" }, "rgba(15, 23, 42, 0.2)");

    const fillH = (bdz - 6) * (m.batteryPct / 100);
    const lx = bx + bdx * 0.5, ly = by + bdy + 0.4;
    const lBot = iso(lx, ly, bz + 3), lMax = iso(lx, ly, bz + bdz - 3), lTop = iso(lx, ly, bz + 3 + fillH);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(lBot.x, lBot.y); ctx.lineTo(lMax.x, lMax.y); ctx.stroke();

    ctx.save();
    const barCol = m.backupActive ? "#34d399" : (m.photonStrength > 0.15 ? "#f59e0b" : "#38bdf8");
    ctx.strokeStyle = barCol; ctx.globalAlpha = 0.3; ctx.lineWidth = 5.2;
    ctx.beginPath(); ctx.moveTo(lBot.x, lBot.y); ctx.lineTo(lTop.x, lTop.y); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(lBot.x, lBot.y); ctx.lineTo(lTop.x, lTop.y); ctx.stroke();
    ctx.restore();

    if (t >= 10.8 && t < 12.3) {
      const p = (t - 10.8) / 1.5;
      ctx.save();
      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - p) * 0.75})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(bCenter.x, bCenter.y, 10 + p * 85 * unit, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    if (m.photonStrength > 0.05) {
      drawEnergyPath([[ux + 6, uy + 52, roofZ + 2], [h.x + 7, h.y + h.dy + 2, roofZ], [h.x + 7, h.y + h.dy + 2, bz + bdz]], "rgba(251, 191, 36, 1)", "#fbbf24", 0.55, m.photonStrength, 3);
    }
    if (m.backupActive) {
      drawEnergyPath([[bx + bdx, by + 2, bz + 12], [bx + bdx + 14, by + 2, bz + 12], [bx + bdx + 22, by + 1, bz + 12]], "rgba(52, 211, 153, 1)", "#34d399", 0.72, 1.0, 2);
    }
  }

  function drawStreetlight(s: IsometricStreetlightSpec): void {
    const gridOn = getGridPower(t, s.failAt, s.id + 50);
    const lampGlow = m.nf * gridOn;
    const base = iso(s.x, s.y, 1), top = iso(s.x, s.y, 44), arm = iso(s.x + s.armDx, s.y + s.armDy, 43);

    if (lampGlow > 0.05) {
      const spot = iso(s.x + s.armDx, s.y + s.armDy, 1);
      const g = ctx.createRadialGradient(spot.x, spot.y, 2, spot.x, spot.y, 46 * unit);
      g.addColorStop(0, `rgba(254, 226, 153, ${0.30 * lampGlow})`);
      g.addColorStop(1, "rgba(254, 226, 153, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(spot.x, spot.y, 46 * unit, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = m.nf < 0.5 ? "#64748b" : "#334155";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(arm.x, arm.y); ctx.stroke();

    ctx.fillStyle = lampGlow > 0.1 ? `rgba(255, 245, 214, ${0.95 * lampGlow})` : (m.nf < 0.5 ? "#94a3b8" : "#1e293b");
    ctx.beginPath(); ctx.arc(arm.x, arm.y + 1.5, 2.5, 0, Math.PI * 2); ctx.fill();

    if (s.spark) {
      const dt = t - s.failAt;
      if (dt >= -0.35 && dt < 0.95) {
        const localT = dt + 0.35;
        const p = localT / 1.30;
        const burst = (localT < 0.22) || (localT > 0.34 && localT < 0.58) || (localT > 0.68 && localT < 0.96);
        const flashAlpha = burst ? (1 - p * 0.65) : (0.18 * (1 - p));

        const haloR = (26 + p * 22) * unit;
        const sg = ctx.createRadialGradient(arm.x, arm.y, 1, arm.x, arm.y, haloR);
        sg.addColorStop(0, `rgba(255, 255, 255, ${0.95 * flashAlpha})`);
        sg.addColorStop(0.32, `rgba(56, 189, 248, ${0.78 * flashAlpha})`);
        sg.addColorStop(0.68, `rgba(253, 224, 71, ${0.28 * flashAlpha})`);
        sg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(arm.x, arm.y, haloR, 0, Math.PI * 2); ctx.fill();

        if (burst) {
          ctx.save();
          ctx.strokeStyle = `rgba(224, 242, 254, ${0.92 * flashAlpha})`;
          ctx.lineWidth = 1.6;
          const boltTick = Math.floor(t * 28) + s.id * 13;
          for (let b = 0; b < 3; b++) {
            const ang = hash(boltTick + b * 7.1) * Math.PI * 2;
            const len1 = (8 + hash(boltTick + b * 3.3) * 9) * unit;
            const len2 = (16 + hash(boltTick + b * 5.7) * 14) * unit;
            const midAng = ang + (hash(boltTick + b * 11.3) - 0.5) * 0.9;
            ctx.beginPath();
            ctx.moveTo(arm.x, arm.y);
            ctx.lineTo(arm.x + Math.cos(midAng) * len1, arm.y + Math.sin(midAng) * len1);
            ctx.lineTo(arm.x + Math.cos(ang) * len2, arm.y + Math.sin(ang) * len2);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        for (let k = 0; k < 8; k++) {
          const spT = localT - (k % 3) * 0.16;
          if (spT > 0 && spT < 0.78) {
            const spP = spT / 0.78;
            const vx = (hash(s.id * 19 + k * 7.3) - 0.5) * 44 * unit;
            const vy0 = (-14 - hash(s.id * 23 + k * 5.1) * 16) * unit;
            const sx = arm.x + vx * spP;
            const sy = arm.y + vy0 * spP + 52 * unit * spP * spP;
            const sAlpha = (1 - spP) * 0.95;
            ctx.fillStyle = k % 2 === 0 ? `rgba(254, 240, 138, ${sAlpha})` : `rgba(186, 230, 253, ${sAlpha})`;
            ctx.beginPath(); ctx.arc(sx, sy, 1.6 - spP * 0.8, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  function drawTree(tr: IsometricTreeSpec): void {
    const sway = m.quake > 0 ? Math.sin(t * 16 + tr.x) * m.quake * 2.4 : Math.sin(t * 1.1 + tr.y) * 0.4;
    const base = iso(tr.x, tr.y, 1);
    const r = 11 * tr.s * unit, h = 26 * tr.s * unit;
    ctx.fillStyle = `rgba(10, 18, 28, ${lerp(0.16, 0.45, m.nf)})`;
    ctx.beginPath(); ctx.ellipse(base.x + 5 * unit, base.y + 2 * unit, r * 1.05, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mixRGB([112, 124, 132], [28, 38, 52], m.nf);
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x + sway * 0.4, base.y - h * 0.4); ctx.stroke();
    ctx.fillStyle = mixRGB([116, 152, 140], [16, 30, 38], m.nf);
    ctx.beginPath(); ctx.arc(base.x + sway, base.y - h * 0.65, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mixRGB([142, 178, 164], [22, 40, 50], m.nf);
    ctx.beginPath(); ctx.arc(base.x - r * 0.22 + sway, base.y - h * 0.74, r * 0.62, 0, Math.PI * 2); ctx.fill();
  }

  function drawAttractedPhotons(): void {
    if (m.photonStrength <= 0.02) return;
    const panelCenter = iso(2, -2, 88);
    const fieldGrad = ctx.createRadialGradient(panelCenter.x, panelCenter.y - 10 * unit, 6, panelCenter.x, panelCenter.y - 10 * unit, 92 * unit);
    fieldGrad.addColorStop(0, `rgba(253, 224, 71, ${0.22 * m.photonStrength})`);
    fieldGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.08 * m.photonStrength})`);
    fieldGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = fieldGrad;
    ctx.beginPath(); ctx.arc(panelCenter.x, panelCenter.y - 10 * unit, 92 * unit, 0, Math.PI * 2); ctx.fill();

    function bezier3D(p: (typeof PHOTONS)[number], u: number): Point2D {
      const e = u * u * (0.45 + 0.55 * u), inv = 1 - e;
      return iso(
        inv * inv * p.sx + 2 * inv * e * p.cx + e * e * p.tx,
        inv * inv * p.sy + 2 * inv * e * p.cy + e * e * p.ty,
        inv * inv * p.sz + 2 * inv * e * p.cz + e * e * p.tz,
      );
    }

    ctx.save();
    PHOTONS.forEach((p) => {
      const u = ((t * p.speed + p.phaseOffset) % 1 + 1) % 1;
      if (u < 0.80) {
        const norm = u / 0.80;
        const alpha = Math.min(1, norm * 3.5) * m.photonStrength;
        const head = bezier3D(p, norm), mid = bezier3D(p, Math.max(0, norm - 0.055)), tail = bezier3D(p, Math.max(0, norm - 0.11));
        const tGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        tGrad.addColorStop(0, "rgba(253, 224, 71, 0)");
        tGrad.addColorStop(0.6, `rgba(251, 191, 36, ${0.55 * alpha})`);
        tGrad.addColorStop(1, `rgba(255, 255, 255, ${0.95 * alpha})`);
        ctx.strokeStyle = tGrad; ctx.lineWidth = p.size * 0.9; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.quadraticCurveTo(mid.x, mid.y, head.x, head.y); ctx.stroke();
        ctx.fillStyle = `rgba(251, 191, 36, ${(0.28 * alpha).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(head.x, head.y, p.size * 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 252, 235, ${alpha})`;
        ctx.beginPath(); ctx.arc(head.x, head.y, p.size * 0.85, 0, Math.PI * 2); ctx.fill();
      } else {
        const hitP = (u - 0.80) / 0.20;
        const hitPt = iso(p.tx, p.ty, p.tz);
        const alpha = (1 - hitP) * m.photonStrength;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * alpha})`; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(hitPt.x, hitPt.y, (3 + hitP * 11) * unit, (1.8 + hitP * 6) * unit, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * alpha})`;
        ctx.beginPath(); ctx.arc(hitPt.x, hitPt.y, 2.2 * (1 - hitP), 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawBlackoutContrast(): void {
    if (m.blackout <= 0.02) return;
    const heroCenter = iso(2, -2, 34);
    const grad = ctx.createRadialGradient(heroCenter.x, heroCenter.y, 68 * unit, heroCenter.x, heroCenter.y, 380 * unit);
    grad.addColorStop(0, "rgba(3, 6, 12, 0)");
    grad.addColorStop(0.45, `rgba(4, 7, 14, ${0.28 * m.blackout})`);
    grad.addColorStop(1, `rgba(2, 5, 11, ${0.58 * m.blackout})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Render pipeline
  drawSkyAndGrid();
  drawNeighborhoodBase();

  type RenderEntity =
    | { readonly depth: number; readonly kind: "house"; readonly item: IsometricHouseSpec }
    | { readonly depth: number; readonly kind: "light"; readonly item: IsometricStreetlightSpec }
    | { readonly depth: number; readonly kind: "tree"; readonly item: IsometricTreeSpec };

  const entities: RenderEntity[] = [
    ...HOUSES.map((item) => ({
      depth: item.x + item.dx * 0.5 + item.y + item.dy * 0.5,
      kind: "house" as const,
      item,
    })),
    ...STREETLIGHTS.map((item) => ({
      depth: item.x + item.y,
      kind: "light" as const,
      item,
    })),
    ...TREES.map((item) => ({
      depth: item.x + item.y,
      kind: "tree" as const,
      item,
    })),
  ];

  entities.sort((a, b) => a.depth - b.depth);

  for (const entity of entities) {
    if (entity.kind === "house") {
      if (entity.item.isSolar) {
        drawHeroSolarHouse(entity.item);
      } else {
        drawNeighborHouse(entity.item);
      }
    } else if (entity.kind === "light") {
      drawStreetlight(entity.item);
    } else {
      drawTree(entity.item);
    }
  }

  drawAttractedPhotons();
  drawBlackoutContrast();
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SeismicCanvasStage() {
  const frameRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 960, height: 564 });

  const reducedMotionRef = useRef<boolean>(false);
  const simTimeRef = useRef<number>(0);
  const inViewportRef = useRef<boolean>(true);
  const documentHiddenRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isFallback, setIsFallback] = useState<boolean>(false);

  const renderFrame = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { width, height } = sizeRef.current;
    renderSeismicScene(ctx, width, height, simTimeRef.current, reducedMotionRef.current);
  }, []);

  const stopLoop = useCallback(() => {
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const scheduleLoop = useCallback(() => {
    const shouldRun = computeEffectiveCanvasRunning({
      inViewport: inViewportRef.current,
      documentHidden: documentHiddenRef.current,
      reducedMotion: reducedMotionRef.current,
    });

    if (!shouldRun || !ctxRef.current) {
      stopLoop();
      return;
    }

    if (animFrameRef.current !== null) {
      return;
    }

    lastFrameRef.current = typeof performance !== "undefined" ? performance.now() : null;

    const tick = (ts: number) => {
      animFrameRef.current = null;

      if (lastFrameRef.current !== null) {
        const dtSec = (ts - lastFrameRef.current) / 1000;
        simTimeRef.current = advanceSimulationTime(simTimeRef.current, dtSec);
      }
      lastFrameRef.current = ts;

      renderFrame();

      const keepRunning = computeEffectiveCanvasRunning({
        inViewport: inViewportRef.current,
        documentHidden: documentHiddenRef.current,
        reducedMotion: reducedMotionRef.current,
      });

      if (keepRunning && ctxRef.current) {
        animFrameRef.current = window.requestAnimationFrame(tick);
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
    documentHiddenRef.current = typeof document !== "undefined" ? document.hidden : false;

    const ctx = canvas.getContext("2d");
    ctxRef.current = ctx;

    const resize = () => {
      if (!ctxRef.current) return;
      const rect = frame.getBoundingClientRect();
      const viewW = Math.max(320, Math.round(rect.width || 960));
      const viewH = Math.max(220, Math.round(rect.height || 564));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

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
      documentHiddenRef.current = document.hidden;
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

  return (
    <figure
      ref={frameRef}
      className="sw-seismic-frame sw-canvas-stage"
      role="img"
      aria-label="Maqueta isométrica 2.5D de resiliencia sísmica solar: vecindario residencial de nueve viviendas donde el hogar central con paneles solares y batería inteligente permanece iluminado durante un sismo y apagón nocturno"
      data-canvas-fallback={isFallback ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
    >
      <canvas
        ref={canvasRef}
        className="sw-seismic-canvas"
        aria-hidden="true"
      />
    </figure>
  );
}
