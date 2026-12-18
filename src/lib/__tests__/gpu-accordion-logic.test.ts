import { describe, expect, it } from "vitest";
import {
  GPU_ACCORDION_DESKTOP_MIN_PX,
  GPU_ACCORDION_DETAILS_ENTER_DELAY_MS,
  GPU_ACCORDION_DETAILS_ENTER_MS,
  GPU_ACCORDION_DETAILS_EXIT_MS,
  GPU_ACCORDION_DURATION_MS,
  GPU_ACCORDION_EASING,
  SOLUTIONS_ACCORDION_CONFIG,
  TECNOLOGIAS_ACCORDION_CONFIG,
  computeAccordionSlot,
  computeAccordionSlotGeometryPx,
  computeAccordionSlots,
  formatLinearCalc,
  getAccordionSlotCssVars,
  parseClipPathInsetPx,
  resolveAccordionExpandedIndex,
  resolveVisibleAccordionSlotRect,
  type GpuAccordionConfig,
} from "@/lib/gpu-accordion-logic";
import type { ViewportRect } from "@/lib/hero-morph-logic";

function evalLinearCalcPx(expr: string, containerWidth: number): number {
  const parsed = parseClipPathInsetPx(
    `inset(0px 0px 0px ${expr})`,
    containerWidth,
    500,
  );
  if (parsed === null) {
    throw new Error(`No se pudo evaluar la expresión CSS: ${expr}`);
  }
  return parsed.leftPx;
}

