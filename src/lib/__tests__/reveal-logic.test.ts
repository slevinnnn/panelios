import { describe, expect, it } from "vitest";
import {
  EDITORIAL_ROUTE_DELAYS_MS,
  HERO_CASCADE_DELAYS_MS,
  HERO_DARK_INITIAL_OPACITY,
  HERO_DARK_INITIAL_SCALE,
  HERO_LIGHT_INITIAL_OPACITY,
  HERO_LIGHT_INITIAL_SCALE,
  HERO_MEDIA_BLUR_PX,
  HERO_MEDIA_DELAY_MS,
  HERO_MEDIA_DURATION_MS,
  HERO_MORPH_HANDOFF_DELAYS_MS,
  REVEAL_BLOCK_BLUR_PX,
  REVEAL_BLOCK_DURATION_MS,
  REVEAL_BLOCK_MAX_DELAY_MS,
  REVEAL_BLOCK_OFFSET_Y_PX,
  REVEAL_BLOCK_SCALE_INITIAL,
  REVEAL_BLOCK_STAGGER_MS,
  REVEAL_BOTTOM_SAFEGUARD_PX,
  REVEAL_CTA_BLUR_PX,
  REVEAL_CTA_DURATION_MS,
  REVEAL_CTA_HOVER_MS,
  REVEAL_CTA_OFFSET_Y_PX,
  REVEAL_CTA_SCALE_INITIAL,
  REVEAL_CTA_STAGGER_MS,
  REVEAL_EASING,
  REVEAL_H1_BLUR_PX,
  REVEAL_H1_OFFSET_Y_PX,
  REVEAL_H1_WORD_STAGGER_MS,
  REVEAL_H2_BLUR_PX,
  REVEAL_H2_OFFSET_Y_PX,
  REVEAL_H2_WORD_STAGGER_MS,
  REVEAL_HOVER_EASING,
  REVEAL_NAV_HOVER_MS,
  REVEAL_OBSERVER_THRESHOLD,
  REVEAL_PILL_BLUR_PX,
  REVEAL_PILL_DURATION_MS,
  REVEAL_PILL_OFFSET_Y_PX,
  REVEAL_PILL_SCALE_INITIAL,
  REVEAL_SUBTITLE_BLUR_PX,
  REVEAL_SUBTITLE_DURATION_MS,
  REVEAL_SUBTITLE_MAX_NODES,
  REVEAL_SUBTITLE_OFFSET_Y_PX,
  REVEAL_VIEWPORT_MARGIN_DESKTOP_PX,
  REVEAL_VIEWPORT_MARGIN_MOBILE_PX,
  REVEAL_VIEWPORT_MARGIN_SHORT_PX,
  REVEAL_VIEWPORT_MOBILE_MAX_WIDTH_PX,
  REVEAL_VIEWPORT_SHORT_MAX_HEIGHT_PX,
  REVEAL_WORD_BLUR_PX,
  REVEAL_WORD_DURATION_MS,
  REVEAL_WORD_MAX_DELAY_MS,
  REVEAL_WORD_MAX_SPREAD_MS,
  REVEAL_WORD_OFFSET_Y_PX,
  REVEAL_WORD_STAGGER_MS,
  SECTION_CASCADE_DELAYS_MS,
  computeStaggerDelayMs,
  computeWordRevealMaxDelayMs,
  extractRevealPlainText,
  isElementAboveOrInViewport,
  isNearDocumentBottom,
  resolveInitialRevealMode,
  resolveRevealWordStaggerMs,
  resolveViewportRootMargin,
  resolveViewportRootMarginPx,
  tokenizeRevealSegments,
  type RevealHeadingLevel,
  type RevealSegment,
  type RevealVariant,
} from "@/lib/reveal-logic";

