import { describe, expect, it, vi } from "vitest";
import {
  ISO_X,
  ISO_Y,
  createHouseAnimState,
  renderHouseOn,
  resizeCanvas,
  syncEquipmentDifferential,
  syncPanelsDifferential,
  triggerRoofInstall,
  type HouseRenderConfig,
} from "@/lib/cotizador-canvas";
import { MAX_PANELS, type RoofType } from "@/lib/cotizador-logic";

interface MockCtxRecord {
  ctx: CanvasRenderingContext2D;
  fillStyles: string[];
  strokeStyles: string[];
  filters: string[];
  lineDashes: number[][];
  lineCaps: CanvasLineCap[];
  clearRect: ReturnType<typeof vi.fn>;
  setTransform: ReturnType<typeof vi.fn>;
  quadraticCurveTo: ReturnType<typeof vi.fn>;
  arc: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  stroke: ReturnType<typeof vi.fn>;
}

function createMock2DContext(): MockCtxRecord {
  const fillStyles: string[] = [];
  const strokeStyles: string[] = [];
  const filters: string[] = [];
  const lineDashes: number[][] = [];
  const lineCaps: CanvasLineCap[] = [];

  let currentFillStyle = "";
  let currentStrokeStyle = "";
  let currentFilter = "none";
  let currentLineCap: CanvasLineCap = "butt";

  const clearRect = vi.fn();
  const setTransform = vi.fn();
  const quadraticCurveTo = vi.fn();
  const arc = vi.fn();
  const fill = vi.fn(() => {
    fillStyles.push(currentFillStyle);
  });
  const stroke = vi.fn(() => {
    strokeStyles.push(currentStrokeStyle);
  });

  const ctxObj = {
    clearRect,
    setTransform,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo,
    arc,
    fill,
    stroke,
    setLineDash: vi.fn((dash: number[]) => {
      lineDashes.push([...dash]);
    }),
    lineWidth: 1,
    get fillStyle() {
      return currentFillStyle;
    },
    set fillStyle(val: string) {
      currentFillStyle = val;
    },
    get strokeStyle() {
      return currentStrokeStyle;
    },
    set strokeStyle(val: string) {
      currentStrokeStyle = val;
    },
    get filter() {
      return currentFilter;
    },
    set filter(val: string) {
      currentFilter = val;
      filters.push(val);
    },
    get lineCap() {
      return currentLineCap;
    },
    set lineCap(val: CanvasLineCap) {
      currentLineCap = val;
      lineCaps.push(val);
    },
  };

  return {
    ctx: ctxObj as unknown as CanvasRenderingContext2D,
    fillStyles,
    strokeStyles,
    filters,
    lineDashes,
    lineCaps,
    clearRect,
    setTransform,
    quadraticCurveTo,
    arc,
    fill,
    stroke,
  };
}