describe("gpu-accordion-logic (Spec 016: T1)", () => {
  describe("constantes de ritmo, umbral y configuraciones inmutables (RF-4, RF-9, RF-11)", () => {
    it("expone las constantes exactas aprobadas en Spec 016 y plan.md", () => {
      expect(GPU_ACCORDION_DESKTOP_MIN_PX).toBe(900);
      expect(GPU_ACCORDION_DURATION_MS).toBe(950);
      expect(GPU_ACCORDION_EASING).toBe("cubic-bezier(0.22, 1, 0.36, 1)");
      expect(GPU_ACCORDION_DETAILS_ENTER_DELAY_MS).toBe(150);
      expect(GPU_ACCORDION_DETAILS_ENTER_MS).toBe(720);
      expect(GPU_ACCORDION_DETAILS_EXIT_MS).toBe(360);

      expect(SOLUTIONS_ACCORDION_CONFIG).toEqual({
        count: 3,
        gapPx: 14,
        borderRadiusPx: 20,
        expandedWeight: 1.85,
        compressedWeight: 0.78,
      });

      expect(TECNOLOGIAS_ACCORDION_CONFIG).toEqual({
        count: 4,
        gapPx: 12,
        borderRadiusPx: 18,
        expandedWeight: 2.35,
        compressedWeight: 0.76,
      });
    });
  });

  describe("proporciones exactas de 3 ranuras (#soluciones) y 4 ranuras (/tecnologias) (RF-1, RF-9, RF-11)", () => {
    it("calcula el estado de reposo igualitario en #soluciones (3 ranuras, 14 px brecha, 20 px radio)", () => {
      const slots = computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, null);
      expect(slots).toHaveLength(3);

      const sumShares = slots.reduce((acc, slot) => acc + slot.widthShare, 0);
      expect(sumShares).toBeCloseTo(1, 10);

      for (const [index, slot] of slots.entries()) {
        expect(slot.index).toBe(index);
        expect(slot.isExpanded).toBe(false);
        expect(slot.isCompressed).toBe(false);
        expect(slot.widthShare).toBeCloseTo(1 / 3, 10);
        expect(slot.leftShare + slot.widthShare + slot.rightShare).toBeCloseTo(
          1,
          10,
        );
      }

      expect(slots[0].leftPct).toBe(0);
      expect(slots[0].leftPx).toBe(0);
      expect(slots[2].rightPct).toBe(0);
      expect(slots[2].rightPx).toBe(0);

      // Verificación en píxeles reales para distintos anchos de escenario
      for (const stageWidth of [900, 1120, 1440]) {
        const usableWidth = stageWidth - 2 * 14;
        const geoms = slots.map((_, i) =>
          computeAccordionSlotGeometryPx(
            SOLUTIONS_ACCORDION_CONFIG,
            i,
            null,
            stageWidth,
          ),
        );

        for (const geom of geoms) {
          expect(geom.widthPx).toBeCloseTo(usableWidth / 3, 8);
        }
        expect(geoms[0].leftPx).toBeCloseTo(0, 8);
        expect(geoms[2].rightPx).toBeCloseTo(0, 8);
        expect(geoms[1].leftPx - (geoms[0].leftPx + geoms[0].widthPx)).toBeCloseTo(
          14,
          8,
        );
        expect(geoms[2].leftPx - (geoms[1].leftPx + geoms[1].widthPx)).toBeCloseTo(
          14,
          8,
        );
      }
    });

    it("calcula cada índice expandido en #soluciones (54.25% activa / 22.875% vecinas)", () => {
      const totalWeight = 1.85 + 2 * 0.78; // 3.41
      const expectedExpandedShare = 1.85 / totalWeight;
      const expectedCompressedShare = 0.78 / totalWeight;

      for (let expandedIndex = 0; expandedIndex < 3; expandedIndex += 1) {
        const slots = computeAccordionSlots(
          SOLUTIONS_ACCORDION_CONFIG,
          expandedIndex,
        );
        const sumShares = slots.reduce((acc, slot) => acc + slot.widthShare, 0);
        expect(sumShares).toBeCloseTo(1, 10);

        for (const [index, slot] of slots.entries()) {
          if (index === expandedIndex) {
            expect(slot.isExpanded).toBe(true);
            expect(slot.isCompressed).toBe(false);
            expect(slot.widthShare).toBeCloseTo(expectedExpandedShare, 10);
            expect(slot.widthShare * 100).toBeCloseTo(54.2522, 3);
          } else {
            expect(slot.isExpanded).toBe(false);
            expect(slot.isCompressed).toBe(true);
            expect(slot.widthShare).toBeCloseTo(expectedCompressedShare, 10);
            expect(slot.widthShare * 100).toBeCloseTo(22.8739, 3);
          }
        }

        const geoms = slots.map((_, i) =>
          computeAccordionSlotGeometryPx(
            SOLUTIONS_ACCORDION_CONFIG,
            i,
            expandedIndex,
            1280,
          ),
        );
        expect(geoms[1].leftPx - (geoms[0].leftPx + geoms[0].widthPx)).toBeCloseTo(
          14,
          8,
        );
        expect(geoms[2].leftPx - (geoms[1].leftPx + geoms[1].widthPx)).toBeCloseTo(
          14,
          8,
        );
        expect(
          geoms.reduce((acc, g) => acc + g.widthPx, 0) + 28,
        ).toBeCloseTo(1280, 8);
      }
    });

    it("calcula reposo y cada índice expandido en /tecnologias (4 ranuras, 12 px brecha, 18 px radio)", () => {
      const restSlots = computeAccordionSlots(
        TECNOLOGIAS_ACCORDION_CONFIG,
        null,
      );
      expect(restSlots).toHaveLength(4);
      for (const slot of restSlots) {
        expect(slot.widthShare).toBeCloseTo(0.25, 10);
        expect(slot.isExpanded).toBe(false);
        expect(slot.isCompressed).toBe(false);
      }

      const totalWeight = 2.35 + 3 * 0.76; // 4.63
      const expectedExpandedShare = 2.35 / totalWeight;
      const expectedCompressedShare = 0.76 / totalWeight;

      for (let expandedIndex = 0; expandedIndex < 4; expandedIndex += 1) {
        const slots = computeAccordionSlots(
          TECNOLOGIAS_ACCORDION_CONFIG,
          expandedIndex,
        );
        expect(
          slots.reduce((acc, slot) => acc + slot.widthShare, 0),
        ).toBeCloseTo(1, 10);

        for (const [index, slot] of slots.entries()) {
          if (index === expandedIndex) {
            expect(slot.isExpanded).toBe(true);
            expect(slot.isCompressed).toBe(false);
            expect(slot.widthShare).toBeCloseTo(expectedExpandedShare, 10);
            expect(slot.widthShare * 100).toBeCloseTo(50.7559, 3);
          } else {
            expect(slot.isExpanded).toBe(false);
            expect(slot.isCompressed).toBe(true);
            expect(slot.widthShare).toBeCloseTo(expectedCompressedShare, 10);
            expect(slot.widthShare * 100).toBeCloseTo(16.4147, 3);
          }
        }

        for (const stageWidth of [900, 1200, 1440]) {
          const geoms = slots.map((_, i) =>
            computeAccordionSlotGeometryPx(
              TECNOLOGIAS_ACCORDION_CONFIG,
              i,
              expandedIndex,
              stageWidth,
            ),
          );
          expect(geoms[0].leftPx).toBeCloseTo(0, 8);
          expect(geoms[3].rightPx).toBeCloseTo(0, 8);
          for (let i = 0; i < 3; i += 1) {
            const gap =
              geoms[i + 1].leftPx - (geoms[i].leftPx + geoms[i].widthPx);
            expect(gap).toBeCloseTo(12, 8);
          }
          expect(
            geoms.reduce((acc, g) => acc + g.widthPx, 0) + 36,
          ).toBeCloseTo(stageWidth, 8);
        }
      }
    });

    it("degrada índices fuera de rango al estado de reposo sin lanzar errores", () => {
      const rest = computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, null);
      expect(computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, -1)).toEqual(
        rest,
      );
      expect(computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, 3)).toEqual(
        rest,
      );
      expect(computeAccordionSlots(SOLUTIONS_ACCORDION_CONFIG, Number.NaN)).toEqual(
        rest,
      );
      expect(computeAccordionSlot(SOLUTIONS_ACCORDION_CONFIG, 1, null)).toEqual(
        rest[1],
      );
    });
  });

  describe("invariante de brecha constante en todo fotograma intermedio t ∈ [0, 1] (RF-1, RF-3, RF-4, CL-1)", () => {
    const cases: ReadonlyArray<{
      readonly label: string;
      readonly config: GpuAccordionConfig;
      readonly transitions: ReadonlyArray<readonly [number | null, number | null]>;
    }> = [
      {
        label: "#soluciones (3 ranuras, brecha 14 px)",
        config: SOLUTIONS_ACCORDION_CONFIG,
        transitions: [
          [null, 0],
          [null, 1],
          [null, 2],
          [0, 1],
          [0, 2],
          [1, 2],
          [2, 0],
          [1, null],
        ],
      },
      {
        label: "/tecnologias (4 ranuras, brecha 12 px)",
        config: TECNOLOGIAS_ACCORDION_CONFIG,
        transitions: [
          [null, 0],
          [null, 1],
          [null, 2],
          [null, 3],
          [0, 1],
          [0, 3],
          [1, 2],
          [3, 1],
          [2, null],
        ],
      },
    ];

    const sampleFrames = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
    const sampleWidths = [900, 1180, 1440];

    for (const testCase of cases) {
      it(`mantiene brecha exacta de ${testCase.config.gapPx} px y cero solapamiento en ${testCase.label}`, () => {
        for (const [fromIndex, toIndex] of testCase.transitions) {
          const fromSlots = computeAccordionSlots(testCase.config, fromIndex);
          const toSlots = computeAccordionSlots(testCase.config, toIndex);

          for (const stageWidth of sampleWidths) {
            const fromParsed = fromSlots.map((slot) =>
              parseClipPathInsetPx(slot.slotClipPath, stageWidth, 500)!,
            );
            const toParsed = toSlots.map((slot) =>
              parseClipPathInsetPx(slot.slotClipPath, stageWidth, 500)!,
            );

            for (const t of sampleFrames) {
              for (let i = 0; i < testCase.config.count - 1; i += 1) {
                // 1) Invariante exacto con coeficientes numéricos
                const fromRightEdgeI =
                  stageWidth -
                  ((fromSlots[i].rightPct / 100) * stageWidth +
                    fromSlots[i].rightPx);
                const toRightEdgeI =
                  stageWidth -
                  ((toSlots[i].rightPct / 100) * stageWidth +
                    toSlots[i].rightPx);
                const rightEdgeAtT =
                  (1 - t) * fromRightEdgeI + t * toRightEdgeI;

                const fromLeftEdgeNext =
                  (fromSlots[i + 1].leftPct / 100) * stageWidth +
                  fromSlots[i + 1].leftPx;
                const toLeftEdgeNext =
                  (toSlots[i + 1].leftPct / 100) * stageWidth +
                  toSlots[i + 1].leftPx;
                const leftEdgeNextAtT =
                  (1 - t) * fromLeftEdgeNext + t * toLeftEdgeNext;

                expect(leftEdgeNextAtT - rightEdgeAtT).toBeCloseTo(
                  testCase.config.gapPx,
                  8,
                );

                // 2) Invariante evaluando las expresiones CSS serializadas (slotClipPath)
                const cssRightInsetI =
                  (1 - t) * fromParsed[i].rightPx + t * toParsed[i].rightPx;
                const cssLeftInsetNext =
                  (1 - t) * fromParsed[i + 1].leftPx +
                  t * toParsed[i + 1].leftPx;
                const cssGap =
                  cssLeftInsetNext - (stageWidth - cssRightInsetI);

                expect(Math.abs(cssGap - testCase.config.gapPx)).toBeLessThan(
                  0.005,
                );
              }
            }
          }
        }
      });
    }
  });

  describe("expresiones CSS calc(...) homogéneas, paneo fotográfico, anclas y anillos concéntricos (RF-1, RF-5, RF-8, RF-11)", () => {
    it("formatea calc(A% ± Bpx) de manera homogénea sin -0%", () => {
      expect(formatLinearCalc(0, 0)).toBe("calc(0% + 0px)");
      expect(formatLinearCalc(-0, -0)).toBe("calc(0% + 0px)");
      expect(formatLinearCalc(25, 3)).toBe("calc(25% + 3px)");
      expect(formatLinearCalc(54.2521994, -1.1906158)).toBe(
        "calc(54.2522% - 1.1906px)",
      );
      expect(formatLinearCalc(-33.333333, -4.666666)).toBe(
        "calc(-33.3333% - 4.6667px)",
      );
    });

    it("emite calc(...) homogéneos en todos los bordes y estados, centra la foto, ancla contenido/indicador y contiene anillos concéntricos", () => {
      const calcPattern = /^calc\(-?\d+(?:\.\d+)?% [+-] \d+(?:\.\d+)?px\)$/;
      const stageWidth = 1280;
      const stageHeight = 520;

      for (const config of [
        SOLUTIONS_ACCORDION_CONFIG,
        TECNOLOGIAS_ACCORDION_CONFIG,
      ]) {
        const states: Array<number | null> = [
          null,
          ...Array.from({ length: config.count }, (_, idx) => idx),
        ];

        for (const expandedIndex of states) {
          const slots = computeAccordionSlots(config, expandedIndex);

          for (const slot of slots) {
            // Expresiones homogéneas calc(...)
            expect(slot.leftExpr).toMatch(calcPattern);
            expect(slot.rightExpr).toMatch(calcPattern);
            expect(slot.mediaShiftExpr).toMatch(calcPattern);
            expect(slot.negRightExpr).toMatch(calcPattern);

            // Clip-paths concéntricos con radios r, r-2, r-4
            expect(slot.slotClipPath).toBe(
              `inset(0px ${slot.rightExpr} 0px ${slot.leftExpr} round ${config.borderRadiusPx}px)`,
            );
            expect(slot.innerAccentClipPath).toContain(
              `round ${config.borderRadiusPx - 2}px)`,
            );
            expect(slot.focusInnerClipPath).toContain(
              `round ${config.borderRadiusPx - 4}px)`,
            );

            // Evaluar geometría real en píxeles
            const slotInset = parseClipPathInsetPx(
              slot.slotClipPath,
              stageWidth,
              stageHeight,
            )!;
            const accentInset = parseClipPathInsetPx(
              slot.innerAccentClipPath,
              stageWidth,
              stageHeight,
            )!;
            const focusInset = parseClipPathInsetPx(
              slot.focusInnerClipPath,
              stageWidth,
              stageHeight,
            )!;

            // Anillo interior Aqua Splash retraído exactamente 2 px en los 4 lados
            expect(accentInset.topPx).toBeCloseTo(slotInset.topPx + 2, 3);
            expect(accentInset.bottomPx).toBeCloseTo(slotInset.bottomPx + 2, 3);
            expect(accentInset.leftPx).toBeCloseTo(slotInset.leftPx + 2, 3);
            expect(accentInset.rightPx).toBeCloseTo(slotInset.rightPx + 2, 3);

            // Superficie interior de foco retraída exactamente 4 px en los 4 lados (contenido 100 % dentro de la ranura)
            expect(focusInset.topPx).toBeCloseTo(slotInset.topPx + 4, 3);
            expect(focusInset.bottomPx).toBeCloseTo(slotInset.bottomPx + 4, 3);
            expect(focusInset.leftPx).toBeCloseTo(slotInset.leftPx + 4, 3);
            expect(focusInset.rightPx).toBeCloseTo(slotInset.rightPx + 4, 3);

            // Foto con paneo centrado: 50% + ΔX === centro geométrico de la ranura visible
            const mediaShiftPx = evalLinearCalcPx(
              slot.mediaShiftExpr,
              stageWidth,
            );
            const expectedSlotCenter =
              (slotInset.leftPx + (stageWidth - slotInset.rightPx)) / 2;
            expect(stageWidth / 2 + mediaShiftPx).toBeCloseTo(
              expectedSlotCenter,
              2,
            );

            // Contenido izquierdo: coincide con L_i
            const leftAnchorPx = evalLinearCalcPx(slot.leftExpr, stageWidth);
            expect(leftAnchorPx).toBeCloseTo(slotInset.leftPx, 2);

            // Indicador derecho (-R_i): borde derecho W + (-R_i) === W - R_i
            const negRightPx = evalLinearCalcPx(slot.negRightExpr, stageWidth);
            expect(stageWidth + negRightPx).toBeCloseTo(
              stageWidth - slotInset.rightPx,
              2,
            );

            // Variables CSS listas para inyección inline
            expect(getAccordionSlotCssVars(slot)).toEqual({
              "--gpu-slot-clip": slot.slotClipPath,
              "--gpu-accent-clip": slot.innerAccentClipPath,
              "--gpu-focus-inner-clip": slot.focusInnerClipPath,
              "--gpu-left-x": slot.leftExpr,
              "--gpu-media-x": slot.mediaShiftExpr,
              "--gpu-neg-right-x": slot.negRightExpr,
            });
          }
        }
      }
    });
  });

  describe("resolveAccordionExpandedIndex (RF-2, RF-3, RF-8, CL-1, CL-2, CL-4)", () => {
    it("retorna null en reposo cuando no hay hover ni foco por teclado", () => {
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: null, keyboardFocusedIndex: null, lastSource: null },
          3,
        ),
      ).toBeNull();
    });

    it("mantiene el índice activo durante hover y cruce de brecha y retorna null al salir del escenario", () => {
      // Hover en tarjeta 0
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 0, keyboardFocusedIndex: null, lastSource: "pointer" },
          3,
        ),
      ).toBe(0);

      // Al cruzar la brecha interna, hoveredIndex sigue siendo 0 hasta entrar en tarjeta 1
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 1, keyboardFocusedIndex: null, lastSource: "pointer" },
          3,
        ),
      ).toBe(1);

      // Al salir del contenedor completo (sin foco de teclado), vuelve a reposo
      expect(
        resolveAccordionExpandedIndex(
          {
            hoveredIndex: null,
            keyboardFocusedIndex: null,
            lastSource: "pointer",
          },
          3,
        ),
      ).toBeNull();
    });

    it("respeta prioridad determinista cuando coexisten foco :focus-visible y hover de puntero", () => {
      // Usuario enfocó tarjeta 0 con teclado y luego pasó cursor por tarjeta 2 -> gana puntero (2)
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 2, keyboardFocusedIndex: 0, lastSource: "pointer" },
          3,
        ),
      ).toBe(2);

      // Usuario tenía cursor en tarjeta 2 y navegó por teclado a tarjeta 1 -> gana teclado (1)
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 2, keyboardFocusedIndex: 1, lastSource: "keyboard" },
          3,
        ),
      ).toBe(1);

      // Si el puntero sale del escenario pero tarjeta 1 conserva :focus-visible -> fallback a teclado (1)
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: null, keyboardFocusedIndex: 1, lastSource: "pointer" },
          3,
        ),
      ).toBe(1);

      // Si se pierde foco de teclado mientras el puntero sigue sobre tarjeta 3 -> fallback a puntero (3)
      expect(
        resolveAccordionExpandedIndex(
          {
            hoveredIndex: 3,
            keyboardFocusedIndex: null,
            lastSource: "keyboard",
          },
          4,
        ),
      ).toBe(3);
    });

    it("no queda atascado tras clic de ratón (keyboardFocusedIndex permanece null)", () => {
      // Tras clic de puntero sobre tarjeta 2 y salida del escenario
      expect(
        resolveAccordionExpandedIndex(
          {
            hoveredIndex: null,
            keyboardFocusedIndex: null,
            lastSource: "pointer",
          },
          4,
        ),
      ).toBeNull();
    });

    it("sanea índices fuera de rango, no enteros o conteos inválidos", () => {
      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 3, keyboardFocusedIndex: 1, lastSource: "pointer" },
          3,
        ),
      ).toBe(1);

      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: -1, keyboardFocusedIndex: 5, lastSource: "keyboard" },
          4,
        ),
      ).toBeNull();

      expect(
        resolveAccordionExpandedIndex(
          {
            hoveredIndex: 1.5,
            keyboardFocusedIndex: Number.NaN,
            lastSource: "pointer",
          },
          3,
        ),
      ).toBeNull();

      expect(
        resolveAccordionExpandedIndex(
          { hoveredIndex: 0, keyboardFocusedIndex: 0, lastSource: "pointer" },
          0,
        ),
      ).toBeNull();
    });
  });

  describe("parseClipPathInsetPx (RF-10, CL-3)", () => {
    it("parsea valores resueltos en px con y sin round", () => {
      expect(
        parseClipPathInsetPx(
          "inset(0px 412.5px 0px 210.25px round 20px)",
          1200,
          500,
        ),
      ).toEqual({
        topPx: 0,
        rightPx: 412.5,
        bottomPx: 0,
        leftPx: 210.25,
      });

      expect(
        parseClipPathInsetPx("inset(12px 24px 36px 48px)", 1200, 500),
      ).toEqual({
        topPx: 12,
        rightPx: 24,
        bottomPx: 36,
        leftPx: 48,
      });
    });

    it("parsea valores en % resolviendo ejes horizontal y vertical correctamente", () => {
      expect(
        parseClipPathInsetPx("inset(10% 25% 5% 50% round 18px)", 1000, 400),
      ).toEqual({
        topPx: 40,
        rightPx: 250,
        bottomPx: 20,
        leftPx: 500,
      });
    });

    it("parsea expresiones calc(...) con +, -, términos negativos y orden invertido", () => {
      const parsed = parseClipPathInsetPx(
        "inset(0px calc(22.8739% - 1.1906px) 0px calc(54.2522% + -1.1906px) round 20px)",
        1000,
        500,
      );
      expect(parsed).not.toBeNull();
      expect(parsed!.topPx).toBeCloseTo(0, 6);
      expect(parsed!.rightPx).toBeCloseTo(228.739 - 1.1906, 4);
      expect(parsed!.bottomPx).toBeCloseTo(0, 6);
      expect(parsed!.leftPx).toBeCloseTo(542.522 - 1.1906, 4);

      const reversed = parseClipPathInsetPx(
        "inset(calc(4px) calc(10px + 25%) calc(2% + 6px) calc(50% - 12px) round 20px / 10px)",
        1000,
        500,
      );
      expect(reversed).toEqual({
        topPx: 4,
        rightPx: 260,
        bottomPx: 16,
        leftPx: 488,
      });
    });

    it("soporta abreviaciones CSS de 1, 2 y 3 valores y ceros sin unidad", () => {
      expect(parseClipPathInsetPx("inset(10px)", 1000, 500)).toEqual({
        topPx: 10,
        rightPx: 10,
        bottomPx: 10,
        leftPx: 10,
      });

      expect(parseClipPathInsetPx("inset(10% 20px)", 1000, 500)).toEqual({
        topPx: 50,
        rightPx: 20,
        bottomPx: 50,
        leftPx: 20,
      });

      expect(parseClipPathInsetPx("inset(0 15% 12px)", 1000, 500)).toEqual({
        topPx: 0,
        rightPx: 150,
        bottomPx: 12,
        leftPx: 150,
      });
    });

    it("retorna null para none, vacío, formatos no soportados o dimensiones inválidas", () => {
      expect(parseClipPathInsetPx("none", 1000, 500)).toBeNull();
      expect(parseClipPathInsetPx("", 1000, 500)).toBeNull();
      expect(parseClipPathInsetPx(null, 1000, 500)).toBeNull();
      expect(parseClipPathInsetPx(undefined, 1000, 500)).toBeNull();
      expect(parseClipPathInsetPx("circle(50% at 50% 50%)", 1000, 500)).toBeNull();
      expect(parseClipPathInsetPx("inset()", 1000, 500)).toBeNull();
      expect(
        parseClipPathInsetPx("inset(0px 10em 0px 0px)", 1000, 500),
      ).toBeNull();
      expect(
        parseClipPathInsetPx("inset(0px calc(10% + 5px 0px 0px)", 1000, 500),
      ).toBeNull();
      expect(
        parseClipPathInsetPx("inset(0px 10px 0px 10px)", 0, 500),
      ).toBeNull();
      expect(
        parseClipPathInsetPx("inset(0px 10px 0px 10px)", 1000, -10),
      ).toBeNull();
    });
  });

  describe("resolveVisibleAccordionSlotRect (RF-10, CL-3, CL-5)", () => {
    const stageRect: ViewportRect = {
      top: 120,
      left: 60,
      width: 1200,
      height: 520,
    };

    const mobileCardRect: ViewportRect = {
      top: 420,
      left: 20,
      width: 320,
      height: 270,
    };

    it("captura el rectángulo visible exacto a mitad de transición desde clip-path computado en px (CL-3)", () => {
      const rect = resolveVisibleAccordionSlotRect({
        stageRect,
        cardRect: stageRect,
        computedClipPath: "inset(0px 380.4px 0px 290.6px round 20px)",
        isHorizontalGpuMode: true,
        slotIndex: 1,
        expandedIndex: 1,
        config: SOLUTIONS_ACCORDION_CONFIG,
      });

      expect(rect).not.toBeNull();
      expect(rect!.top).toBeCloseTo(120, 6);
      expect(rect!.left).toBeCloseTo(60 + 290.6, 6);
      expect(rect!.width).toBeCloseTo(1200 - 290.6 - 380.4, 6);
      expect(rect!.height).toBeCloseTo(520, 6);
    });

    it("captura el rectángulo visible desde clip-path computado en calc(...)", () => {
      const slot = computeAccordionSlot(SOLUTIONS_ACCORDION_CONFIG, 2, 2);
      const rect = resolveVisibleAccordionSlotRect({
        stageRect,
        cardRect: stageRect,
        computedClipPath: slot.slotClipPath,
        isHorizontalGpuMode: true,
        slotIndex: 2,
        expandedIndex: 2,
        config: SOLUTIONS_ACCORDION_CONFIG,
      });

      const expectedGeom = computeAccordionSlotGeometryPx(
        SOLUTIONS_ACCORDION_CONFIG,
        2,
        2,
        stageRect.width,
      );

      expect(rect).not.toBeNull();
      expect(rect!.top).toBeCloseTo(stageRect.top, 4);
      expect(rect!.left).toBeCloseTo(stageRect.left + expectedGeom.leftPx, 2);
      expect(rect!.width).toBeCloseTo(expectedGeom.widthPx, 2);
      expect(rect!.height).toBeCloseTo(stageRect.height, 4);
    });

    it("aplica fallback determinista en JSDOM cuando getComputedStyle devuelve 'none' o vacío", () => {
      for (const emptyClipPath of ["none", "", undefined, null]) {
        // Estado de reposo, tarjeta 0
        const restRect = resolveVisibleAccordionSlotRect({
          stageRect,
          cardRect: stageRect,
          computedClipPath: emptyClipPath,
          isHorizontalGpuMode: true,
          slotIndex: 0,
          expandedIndex: null,
          config: SOLUTIONS_ACCORDION_CONFIG,
        });

        const expectedRest = computeAccordionSlotGeometryPx(
          SOLUTIONS_ACCORDION_CONFIG,
          0,
          null,
          stageRect.width,
        );

        expect(restRect).toEqual({
          top: stageRect.top,
          left: stageRect.left + expectedRest.leftPx,
          width: expectedRest.widthPx,
          height: stageRect.height,
        });
        expect(restRect!.width).toBeCloseTo((1200 - 28) / 3, 6);

        // Estado expandido en tarjeta 1
        const expandedRect = resolveVisibleAccordionSlotRect({
          stageRect,
          cardRect: stageRect,
          computedClipPath: emptyClipPath,
          isHorizontalGpuMode: true,
          slotIndex: 1,
          expandedIndex: 1,
          config: SOLUTIONS_ACCORDION_CONFIG,
        });

        const expectedExpanded = computeAccordionSlotGeometryPx(
          SOLUTIONS_ACCORDION_CONFIG,
          1,
          1,
          stageRect.width,
        );

        expect(expandedRect).toEqual({
          top: stageRect.top,
          left: stageRect.left + expectedExpanded.leftPx,
          width: expectedExpanded.widthPx,
          height: stageRect.height,
        });
        expect(expandedRect!.width).toBeLessThan(stageRect.width);
      }
    });

    it("aplica fallback determinista si el clip-path computado produce ancho/alto colapsado", () => {
      const rect = resolveVisibleAccordionSlotRect({
        stageRect,
        cardRect: stageRect,
        computedClipPath: "inset(0px 700px 0px 600px round 20px)",
        isHorizontalGpuMode: true,
        slotIndex: 0,
        expandedIndex: 0,
        config: SOLUTIONS_ACCORDION_CONFIG,
      });

      const expected = computeAccordionSlotGeometryPx(
        SOLUTIONS_ACCORDION_CONFIG,
        0,
        0,
        stageRect.width,
      );

      expect(rect).toEqual({
        top: stageRect.top,
        left: stageRect.left + expected.leftPx,
        width: expected.widthPx,
        height: stageRect.height,
      });
    });

    it("en modo móvil/táctil devuelve el rectángulo completo de la tarjeta directamente", () => {
      const rect = resolveVisibleAccordionSlotRect({
        stageRect,
        cardRect: mobileCardRect,
        computedClipPath: "inset(0px 400px 0px 400px round 20px)",
        isHorizontalGpuMode: false,
        slotIndex: 1,
        expandedIndex: 1,
        config: SOLUTIONS_ACCORDION_CONFIG,
      });

      expect(rect).toEqual(mobileCardRect);
    });

    it("retorna null cuando los rectángulos o el slotIndex son inválidos", () => {
      expect(
        resolveVisibleAccordionSlotRect({
          stageRect: null,
          cardRect: null,
          computedClipPath: "none",
          isHorizontalGpuMode: true,
          slotIndex: 0,
          expandedIndex: null,
          config: SOLUTIONS_ACCORDION_CONFIG,
        }),
      ).toBeNull();

      expect(
        resolveVisibleAccordionSlotRect({
          stageRect,
          cardRect: stageRect,
          computedClipPath: "none",
          isHorizontalGpuMode: true,
          slotIndex: 9,
          expandedIndex: null,
          config: SOLUTIONS_ACCORDION_CONFIG,
        }),
      ).toBeNull();

      expect(
        resolveVisibleAccordionSlotRect({
          stageRect: null,
          cardRect: { top: 0, left: 0, width: 0, height: 270 },
          computedClipPath: "none",
          isHorizontalGpuMode: false,
          slotIndex: 0,
          expandedIndex: null,
          config: SOLUTIONS_ACCORDION_CONFIG,
        }),
      ).toBeNull();
    });
  });
});
