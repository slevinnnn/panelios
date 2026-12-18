import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOME_SOLUTIONS } from "@/lib/home-data";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";
import {
  HERO_MORPH_CLEAR_MS,
  HERO_MORPH_EASING,
  HERO_MORPH_EXPANDED_CLIP_PATH,
  HERO_MORPH_EXPAND_MS,
  HERO_MORPH_FOCAL_POSITION,
  HERO_MORPH_HANDOFF_FADE_MS,
  HERO_MORPH_MIN_OPACITY,
  HERO_MORPH_PREVIEW_RADIUS_PX,
  HERO_MORPH_ROW_RADIUS_PX,
  HERO_MORPH_SAFETY_MS,
  canStartHeroMorph,
  computeHeroMorphClipPath,
  isHeroMorphDestination,
  isValidViewportRect,
  resolveMorphOriginRect,
  shouldBeginHeroMorphHandoff,
  type ViewportRect,
} from "@/lib/hero-morph-logic";

describe("hero-morph-logic (Spec 012: T1)", () => {
  describe("unificación fotográfica en HOME_SOLUTIONS y encuadre CSS (RF-1, RF-2, RNF-2)", () => {
    it("deriva previewImageSrc de las 3 filas en HOME_SOLUTIONS exactamente desde SOLUTIONS_CATALOG[id].hero.slides[0].src", () => {
      expect(HOME_SOLUTIONS.items).toHaveLength(3);

      for (const item of HOME_SOLUTIONS.items) {
        const expectedHeroSlide0 = SOLUTIONS_CATALOG[item.id].hero.slides[0].src;
        expect(item.previewImageSrc).toBe(expectedHeroSlide0);

        const assetPath = path.resolve(
          process.cwd(),
          `public${item.previewImageSrc}`,
        );
        expect(fs.existsSync(assetPath)).toBe(true);
      }

      expect(
        HOME_SOLUTIONS.items.map((item) => ({
          id: item.id,
          previewImageSrc: item.previewImageSrc,
        })),
      ).toEqual([
        { id: "on-grid", previewImageSrc: "/assets/solutions/on-grid-1.jpg" },
        { id: "off-grid", previewImageSrc: "/assets/solutions/off-grid-1.jpg" },
        { id: "hibrido", previewImageSrc: "/assets/solutions/hibrido-1.jpg" },
      ]);
    });

    it("alinea object-position: center 48% en .home-solution-preview-img dentro de src/app/home.css (RF-2)", () => {
      const css = fs.readFileSync(
        path.resolve(process.cwd(), "src/app/home.css"),
        "utf-8",
      );
      const previewImgMatch = css.match(
        /\.home-solution-preview-img\s*\{([^}]*)\}/,
      );
      expect(previewImgMatch).not.toBeNull();
      expect(previewImgMatch![1]).toMatch(/object-fit:\s*cover/i);
      expect(previewImgMatch![1]).toMatch(/object-position:\s*center\s+48%/i);
    });
  });

  describe("constantes de ritmo, geometría y curva editorial (RF-4, RF-5, RF-6, RF-9, RNF-4)", () => {
    it("expone las constantes exactas aprobadas en Spec 012", () => {
      expect(HERO_MORPH_CLEAR_MS).toBe(200);
      expect(HERO_MORPH_EXPAND_MS).toBe(600);
      expect(HERO_MORPH_HANDOFF_FADE_MS).toBe(90);
      expect(HERO_MORPH_SAFETY_MS).toBe(6000);
      expect(HERO_MORPH_MIN_OPACITY).toBe(0.1);
      expect(HERO_MORPH_PREVIEW_RADIUS_PX).toBe(20);
      expect(HERO_MORPH_ROW_RADIUS_PX).toBe(20);
      expect(HERO_MORPH_EASING).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
      expect(HERO_MORPH_FOCAL_POSITION).toBe("center 48%");
      expect(HERO_MORPH_EXPANDED_CLIP_PATH).toBe(
        "inset(0px 0px 0px 0px round 0px)",
      );
    });
  });

  describe("isValidViewportRect (RF-3, CL-4)", () => {
    it("retorna true para rectángulos finitos positivos que intersectan el viewport", () => {
      expect(
        isValidViewportRect(
          { top: 120, left: 40, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(true);
      // Parcialmente fuera por arriba, pero intersecta el viewport
      expect(
        isValidViewportRect(
          { top: -20, left: 0, width: 320, height: 100 },
          360,
          640,
        ),
      ).toBe(true);
    });

    it("retorna false si rect es null, tiene dimensiones <= 0, valores no finitos o está fuera del viewport", () => {
      expect(isValidViewportRect(null, 1440, 900)).toBe(false);
      expect(
        isValidViewportRect(
          { top: 100, left: 100, width: 0, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: 100, left: 100, width: 148, height: -10 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: Number.NaN, left: 100, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: 100, left: 100, width: 148, height: 96 },
          0,
          900,
        ),
      ).toBe(false);
      // Completamente fuera del viewport (abajo / derecha / arriba / izquierda)
      expect(
        isValidViewportRect(
          { top: 900, left: 100, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: 100, left: 1440, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: -100, left: 100, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
      expect(
        isValidViewportRect(
          { top: 100, left: -148, width: 148, height: 96 },
          1440,
          900,
        ),
      ).toBe(false);
    });
  });

  describe("resolveMorphOriginRect (RF-3, CL-1, CL-2, CL-4)", () => {
    const previewRect: ViewportRect = {
      top: 320,
      left: 980,
      width: 148,
      height: 96,
    };
    const rowRect: ViewportRect = {
      top: 300,
      left: 140,
      width: 1160,
      height: 144,
    };

    it("elige la miniatura con radio 20px cuando está visible (opacity > 0.1, display != none, sin error) en escritorio", () => {
      const result = resolveMorphOriginRect({
        previewRect,
        previewOpacity: 1,
        previewDisplay: "block",
        previewFailed: false,
        rowRect,
        viewportWidth: 1440,
        viewportHeight: 900,
      });

      expect(result).toEqual({
        rect: previewRect,
        borderRadiusPx: 20,
        source: "preview",
      });
    });

    it("acepta miniatura apenas por sobre el umbral de opacidad (> 0.1)", () => {
      const result = resolveMorphOriginRect({
        previewRect,
        previewOpacity: 0.11,
        previewDisplay: "block",
        previewFailed: false,
        rowRect,
        viewportWidth: 1440,
        viewportHeight: 900,
      });

      expect(result).toEqual({
        rect: previewRect,
        borderRadiusPx: 20,
        source: "preview",
      });
    });

    it("hace fallback a la fila completa con radio 20px cuando la miniatura está oculta en móvil (display: none o width: 0) (CL-1)", () => {
      const mobileRow: ViewportRect = {
        top: 240,
        left: 16,
        width: 328,
        height: 132,
      };

      expect(
        resolveMorphOriginRect({
          previewRect: { top: 0, left: 0, width: 0, height: 0 },
          previewOpacity: 0,
          previewDisplay: "none",
          previewFailed: false,
          rowRect: mobileRow,
          viewportWidth: 360,
          viewportHeight: 640,
        }),
      ).toEqual({
        rect: mobileRow,
        borderRadiusPx: 20,
        source: "row",
      });
    });

    it("hace fallback a la fila completa en tableta/táctil >= 900px cuando la miniatura tiene opacidad <= 0.1 (RF-3, CL-1)", () => {
      expect(
        resolveMorphOriginRect({
          previewRect,
          previewOpacity: 0,
          previewDisplay: "block",
          previewFailed: false,
          rowRect,
          viewportWidth: 1024,
          viewportHeight: 768,
        }),
      ).toEqual({
        rect: rowRect,
        borderRadiusPx: 20,
        source: "row",
      });

      expect(
        resolveMorphOriginRect({
          previewRect,
          previewOpacity: 0.1,
          previewDisplay: "block",
          previewFailed: false,
          rowRect,
          viewportWidth: 1024,
          viewportHeight: 768,
        }),
      ).toEqual({
        rect: rowRect,
        borderRadiusPx: 20,
        source: "row",
      });
    });

    it("hace fallback a la fila completa cuando la miniatura falló al cargar (previewFailed: true) (CL-4)", () => {
      expect(
        resolveMorphOriginRect({
          previewRect,
          previewOpacity: 1,
          previewDisplay: "block",
          previewFailed: true,
          rowRect,
          viewportWidth: 1440,
          viewportHeight: 900,
        }),
      ).toEqual({
        rect: rowRect,
        borderRadiusPx: 20,
        source: "row",
      });
    });

    it("retorna null si tanto la miniatura como la fila son inválidas o están fuera del viewport (CL-4)", () => {
      expect(
        resolveMorphOriginRect({
          previewRect: null,
          previewOpacity: 0,
          previewDisplay: "none",
          previewFailed: false,
          rowRect: { top: 0, left: 0, width: 0, height: 0 },
          viewportWidth: 1440,
          viewportHeight: 900,
        }),
      ).toBeNull();

      expect(
        resolveMorphOriginRect({
          previewRect: { top: 1200, left: 100, width: 148, height: 96 },
          previewOpacity: 1,
          previewDisplay: "block",
          previewFailed: false,
          rowRect: { top: 1200, left: 100, width: 800, height: 140 },
          viewportWidth: 1440,
          viewportHeight: 900,
        }),
      ).toBeNull();
    });
  });

  describe("computeHeroMorphClipPath (RF-5, RNF-1, CL-7)", () => {
    it("calcula inset(top right bottom left round radius) exacto para un rectángulo interior", () => {
      const clipPath = computeHeroMorphClipPath(
        { top: 320, left: 980, width: 148, height: 96 },
        1440,
        900,
        20,
      );
      expect(clipPath).toBe("inset(320.00px 312.00px 484.00px 980.00px round 20px)");
    });

    it("clampa coordenadas que sobresalen del viewport y nunca produce insets o radios negativos", () => {
      const clipPath = computeHeroMorphClipPath(
        { top: -30, left: -20, width: 420, height: 700 },
        360,
        640,
        -4,
      );
      expect(clipPath).toBe("inset(0.00px 0.00px 0.00px 0.00px round 0px)");
    });
  });

  describe("isHeroMorphDestination", () => {
    it("acepta únicamente las tres rutas dedicadas de soluciones", () => {
      expect(isHeroMorphDestination("/soluciones/on-grid")).toBe(true);
      expect(isHeroMorphDestination("/soluciones/off-grid")).toBe(true);
      expect(isHeroMorphDestination("/soluciones/hibrido")).toBe(true);
      expect(isHeroMorphDestination("/soluciones/on-grid/")).toBe(true);

      expect(isHeroMorphDestination("/")).toBe(false);
      expect(isHeroMorphDestination("/soluciones")).toBe(false);
      expect(isHeroMorphDestination("/cotizador")).toBe(false);
      expect(isHeroMorphDestination("/soluciones/otra")).toBe(false);
      expect(isHeroMorphDestination("")).toBe(false);
    });
  });

  describe("canStartHeroMorph (RF-12, CL-3, CL-4)", () => {
    const validOrigin = {
      rect: { top: 320, left: 980, width: 148, height: 96 },
      borderRadiusPx: 20,
      source: "preview" as const,
    };

    it("retorna true solo cuando fase es idle, sin movimiento reducido, destino válido y origen válido", () => {
      expect(
        canStartHeroMorph({
          activePhase: "idle",
          prefersReducedMotion: false,
          destinationPathname: "/soluciones/on-grid",
          origin: validOrigin,
        }),
      ).toBe(true);
    });

    it("bloquea re-entrada si ya hay un Hero Morph en curso (CL-3)", () => {
      expect(
        canStartHeroMorph({
          activePhase: "expanding",
          prefersReducedMotion: false,
          destinationPathname: "/soluciones/off-grid",
          origin: validOrigin,
        }),
      ).toBe(false);

      expect(
        canStartHeroMorph({
          activePhase: "handoff",
          prefersReducedMotion: false,
          destinationPathname: "/soluciones/hibrido",
          origin: validOrigin,
        }),
      ).toBe(false);
    });

    it("omite Hero Morph cuando prefers-reduced-motion está activo (RF-12)", () => {
      expect(
        canStartHeroMorph({
          activePhase: "idle",
          prefersReducedMotion: true,
          destinationPathname: "/soluciones/on-grid",
          origin: validOrigin,
        }),
      ).toBe(false);
    });

    it("retorna false para destinos no válidos u origen nulo (CL-4)", () => {
      expect(
        canStartHeroMorph({
          activePhase: "idle",
          prefersReducedMotion: false,
          destinationPathname: "/cotizador",
          origin: validOrigin,
        }),
      ).toBe(false);

      expect(
        canStartHeroMorph({
          activePhase: "idle",
          prefersReducedMotion: false,
          destinationPathname: "/soluciones/on-grid",
          origin: null,
        }),
      ).toBe(false);
    });
  });

  describe("shouldBeginHeroMorphHandoff (RF-6, RF-7, RF-9)", () => {
    it("retorna true únicamente en fase expanding cuando expansión y ruta están completas", () => {
      expect(
        shouldBeginHeroMorphHandoff({
          phase: "expanding",
          expansionComplete: true,
          routeResolved: true,
        }),
      ).toBe(true);
    });

    it("retorna false si la ruta resolvió rápido pero la expansión aún no termina (RF-7)", () => {
      expect(
        shouldBeginHeroMorphHandoff({
          phase: "expanding",
          expansionComplete: false,
          routeResolved: true,
        }),
      ).toBe(false);
    });

    it("retorna false si la expansión terminó pero la ruta aún no resuelve (conexión lenta, RF-9)", () => {
      expect(
        shouldBeginHeroMorphHandoff({
          phase: "expanding",
          expansionComplete: true,
          routeResolved: false,
        }),
      ).toBe(false);
    });

    it("retorna false fuera de la fase expanding", () => {
      expect(
        shouldBeginHeroMorphHandoff({
          phase: "idle",
          expansionComplete: true,
          routeResolved: true,
        }),
      ).toBe(false);

      expect(
        shouldBeginHeroMorphHandoff({
          phase: "handoff",
          expansionComplete: true,
          routeResolved: true,
        }),
      ).toBe(false);
    });
  });
});