function createMockCanvas(
  ctx: CanvasRenderingContext2D | null,
  parentRect?: { width: number; height: number }
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getContext").mockReturnValue(ctx);
  if (parentRect) {
    const parent = document.createElement("div");
    parent.getBoundingClientRect = () =>
      ({
        width: parentRect.width,
        height: parentRect.height,
        top: 0,
        left: 0,
        right: parentRect.width,
        bottom: parentRect.height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    parent.appendChild(canvas);
  }
  return canvas;
}

describe("cotizador-canvas — estado inicial y proyección isométrica", () => {
  it("exporta constantes de proyección ISO_X = 0.866 e ISO_Y = 0.46", () => {
    expect(ISO_X).toBe(0.866);
    expect(ISO_Y).toBe(0.46);
  });

  it("createHouseAnimState inicializa 20 panelTracks, inversor, 3 baterías y roofInstallStart = -999", () => {
    const anim = createHouseAnimState();

    expect(anim.roofInstallStart).toBe(-999);
    expect(anim.displayedPanelCount).toBe(0);
    expect(anim.panelTracks).toHaveLength(MAX_PANELS);
    anim.panelTracks.forEach((tr, i) => {
      expect(tr).toEqual({
        progress: 0,
        target: 0,
        startTime: 0,
        delay: 0,
        duration: 0.72 + (i % 4) * 0.08,
        fromVal: 0,
      });
    });
    expect(anim.inverterTrack).toEqual({
      progress: 0,
      target: 0,
      startTime: 0,
      fromVal: 0,
    });
    expect(anim.batteryTracks).toHaveLength(3);
    anim.batteryTracks.forEach((bt) => {
      expect(bt).toEqual({
        progress: 0,
        target: 0,
        startTime: 0,
        fromVal: 0,
        delay: 0,
      });
    });
  });

  it("triggerRoofInstall registra roofInstallStart con el nowSec provisto", () => {
    const anim = createHouseAnimState();
    triggerRoofInstall(anim, 12.5);
    expect(anim.roofInstallStart).toBe(12.5);
  });
});

describe("cotizador-canvas — syncPanelsDifferential (RF-5, CL-6)", () => {
  it("sube de 0 a 4 paneles con orden Fisher-Yates determinista y retardos rank * 0.14", () => {
    const anim = createHouseAnimState();
    // Con randomFn = () => 0.9999, Fisher-Yates deja el orden [0, 1, 2, 3] intacto
    syncPanelsDifferential(anim, 4, 10, () => 0.9999);

    expect(anim.displayedPanelCount).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(anim.panelTracks[i].target).toBe(1);
      expect(anim.panelTracks[i].fromVal).toBe(0);
      expect(anim.panelTracks[i].startTime).toBe(10);
      expect(anim.panelTracks[i].delay).toBeCloseTo(i * 0.14, 6);
    }
    for (let i = 4; i < MAX_PANELS; i++) {
      expect(anim.panelTracks[i].target).toBe(0);
      expect(anim.panelTracks[i].startTime).toBe(0);
    }
  });

  it("desordena con Fisher-Yates reproducible cuando randomFn varía", () => {
    const anim = createHouseAnimState();
    // Con randomFn = () => 0, cada swap intercambia índice i con 0: [0,1,2,3] -> [1,2,3,0]
    syncPanelsDifferential(anim, 4, 5, () => 0);

    expect(anim.panelTracks[1].delay).toBeCloseTo(0, 6);
    expect(anim.panelTracks[2].delay).toBeCloseTo(0.14, 6);
    expect(anim.panelTracks[3].delay).toBeCloseTo(0.28, 6);
    expect(anim.panelTracks[0].delay).toBeCloseTo(0.42, 6);
  });

  it("al subir de 4 a 8 paneles NO reinicia los 4 ya instalados y solo anima pistas 4..7", () => {
    const anim = createHouseAnimState();
    syncPanelsDifferential(anim, 4, 10, () => 0.9999);
    // Simulamos que los primeros 4 ya completaron su descenso
    for (let i = 0; i < 4; i++) {
      anim.panelTracks[i].progress = 1;
    }

    syncPanelsDifferential(anim, 8, 25, () => 0.9999);

    expect(anim.displayedPanelCount).toBe(8);
    // Los 4 existentes permanecen intactos
    for (let i = 0; i < 4; i++) {
      expect(anim.panelTracks[i].progress).toBe(1);
      expect(anim.panelTracks[i].target).toBe(1);
      expect(anim.panelTracks[i].startTime).toBe(10);
      expect(anim.panelTracks[i].fromVal).toBe(0);
    }
    // Solo los nuevos (4..7) inician transición desde nowSec = 25
    for (let i = 4; i < 8; i++) {
      expect(anim.panelTracks[i].target).toBe(1);
      expect(anim.panelTracks[i].fromVal).toBe(0);
      expect(anim.panelTracks[i].startTime).toBe(25);
      expect(anim.panelTracks[i].delay).toBeCloseTo((i - 4) * 0.14, 6);
    }
  });

  it("al bajar de 8 a 5 paneles conserva intactos 0..4 y retrae solo 5..7 con retardo rank * 0.09", () => {
    const anim = createHouseAnimState();
    syncPanelsDifferential(anim, 8, 10, () => 0.9999);
    for (let i = 0; i < 8; i++) {
      anim.panelTracks[i].progress = i === 6 ? 0.65 : 1;
    }

    syncPanelsDifferential(anim, 5, 30, () => 0.9999);

    expect(anim.displayedPanelCount).toBe(5);
    for (let i = 0; i < 5; i++) {
      expect(anim.panelTracks[i].target).toBe(1);
      expect(anim.panelTracks[i].progress).toBe(1);
      expect(anim.panelTracks[i].startTime).toBe(10);
    }
    expect(anim.panelTracks[5]).toMatchObject({
      target: 0,
      fromVal: 1,
      startTime: 30,
      delay: 0,
    });
    expect(anim.panelTracks[6].target).toBe(0);
    expect(anim.panelTracks[6].fromVal).toBe(0.65);
    expect(anim.panelTracks[6].startTime).toBe(30);
    expect(anim.panelTracks[6].delay).toBeCloseTo(0.09, 6);
    expect(anim.panelTracks[7].target).toBe(0);
    expect(anim.panelTracks[7].fromVal).toBe(1);
    expect(anim.panelTracks[7].startTime).toBe(30);
    expect(anim.panelTracks[7].delay).toBeCloseTo(0.18, 6);
  });

  it("acota el número de paneles al rango [0, 20] (CL-6)", () => {
    const anim = createHouseAnimState();
    syncPanelsDifferential(anim, 35, 1, () => 0.9999);
    expect(anim.displayedPanelCount).toBe(20);
    expect(anim.panelTracks.every((tr) => tr.target === 1)).toBe(true);

    syncPanelsDifferential(anim, -4, 2, () => 0.9999);
    expect(anim.displayedPanelCount).toBe(0);
    expect(anim.panelTracks.every((tr) => tr.target === 0)).toBe(true);
  });
});

describe("cotizador-canvas — syncEquipmentDifferential (RF-5)", () => {
  it("al pasar de On-Grid a Híbrido NO reinicia el inversor y agrega baterías con retardo 0.14s", () => {
    const anim = createHouseAnimState();

    // Paso 1: On-Grid (inversor sí, 0 baterías)
    syncEquipmentDifferential(anim, true, 0, 5);
    expect(anim.inverterTrack).toEqual({
      progress: 0,
      target: 1,
      startTime: 5,
      fromVal: 0,
    });
    expect(anim.batteryTracks.every((bt) => bt.target === 0)).toBe(true);

    // El inversor ya terminó de instalarse
    anim.inverterTrack.progress = 1;

    // Paso 2: Híbrido con 2 baterías
    syncEquipmentDifferential(anim, true, 2, 12);
    expect(anim.inverterTrack).toEqual({
      progress: 1,
      target: 1,
      startTime: 5,
      fromVal: 0,
    });
    expect(anim.batteryTracks[0]).toMatchObject({
      target: 1,
      startTime: 12,
      fromVal: 0,
      delay: 0,
    });
    expect(anim.batteryTracks[1].target).toBe(1);
    expect(anim.batteryTracks[1].startTime).toBe(12);
    expect(anim.batteryTracks[1].delay).toBeCloseTo(0.14, 6);
    expect(anim.batteryTracks[2].target).toBe(0);
  });

  it("acota los módulos de batería dibujados en muro a un máximo de 3 y retrae diferencialmente con 0.10s", () => {
    const anim = createHouseAnimState();
    syncEquipmentDifferential(anim, true, 5, 2);

    expect(anim.batteryTracks.every((bt) => bt.target === 1)).toBe(true);
    expect(anim.batteryTracks[0].delay).toBeCloseTo(0, 6);
    expect(anim.batteryTracks[1].delay).toBeCloseTo(0.14, 6);
    expect(anim.batteryTracks[2].delay).toBeCloseTo(0.28, 6);

    anim.batteryTracks.forEach((bt) => {
      bt.progress = 1;
    });

    // Bajar de 3 baterías a 1: batería 0 queda intacta, 1 y 2 se retraen con 0 y 0.10
    syncEquipmentDifferential(anim, true, 1, 9);
    expect(anim.batteryTracks[0].target).toBe(1);
    expect(anim.batteryTracks[0].startTime).toBe(2);
    expect(anim.batteryTracks[1]).toMatchObject({
      target: 0,
      fromVal: 1,
      startTime: 9,
      delay: 0,
    });
    expect(anim.batteryTracks[2].target).toBe(0);
    expect(anim.batteryTracks[2].fromVal).toBe(1);
    expect(anim.batteryTracks[2].startTime).toBe(9);
    expect(anim.batteryTracks[2].delay).toBeCloseTo(0.1, 6);
  });

  it("retrae el inversor preservando su progreso actual si hasSystem pasa a false", () => {
    const anim = createHouseAnimState();
    syncEquipmentDifferential(anim, true, 0, 1);
    anim.inverterTrack.progress = 0.7;

    syncEquipmentDifferential(anim, false, 0, 3);
    expect(anim.inverterTrack).toEqual({
      progress: 0.7,
      target: 0,
      startTime: 3,
      fromVal: 0.7,
    });
  });
});

describe("cotizador-canvas — resizeCanvas (RF-5, RNF-4)", () => {
  it("devuelve null de forma segura si el canvas es null, no tiene padre, es < 10px o getContext('2d') es null", () => {
    expect(resizeCanvas(null, 2)).toBeNull();

    const orphan = createMockCanvas(createMock2DContext().ctx);
    expect(resizeCanvas(orphan, 2)).toBeNull();

    const tiny = createMockCanvas(createMock2DContext().ctx, {
      width: 8,
      height: 100,
    });
    expect(resizeCanvas(tiny, 2)).toBeNull();

    const noCtx = createMockCanvas(null, { width: 500, height: 400 });
    expect(resizeCanvas(noCtx, 2)).toBeNull();
  });

  it("ajusta width/height con DPR acotado a <= 2, llama setTransform y retorna { w, h }", () => {
    const rec = createMock2DContext();
    const canvas = createMockCanvas(rec.ctx, { width: 512.7, height: 400.4 });

    const size = resizeCanvas(canvas, 3);

    expect(size).toEqual({ w: 512.7, h: 400.4 });
    expect(canvas.width).toBe(Math.floor(512.7 * 2));
    expect(canvas.height).toBe(Math.floor(400.4 * 2));
    expect(rec.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
  });
});

describe("cotizador-canvas — renderHouseOn (RF-5, RNF-4, CL-6)", () => {
  const baseConfig: HouseRenderConfig = {
    roof: null,
    isFullBlack: false,
    blackRoofApplied: false,
  };

  it("degrada silenciosamente cuando el canvas es null, size.w < 20 o getContext('2d') retorna null", () => {
    const anim = createHouseAnimState();

    expect(() =>
      renderHouseOn(null, { w: 500, h: 400 }, 1, baseConfig, anim)
    ).not.toThrow();

    const rec = createMock2DContext();
    const canvas = createMockCanvas(rec.ctx);
    renderHouseOn(canvas, { w: 19, h: 400 }, 1, baseConfig, anim);
    expect(rec.clearRect).not.toHaveBeenCalled();

    const noCtxCanvas = createMockCanvas(null);
    expect(() =>
      renderHouseOn(noCtxCanvas, { w: 500, h: 400 }, 1, baseConfig, anim)
    ).not.toThrow();
  });

  it("dibuja la casa base con sombra blur(12px), jardín #d8e4dc, puerta #8c6244 y ventana #bae6fd", () => {
    const rec = createMock2DContext();
    const canvas = createMockCanvas(rec.ctx);
    const anim = createHouseAnimState();

    renderHouseOn(canvas, { w: 500, h: 450 }, 1, baseConfig, anim);

    expect(rec.clearRect).toHaveBeenCalledWith(0, 0, 500, 450);
    expect(rec.filters).toContain("blur(12px)");
    expect(rec.fillStyles).toContain("#d8e4dc");
    expect(rec.fillStyles).toContain("#f1f5f9");
    expect(rec.fillStyles).toContain("#8c6244");
    expect(rec.fillStyles).toContain("#bae6fd");
  });

  it.each<{
    roof: RoofType;
    blackRoofApplied: boolean;
    expectedFront: string;
    expectsCurves?: boolean;
  }>([
    {
      roof: "teja-chilena",
      blackRoofApplied: false,
      expectedFront: "#b9542b",
      expectsCurves: true,
    },
    {
      roof: "teja-asfaltica",
      blackRoofApplied: false,
      expectedFront: "#3f4754",
    },
    {
      roof: "teja-asfaltica",
      blackRoofApplied: true,
      expectedFront: "#181c24",
    },
    {
      roof: "zinc",
      blackRoofApplied: false,
      expectedFront: "#94a3b8",
    },
    {
      roof: "zinc",
      blackRoofApplied: true,
      expectedFront: "#202630",
    },
    {
      roof: "pizarreno",
      blackRoofApplied: false,
      expectedFront: "#6b7280",
    },
    {
      roof: "teja-cemento",
      blackRoofApplied: false,
      expectedFront: "#57534e",
    },
    {
      roof: "teja-cemento",
      blackRoofApplied: true,
      expectedFront: "#1c1f26",
    },
    {
      roof: "losa-cemento",
      blackRoofApplied: false,
      expectedFront: "#cbd5e1",
    },
  ])(
    "renderiza el techo $roof (blackRoofApplied=$blackRoofApplied) con su paleta y textura exacta",
    ({ roof, blackRoofApplied, expectedFront, expectsCurves }) => {
      const rec = createMock2DContext();
      const canvas = createMockCanvas(rec.ctx);
      const anim = createHouseAnimState();

      renderHouseOn(
        canvas,
        { w: 500, h: 450 },
        10,
        { roof, isFullBlack: blackRoofApplied, blackRoofApplied },
        anim
      );

      expect(rec.fillStyles).toContain(expectedFront);
      if (expectsCurves) {
        // 7 filas x 14 columnas = 98 curvas cuadráticas de teja chilena
        expect(rec.quadraticCurveTo).toHaveBeenCalledTimes(7 * 14);
      }
    }
  );

  it("dibuja 3 líneas guía punteadas [4, 4] durante el descenso del techo y las oculta al asentarse", () => {
    const recDuring = createMock2DContext();
    const canvasDuring = createMockCanvas(recDuring.ctx);
    const anim = createHouseAnimState();
    triggerRoofInstall(anim, 10);

    // En t = 10.2 (roofElapsed = 0.2 < 0.85 -> roofDropZ > 1.5)
    renderHouseOn(
      canvasDuring,
      { w: 500, h: 450 },
      10.2,
      { roof: "teja-chilena", isFullBlack: false, blackRoofApplied: false },
      anim
    );
    expect(recDuring.lineDashes).toContainEqual([4, 4]);

    // En t = 11.0 (roofElapsed = 1.0 >= 0.85 -> roofDropZ = 0)
    const recAfter = createMock2DContext();
    const canvasAfter = createMockCanvas(recAfter.ctx);
    renderHouseOn(
      canvasAfter,
      { w: 500, h: 450 },
      11.0,
      { roof: "teja-chilena", isFullBlack: false, blackRoofApplied: false },
      anim
    );
    expect(recAfter.lineDashes).not.toContainEqual([4, 4]);
  });

  it("avanza y dibuja inversor con LED #10b981 y baterías murales con barra LED #10b981", () => {
    const rec = createMock2DContext();
    const canvas = createMockCanvas(rec.ctx);
    const anim = createHouseAnimState();

    syncEquipmentDifferential(anim, true, 2, 10);
    // Después de 1 segundo (10 + 1.0 = 11.0) inversor y las 2 baterías alcanzaron progress = 1
    renderHouseOn(
      canvas,
      { w: 500, h: 450 },
      11.0,
      { roof: "zinc", isFullBlack: false, blackRoofApplied: false },
      anim
    );

    expect(anim.inverterTrack.progress).toBe(1);
    expect(anim.batteryTracks[0].progress).toBe(1);
    expect(anim.batteryTracks[1].progress).toBe(1);
    expect(anim.batteryTracks[2].progress).toBe(0);

    // Inversor oscuro + LED circular verde #10b981
    expect(rec.fillStyles).toContain("#334155");
    expect(rec.fillStyles).toContain("#10b981");
    expect(rec.arc).toHaveBeenCalledTimes(1);

    // 2 baterías blancas murales + 2 barras LED verdes con lineCap round
    expect(rec.fillStyles).toContain("#ffffff");
    expect(rec.strokeStyles).toContain("#10b981");
    expect(rec.lineCaps).toContain("round");
  });

  it("dibuja hilos guía [3, 3] mientras los paneles descienden y cambia paleta Tier 1 vs Full Black en 1 y 2 filas (techo inclinado y losa plana)", () => {
    const anim = createHouseAnimState();
    syncPanelsDifferential(anim, 8, 10, () => 0.9999);

    // Mid-flight en t = 10.3: primeros paneles tienen 0.01 < localT < 0.99 -> hilos [3, 3]
    const recMid = createMock2DContext();
    renderHouseOn(
      createMockCanvas(recMid.ctx),
      { w: 500, h: 450 },
      10.3,
      { roof: "teja-asfaltica", isFullBlack: false, blackRoofApplied: false },
      anim
    );
    expect(recMid.lineDashes).toContainEqual([3, 3]);
    expect(recMid.fillStyles).toContain("#12325c");
    expect(recMid.strokeStyles).toContain("#e2e8f0");

    // Todos los paneles asentados en t = 15.0 + modo Full Black sobre losa-cemento (2 filas)
    const recSeated = createMock2DContext();
    renderHouseOn(
      createMockCanvas(recSeated.ctx),
      { w: 500, h: 450 },
      15.0,
      { roof: "losa-cemento", isFullBlack: true, blackRoofApplied: false },
      anim
    );
    for (let i = 0; i < 8; i++) {
      expect(anim.panelTracks[i].progress).toBe(1);
    }
    expect(recSeated.lineDashes).not.toContainEqual([3, 3]);
    expect(recSeated.fillStyles).toContain("#0b101b");
    expect(recSeated.strokeStyles).toContain("#273043");
  });
});