describe("reveal-logic (Spec 015 — calibración exacta estilo Openbrief)", () => {
  describe("constantes centrales calibradas (RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-8, RF-10)", () => {
    it("expone curvas maestras de movimiento sin rebote y micro-interacciones hover (RF-1, RF-8)", () => {
      expect(REVEAL_EASING).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
      expect(REVEAL_HOVER_EASING).toBe("cubic-bezier(0.44, 0, 0.56, 1)");
      expect(REVEAL_NAV_HOVER_MS).toBe(200);
      expect(REVEAL_CTA_HOVER_MS).toBe(220);
    });

    it("expone parámetros exactos de portadas Hero visuales sin blur (RF-2)", () => {
      expect(HERO_MEDIA_DURATION_MS).toBe(1350);
      expect(HERO_MEDIA_DELAY_MS).toBe(0);
      expect(HERO_MEDIA_BLUR_PX).toBe(0);
      expect(HERO_DARK_INITIAL_OPACITY).toBe(0.12);
      expect(HERO_DARK_INITIAL_SCALE).toBe(0.94);
      expect(HERO_LIGHT_INITIAL_OPACITY).toBe(0.85);
      expect(HERO_LIGHT_INITIAL_SCALE).toBe(0.95);
    });

    it("expone jerarquía tipográfica diferenciada H1 vs H2 y alias retrocompatibles (RF-5, CL-6)", () => {
      expect(REVEAL_WORD_DURATION_MS).toBe(850);

      // Nivel 1 (H1)
      expect(REVEAL_H1_WORD_STAGGER_MS).toBe(70);
      expect(REVEAL_H1_BLUR_PX).toBe(14);
      expect(REVEAL_H1_OFFSET_Y_PX).toBe(38);

      // Nivel 2 (H2)
      expect(REVEAL_H2_WORD_STAGGER_MS).toBe(65);
      expect(REVEAL_H2_BLUR_PX).toBe(12);
      expect(REVEAL_H2_OFFSET_Y_PX).toBe(28);

      // Alias retrocompatibles apuntando a H2 por defecto
      expect(REVEAL_WORD_STAGGER_MS).toBe(65);
      expect(REVEAL_WORD_BLUR_PX).toBe(12);
      expect(REVEAL_WORD_OFFSET_Y_PX).toBe(28);

      // Tope determinista: base + 950 ms
      expect(REVEAL_WORD_MAX_SPREAD_MS).toBe(950);
      expect(REVEAL_WORD_MAX_DELAY_MS).toBe(
        HERO_CASCADE_DELAYS_MS.heading + REVEAL_WORD_MAX_SPREAD_MS,
      );
      expect(REVEAL_WORD_MAX_DELAY_MS).toBe(1570);
    });

    it("expone perfiles exactos de subtítulos/etiquetas planas, píldoras y botones CTA (RF-3, RF-5, RF-6)", () => {
      // Nivel 3: subtítulos y etiquetas de texto plano
      expect(REVEAL_SUBTITLE_DURATION_MS).toBe(850);
      expect(REVEAL_SUBTITLE_BLUR_PX).toBe(8);
      expect(REVEAL_SUBTITLE_OFFSET_Y_PX).toBe(14);
      expect(REVEAL_SUBTITLE_MAX_NODES).toBe(4);

      // Nivel 4: píldoras con fondo o efecto traslúcido (sin blur)
      expect(REVEAL_PILL_DURATION_MS).toBe(850);
      expect(REVEAL_PILL_OFFSET_Y_PX).toBe(12);
      expect(REVEAL_PILL_SCALE_INITIAL).toBe(0.9);
      expect(REVEAL_PILL_BLUR_PX).toBe(0);

      // Botones CTA y controles
      expect(REVEAL_CTA_DURATION_MS).toBe(850);
      expect(REVEAL_CTA_OFFSET_Y_PX).toBe(24);
      expect(REVEAL_CTA_SCALE_INITIAL).toBe(0.95);
      expect(REVEAL_CTA_STAGGER_MS).toBe(90);
      expect(REVEAL_CTA_BLUR_PX).toBe(0);

      // Tipado incluye la variante pill
      const supportedVariants: readonly RevealVariant[] = [
        "card",
        "text",
        "cta",
        "eyebrow",
        "pill",
      ];
      expect(supportedVariants).toHaveLength(5);
    });

    it("expone cotas exactas de tarjetas sin blur, márgenes adaptables y salvaguarda de fondo (RF-6, CL-3, CL-5)", () => {
      expect(REVEAL_BLOCK_DURATION_MS).toBe(1200);
      expect(REVEAL_BLOCK_STAGGER_MS).toBe(140);
      expect(REVEAL_BLOCK_OFFSET_Y_PX).toBe(46);
      expect(REVEAL_BLOCK_SCALE_INITIAL).toBe(0.965);
      expect(REVEAL_BLOCK_BLUR_PX).toBe(0);
      expect(REVEAL_BLOCK_MAX_DELAY_MS).toBe(1500);

      expect(REVEAL_OBSERVER_THRESHOLD).toBe(0.06);
      expect(REVEAL_OBSERVER_THRESHOLD).toBeLessThanOrEqual(0.06);

      expect(REVEAL_VIEWPORT_MOBILE_MAX_WIDTH_PX).toBe(768);
      expect(REVEAL_VIEWPORT_SHORT_MAX_HEIGHT_PX).toBe(720);
      expect(REVEAL_VIEWPORT_MARGIN_DESKTOP_PX).toBe(-135);
      expect(REVEAL_VIEWPORT_MARGIN_SHORT_PX).toBe(-64);
      expect(REVEAL_VIEWPORT_MARGIN_MOBILE_PX).toBe(-48);
      expect(REVEAL_BOTTOM_SAFEGUARD_PX).toBe(160);
    });

    it("expone las cuatro tablas de retardos exactas en orden descendente (RF-3, RF-4, RF-6, RF-10)", () => {
      expect(HERO_CASCADE_DELAYS_MS).toEqual({
        eyebrow: 400,
        heading: 620,
        headingSolo: 620,
        subtitle: 1200,
        cta: 1340,
        controls: 1430,
        cards: 1500,
      });

      expect(HERO_CASCADE_DELAYS_MS.eyebrow).toBeLessThan(
        HERO_CASCADE_DELAYS_MS.heading,
      );
      expect(HERO_CASCADE_DELAYS_MS.heading).toBeLessThan(
        HERO_CASCADE_DELAYS_MS.subtitle,
      );
      expect(HERO_CASCADE_DELAYS_MS.subtitle).toBeLessThan(
        HERO_CASCADE_DELAYS_MS.cta,
      );
      expect(HERO_CASCADE_DELAYS_MS.controls - HERO_CASCADE_DELAYS_MS.cta).toBe(
        REVEAL_CTA_STAGGER_MS,
      );
      expect(HERO_CASCADE_DELAYS_MS.controls).toBeLessThan(
        HERO_CASCADE_DELAYS_MS.cards,
      );

      expect(HERO_MORPH_HANDOFF_DELAYS_MS).toEqual({
        heading: 100,
        subtitle: 580,
        cta: 720,
        controls: 810,
      });
      expect(
        HERO_MORPH_HANDOFF_DELAYS_MS.controls -
          HERO_MORPH_HANDOFF_DELAYS_MS.cta,
      ).toBe(REVEAL_CTA_STAGGER_MS);

      expect(EDITORIAL_ROUTE_DELAYS_MS).toEqual({
        heading: 150,
        subtitle: 730,
        solucionesPanelCard: 550,
        solucionesCards: 750,
        cards: 920,
      });
      expect(EDITORIAL_ROUTE_DELAYS_MS.heading).toBeLessThan(
        EDITORIAL_ROUTE_DELAYS_MS.solucionesPanelCard,
      );
      expect(EDITORIAL_ROUTE_DELAYS_MS.solucionesPanelCard).toBeLessThan(
        EDITORIAL_ROUTE_DELAYS_MS.solucionesCards,
      );
      expect(EDITORIAL_ROUTE_DELAYS_MS.heading).toBeLessThan(
        EDITORIAL_ROUTE_DELAYS_MS.subtitle,
      );
      expect(EDITORIAL_ROUTE_DELAYS_MS.subtitle).toBeLessThan(
        EDITORIAL_ROUTE_DELAYS_MS.cards,
      );

      expect(SECTION_CASCADE_DELAYS_MS).toEqual({
        eyebrow: 0,
        heading: 140,
        headingSolo: 0,
        subtitle: 300,
        body: 300,
        cta: 420,
        action: 420,
        cards: 480,
        media: 480,
        standaloneBlock: 0,
      });
      expect(SECTION_CASCADE_DELAYS_MS.eyebrow).toBeLessThan(
        SECTION_CASCADE_DELAYS_MS.heading,
      );
      expect(SECTION_CASCADE_DELAYS_MS.heading).toBeLessThan(
        SECTION_CASCADE_DELAYS_MS.body,
      );
      expect(SECTION_CASCADE_DELAYS_MS.body).toBeLessThan(
        SECTION_CASCADE_DELAYS_MS.action,
      );
      expect(SECTION_CASCADE_DELAYS_MS.action).toBeLessThan(
        SECTION_CASCADE_DELAYS_MS.media,
      );
    });
  });

  describe("tokenizeRevealSegments y extractRevealPlainText", () => {
    it("tokeniza texto simple palabra por palabra preservando espacios reales y textContent exacto", () => {
      const segments: readonly RevealSegment[] = [
        { text: "Transforma la energía de tu hogar" },
      ];

      const tokens = tokenizeRevealSegments(segments);
      const words = tokens.filter((t) => t.kind === "word");

      expect(words.map((w) => w.text)).toEqual([
        "Transforma",
        "la",
        "energía",
        "de",
        "tu",
        "hogar",
      ]);
      expect(words.map((w) => w.wordIndex)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(tokens.map((t) => t.text).join("")).toBe(
        "Transforma la energía de tu hogar",
      );
      expect(extractRevealPlainText(segments)).toBe(
        "Transforma la energía de tu hogar",
      );
    });

    it("preserva el acento .oasis-accent del Hero con espacios exactos sin pegar palabras", () => {
      const segments: readonly RevealSegment[] = [
        { text: "Tu hogar, un " },
        { text: "oasis", className: "oasis-accent", atomic: true },
        { text: " de luz." },
      ];

      const tokens = tokenizeRevealSegments(segments);
      const words = tokens.filter((t) => t.kind === "word");

      expect(tokens.map((t) => t.text).join("")).toBe(
        "Tu hogar, un oasis de luz.",
      );
      expect(extractRevealPlainText(segments)).toBe(
        "Tu hogar, un oasis de luz.",
      );
      expect(words[3]).toEqual({
        kind: "word",
        text: "oasis",
        wordIndex: 3,
        className: "oasis-accent",
        atomic: true,
      });
    });

    it("mantiene atómico el gradiente multi-palabra .accent ('oasis de luz') para preservar background-clip: text", () => {
      const segments: readonly RevealSegment[] = [
        { text: "Cuando todo se apaga, tu hogar es un " },
        { text: "oasis de luz", className: "accent", atomic: true },
        { text: "." },
      ];

      const tokens = tokenizeRevealSegments(segments);
      const accentTokens = tokens.filter(
        (t) => t.kind === "word" && t.className === "accent",
      );

      expect(accentTokens).toHaveLength(1);
      expect(accentTokens[0]).toMatchObject({
        kind: "word",
        text: "oasis de luz",
        className: "accent",
        atomic: true,
      });
      expect(tokens.map((t) => t.text).join("")).toBe(
        "Cuando todo se apaga, tu hogar es un oasis de luz.",
      );
    });

    it("preserva cifras tabulares .tabular-num ('37') y clases de tono por palabra en titulares de dos tramos", () => {
      const coverageSegments: readonly RevealSegment[] = [
        { text: "Instalamos en las " },
        { text: "37", className: "tabular-num", atomic: true },
        { text: " comunas de Santiago" },
      ];

      const coverageTokens = tokenizeRevealSegments(coverageSegments);
      const tabular = coverageTokens.find(
        (t) => t.kind === "word" && t.className === "tabular-num",
      );
      expect(tabular).toMatchObject({ text: "37", className: "tabular-num" });
      expect(coverageTokens.map((t) => t.text).join("")).toBe(
        "Instalamos en las 37 comunas de Santiago",
      );

      const purposeSegments: readonly RevealSegment[] = [
        { text: "Especialistas solares." },
        { text: " " },
        {
          text: "Trabajamos con claridad.",
          className: "home-purpose-statement-muted",
        },
      ];

      const purposeTokens = tokenizeRevealSegments(purposeSegments);
      const purposeWords = purposeTokens.filter((t) => t.kind === "word");

      expect(purposeWords.map((w) => w.wordIndex)).toEqual([0, 1, 2, 3, 4]);
      expect(purposeWords[0].className).toBeUndefined();
      expect(purposeWords[2].className).toBe("home-purpose-statement-muted");
      expect(purposeWords[4].className).toBe("home-purpose-statement-muted");
      expect(purposeTokens.map((t) => t.text).join("")).toBe(
        "Especialistas solares. Trabajamos con claridad.",
      );
    });

    it("separa espacios bordeantes en segmentos atómicos e ignora segmentos vacíos", () => {
      const segments: readonly RevealSegment[] = [
        { text: "" },
        { text: " oasis de luz ", className: "accent", atomic: true },
      ];

      const tokens = tokenizeRevealSegments(segments);
      expect(tokens).toEqual([
        { kind: "whitespace", text: " " },
        {
          kind: "word",
          text: "oasis de luz",
          wordIndex: 0,
          className: "accent",
          atomic: true,
        },
        { kind: "whitespace", text: " " },
      ]);
      expect(tokens.map((t) => t.text).join("")).toBe(" oasis de luz ");
    });
  });

  describe("resolveRevealWordStaggerMs, computeWordRevealMaxDelayMs y computeStaggerDelayMs (RF-5, CL-6)", () => {
    it("resuelve el escalonamiento exacto por nivel tipográfico (70 ms H1, 65 ms H2)", () => {
      const h1: RevealHeadingLevel = "h1";
      const h2: RevealHeadingLevel = "h2";

      expect(resolveRevealWordStaggerMs(h1)).toBe(70);
      expect(resolveRevealWordStaggerMs(h2)).toBe(65);
    });

    it("calcula el tope determinista baseDelayMs + 950 ms saneando valores negativos", () => {
      expect(computeWordRevealMaxDelayMs(0)).toBe(950);
      expect(computeWordRevealMaxDelayMs(140)).toBe(1090);
      expect(computeWordRevealMaxDelayMs(620)).toBe(1570);
      expect(computeWordRevealMaxDelayMs(100, 500)).toBe(600);
      expect(computeWordRevealMaxDelayMs(-50, -10)).toBe(0);
    });

    it("aplica la fórmula determinista min(base + index * stagger, base + 950) para H1, H2 y tarjetas", () => {
      const h1Max = computeWordRevealMaxDelayMs(HERO_CASCADE_DELAYS_MS.heading);
      expect(
        computeStaggerDelayMs(
          0,
          REVEAL_H1_WORD_STAGGER_MS,
          HERO_CASCADE_DELAYS_MS.heading,
          h1Max,
        ),
      ).toBe(620);
      expect(
        computeStaggerDelayMs(
          3,
          REVEAL_H1_WORD_STAGGER_MS,
          HERO_CASCADE_DELAYS_MS.heading,
          h1Max,
        ),
      ).toBe(830);
      // Titular H1 extenso: 620 + 25 * 70 = 2370 -> acotado a 620 + 950 = 1570 ms
      expect(
        computeStaggerDelayMs(
          25,
          REVEAL_H1_WORD_STAGGER_MS,
          HERO_CASCADE_DELAYS_MS.heading,
          h1Max,
        ),
      ).toBe(1570);

      const h2Max = computeWordRevealMaxDelayMs(
        SECTION_CASCADE_DELAYS_MS.heading,
      );
      expect(
        computeStaggerDelayMs(
          3,
          REVEAL_H2_WORD_STAGGER_MS,
          SECTION_CASCADE_DELAYS_MS.heading,
          h2Max,
        ),
      ).toBe(335);
      // Titular H2 extenso: 140 + 25 * 65 = 1765 -> acotado a 140 + 950 = 1090 ms
      expect(
        computeStaggerDelayMs(
          25,
          REVEAL_H2_WORD_STAGGER_MS,
          SECTION_CASCADE_DELAYS_MS.heading,
          h2Max,
        ),
      ).toBe(1090);

      // Tarjetas con stagger 140 ms
      expect(
        computeStaggerDelayMs(
          2,
          REVEAL_BLOCK_STAGGER_MS,
          SECTION_CASCADE_DELAYS_MS.media,
        ),
      ).toBe(760);
      expect(computeStaggerDelayMs(-2, REVEAL_WORD_STAGGER_MS, -10)).toBe(0);
    });
  });

  describe("resolveViewportRootMarginPx y resolveViewportRootMargin (RF-6, CL-3)", () => {
    it("retorna -135 px en escritorio estándar (> 768 px y alto >= 720 px)", () => {
      expect(resolveViewportRootMarginPx(1440, 900)).toBe(-135);
      expect(resolveViewportRootMargin(1440, 900)).toBe("0px 0px -135px 0px");

      // Límite exacto superior: 769x720
      expect(resolveViewportRootMarginPx(769, 720)).toBe(-135);
      expect(resolveViewportRootMargin(769, 720)).toBe("0px 0px -135px 0px");
    });

    it("retorna -64 px en escritorio/tableta de baja altura (> 768 px y alto < 720 px)", () => {
      expect(resolveViewportRootMarginPx(1280, 700)).toBe(-64);
      expect(resolveViewportRootMargin(1280, 700)).toBe("0px 0px -64px 0px");

      // Límite exacto: 769x719
      expect(resolveViewportRootMarginPx(769, 719)).toBe(-64);
      expect(resolveViewportRootMargin(769, 719)).toBe("0px 0px -64px 0px");
    });

    it("retorna -48 px en móvil (ancho <= 768 px) o dimensiones no finitas", () => {
      expect(resolveViewportRootMarginPx(360, 640)).toBe(-48);
      expect(resolveViewportRootMargin(360, 640)).toBe("0px 0px -48px 0px");

      // Límite exacto móvil: 768 px incluso con altura >= 720
      expect(resolveViewportRootMarginPx(768, 900)).toBe(-48);
      expect(resolveViewportRootMargin(768, 900)).toBe("0px 0px -48px 0px");

      // Dimensiones no finitas
      expect(resolveViewportRootMarginPx(Number.NaN, 900)).toBe(-48);
      expect(resolveViewportRootMarginPx(1440, Number.POSITIVE_INFINITY)).toBe(
        -48,
      );
      expect(resolveViewportRootMargin(Number.NaN, Number.NaN)).toBe(
        "0px 0px -48px 0px",
      );
    });
  });

  describe("isNearDocumentBottom (RF-6, CL-3, CL-5)", () => {
    it("detecta cuando el usuario entra en los últimos 160 px del documento", () => {
      // Documento de 3000 px, viewport 900 px -> umbral en scrollY = 3000 - 160 - 900 = 1940
      expect(isNearDocumentBottom(1940, 900, 3000)).toBe(true);
      expect(isNearDocumentBottom(2100, 900, 3000)).toBe(true);
      expect(isNearDocumentBottom(1939, 900, 3000)).toBe(false);
    });

    it("detecta páginas cortas que caben dentro de la salvaguarda al montar en scrollY = 0", () => {
      expect(isNearDocumentBottom(0, 900, 900)).toBe(true);
      expect(isNearDocumentBottom(0, 900, 1060)).toBe(true);
      expect(isNearDocumentBottom(0, 900, 1061)).toBe(false);
    });

    it("respeta umbral personalizado y retorna false con dimensiones inválidas", () => {
      expect(isNearDocumentBottom(1000, 800, 1850, 50)).toBe(true);
      expect(isNearDocumentBottom(1000, 800, 1851, 50)).toBe(false);
      // Umbral negativo saneado a 0
      expect(isNearDocumentBottom(1000, 800, 1800, -20)).toBe(true);
      expect(isNearDocumentBottom(999, 800, 1800, -20)).toBe(false);

      expect(isNearDocumentBottom(0, 0, 1000)).toBe(false);
      expect(isNearDocumentBottom(0, 900, 0)).toBe(false);
      expect(isNearDocumentBottom(0, -100, 1000)).toBe(false);
    });
  });

  describe("isElementAboveOrInViewport", () => {
    it("marca visibles elementos sobre el viewport o dentro de él y ocultables los que están bajo el pliegue", () => {
      expect(isElementAboveOrInViewport(-320, 800)).toBe(true);
      expect(isElementAboveOrInViewport(0, 800)).toBe(true);
      expect(isElementAboveOrInViewport(799, 800)).toBe(true);
      expect(isElementAboveOrInViewport(800, 800)).toBe(false);
      expect(isElementAboveOrInViewport(1200, 800)).toBe(false);
      expect(isElementAboveOrInViewport(500, 0)).toBe(true);
    });
  });

  describe("resolveInitialRevealMode (RF-6, RF-12, CL-3, CL-5)", () => {
    it("retorna visible-static bajo prefers-reduced-motion, sin IntersectionObserver o viewport inválido", () => {
      expect(
        resolveInitialRevealMode({
          immediate: true,
          rectTop: 100,
          rectBottom: 200,
          viewportHeight: 800,
          scrollY: 0,
          prefersReducedMotion: true,
          supportsObserver: true,
        }),
      ).toBe("visible-static");

      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 1400,
          rectBottom: 1600,
          viewportHeight: 800,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: false,
        }),
      ).toBe("visible-static");

      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 1400,
          rectBottom: 1600,
          viewportHeight: 0,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
        }),
      ).toBe("visible-static");
    });

    it("retorna visible-static para elementos ya sobrepasados por encima del viewport (recarga desplazada / #hash)", () => {
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: -400,
          rectBottom: -120,
          viewportHeight: 800,
          scrollY: 1200,
          prefersReducedMotion: false,
          supportsObserver: true,
        }),
      ).toBe("visible-static");

      expect(
        resolveInitialRevealMode({
          immediate: true,
          rectTop: -200,
          rectBottom: 0,
          viewportHeight: 800,
          scrollY: 500,
          prefersReducedMotion: false,
          supportsObserver: true,
        }),
      ).toBe("visible-static");
    });

    it("en modo immediate anima si está sobre el pliegue y pasa a observe-hidden si cayó bajo el pliegue (móvil 360px)", () => {
      // Sobre el pliegue en escritorio (1440x900)
      expect(
        resolveInitialRevealMode({
          immediate: true,
          rectTop: 420,
          rectBottom: 740,
          viewportHeight: 900,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1440,
        }),
      ).toBe("animate-immediate");

      // Debajo del pliegue en móvil (360x640)
      expect(
        resolveInitialRevealMode({
          immediate: true,
          rectTop: 720,
          rectBottom: 1020,
          viewportHeight: 640,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 360,
        }),
      ).toBe("observe-hidden");
    });

    it("en modo scroll con recarga desplazada (scrollY > 0) devuelve visible-static si el elemento está en viewport", () => {
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 120,
          rectBottom: 420,
          viewportHeight: 800,
          scrollY: 950,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1440,
          documentHeight: 3000,
        }),
      ).toBe("visible-static");
    });

    it("en modo scroll con scrollY == 0 respeta el margen inferior activo (-135 / -64 / -48 px)", () => {
      // Escritorio estándar 1440x900 -> margen -135 -> cutoff = 765
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 764,
          rectBottom: 920,
          viewportHeight: 900,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1440,
          documentHeight: 3000,
        }),
      ).toBe("animate-immediate");

      // En la franja inferior por debajo del margen (-135 px) -> espera scroll
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 765,
          rectBottom: 920,
          viewportHeight: 900,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1440,
          documentHeight: 3000,
        }),
      ).toBe("observe-hidden");

      // Escritorio bajo 1280x700 -> margen -64 -> cutoff = 636
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 635,
          rectBottom: 750,
          viewportHeight: 700,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1280,
          documentHeight: 3000,
        }),
      ).toBe("animate-immediate");
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 636,
          rectBottom: 750,
          viewportHeight: 700,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1280,
          documentHeight: 3000,
        }),
      ).toBe("observe-hidden");

      // Móvil 360x640 -> margen -48 -> cutoff = 592
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 591,
          rectBottom: 720,
          viewportHeight: 640,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 360,
          documentHeight: 3000,
        }),
      ).toBe("animate-immediate");
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 592,
          rectBottom: 720,
          viewportHeight: 640,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 360,
          documentHeight: 3000,
        }),
      ).toBe("observe-hidden");
    });

    it("activa salvaguarda de final de documento (160 px) para elementos en la franja inferior de páginas cortas", () => {
      // Aunque rectTop = 820 cae dentro de la franja -135 px de 1440x900,
      // documentHeight = 1000 está dentro de los 160 px alcanzables -> animate-immediate
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 820,
          rectBottom: 980,
          viewportHeight: 900,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
          viewportWidth: 1440,
          documentHeight: 1000,
        }),
      ).toBe("animate-immediate");
    });

    it("mantiene compatibilidad retroactiva cuando viewportWidth y documentHeight no se proveen", () => {
      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 120,
          rectBottom: 420,
          viewportHeight: 800,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
        }),
      ).toBe("animate-immediate");

      expect(
        resolveInitialRevealMode({
          immediate: false,
          rectTop: 950,
          rectBottom: 1350,
          viewportHeight: 800,
          scrollY: 0,
          prefersReducedMotion: false,
          supportsObserver: true,
        }),
      ).toBe("observe-hidden");
    });
  });
});
