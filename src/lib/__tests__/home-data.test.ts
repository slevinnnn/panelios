import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as homeDataModule from "@/lib/home-data";
import {
  FORBIDDEN_HOME_TERMS,
  HOME_BENEFITS,
  HOME_COVERAGE,
  HOME_METRICS,
  HOME_PILLARS,
  HOME_POSTVENTA,
  HOME_PURPOSE,
  HOME_SEISMIC_RESILIENCE,
  HOME_SOLUTIONS,
  collectHomeCopyStrings,
  findForbiddenHomeTerms,
} from "@/lib/home-data";
import { HERO_COPY, HERO_SLIDES } from "@/lib/hero-data";

const PREVIOUS_HOMEPAGE_STRINGS = [
  "Instalaciones solares residenciales que respetan la arquitectura de tu casa",
  "Soluciones solares residenciales camufladas en armonía con el diseño y techo de tu hogar en Chile, sin alterar su estética.",
  "Ir al Cotizador Online",
  "Calcula el valor estimado para el techo de tu casa",
  "Ingeniería de montaje adaptada a la materialidad de tu techo",
];

const VERIFIED_HOME_NUMBERS = new Set(["3", "5", "100", "37", "24", "7"]);

const DISCARDED_SEISMIC_FOURTH_SENTENCE =
  "El sol carga al atardecer; tus baterías mantienen el suministro cuando la red falla.";

describe("home-data", () => {
  describe("integración con Hero de Panelios y retiro del Hero asimétrico anterior (Spec 006: RF-1, RF-4, RF-5, RF-18)", () => {
    it("retira las exportaciones obsoletas HOME_HERO y HOME_HERO_SOLUTIONS_PANEL de home-data.ts", () => {
      expect("HOME_HERO" in homeDataModule).toBe(false);
      expect("HOME_HERO_SOLUTIONS_PANEL" in homeDataModule).toBe(false);
    });

    it("integra HERO_COPY y los 6 alt literales de HERO_SLIDES en collectHomeCopyStrings() sin términos prohibidos ni textos antiguos", () => {
      const allCopy = collectHomeCopyStrings();

      expect(allCopy).toContain(HERO_COPY.headline);
      expect(allCopy).toContain(HERO_COPY.subtitle);
      expect(allCopy).toContain(HERO_COPY.cta.label);
      for (const slide of HERO_SLIDES) {
        expect(allCopy).toContain(slide.alt);
      }

      const heroCombined = `${HERO_COPY.headline} ${HERO_COPY.subtitle} ${HERO_COPY.cta.label}`;
      for (const oldText of PREVIOUS_HOMEPAGE_STRINGS) {
        expect(heroCombined).not.toContain(oldText);
      }
      expect(allCopy).not.toContain("Energía solar diseñada para el techo de tu hogar");
      expect(allCopy).not.toContain("On-Grid · Red");
      expect(allCopy).not.toContain("Off-Grid · Batería");
      expect(allCopy).not.toContain("Híbrido · Respaldo");
    });
  });

  describe("propósito estilo Who we are y exactamente tres cifras reales de respaldo (Spec 010: RF-11, RF-12, RF-13, RNF-2)", () => {
    it("expone etiqueta Quiénes somos, declaración en dos tramos sin exclusivamente ni Solar Wave y las tres métricas verificadas", () => {
      expect(HOME_PURPOSE.label).toBe("Quiénes somos");
      expect(HOME_PURPOSE.primaryStatement).toBe(
        "Especialistas en energía solar residencial. Diseñamos e instalamos sistemas eficientes que respetan la estética de tu techo.",
      );
      expect(HOME_PURPOSE.secondaryStatement).toBe(
        "Trabajamos con claridad desde el inicio: conoces una estimación transparente antes de coordinar la visita técnica a tu domicilio.",
      );

      const joinedPurpose = `${HOME_PURPOSE.label} ${HOME_PURPOSE.primaryStatement} ${HOME_PURPOSE.secondaryStatement}`;
      expect(joinedPurpose).toContain("Especialistas en energía solar residencial");
      expect(joinedPurpose.toLowerCase()).not.toContain("exclusivamente");
      expect(joinedPurpose).not.toMatch(/solar\s*wave/i);
      expect("eyebrow" in HOME_PURPOSE).toBe(false);

      expect(HOME_METRICS).toHaveLength(3);

      expect(HOME_METRICS.map((metric) => metric.value)).toEqual([
        "+5",
        "+100",
        "37",
      ]);
      expect(HOME_METRICS[0].label).toBe("años de experiencia");
      expect(HOME_METRICS[0].detail).toBe(
        "Trayectoria enfocada en instalaciones fotovoltaicas domiciliarias en Santiago.",
      );
      expect(HOME_METRICS[1].label).toBe("instalaciones");
      expect(HOME_METRICS[1].detail).toBe(
        "Viviendas urbanas y rurales que hoy generan electricidad limpia desde su cubierta.",
      );
      expect(HOME_METRICS[2].label).toBe("comunas de Santiago");
      expect(HOME_METRICS[2].detail).toBe(
        "Cobertura en terreno para evaluación técnica e instalación residencial.",
      );
    });
  });

  describe("cobertura territorial en las 37 comunas de Santiago (Spec 003: RF-7, RF-8, RF-20, RNF-3)", () => {
    it("expone HOME_COVERAGE con el titular exacto, bajada residencial en CLP y CTA a /cotizador sin kicker", () => {
      expect(HOME_COVERAGE.heading).toBe(
        "Llegamos con energía solar a las 37 comunas de Santiago",
      );
      expect(HOME_COVERAGE.subcopy).toBe(
        "Evaluamos en terreno e instalamos sistemas fotovoltaicos en casas urbanas y rurales de las 37 comunas de Santiago, con cotización transparente en pesos chilenos (CLP).",
      );
      expect(HOME_COVERAGE.subcopy).toContain("casas urbanas y rurales");
      expect(HOME_COVERAGE.subcopy).toContain("37 comunas de Santiago");
      expect(HOME_COVERAGE.subcopy).toContain("CLP");
      expect(HOME_COVERAGE.cta).toEqual({
        label: "Cotizar mi casa",
        href: "/cotizador",
      });
      expect("eyebrow" in HOME_COVERAGE).toBe(false);
    });

    it("incluye HOME_COVERAGE en collectHomeCopyStrings() sin términos prohibidos, %, emojis ni cifras no verificadas", () => {
      const coverageTexts = [
        HOME_COVERAGE.heading,
        HOME_COVERAGE.subcopy,
        HOME_COVERAGE.cta.label,
      ];

      expect(findForbiddenHomeTerms(coverageTexts)).toEqual([]);

      const joinedCoverage = coverageTexts.join(" ");
      expect(joinedCoverage).not.toContain("%");
      expect(joinedCoverage).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(joinedCoverage).not.toMatch(/52\s*comunas/i);

      const coverageNumbers = joinedCoverage.match(/\d+/g) ?? [];
      expect(coverageNumbers).toEqual(["37", "37"]);
      for (const num of coverageNumbers) {
        expect(VERIFIED_HOME_NUMBERS.has(num)).toBe(true);
      }

      const allCopy = collectHomeCopyStrings();
      expect(allCopy).toContain(HOME_COVERAGE.heading);
      expect(allCopy).toContain(HOME_COVERAGE.subcopy);
      expect(allCopy).toContain(HOME_COVERAGE.cta.label);
    });
  });

  describe("pilares de valor en Inicio (ClearPath + enlaces a soluciones y tecnologías)", () => {
    it("expone HOME_PILLARS con el titular exacto sin kicker y las 4 tarjetas con títulos, enlaces y textos cortos", () => {
      expect(HOME_PILLARS.heading).toBe("Transforma la energía de tu hogar");
      expect("eyebrow" in HOME_PILLARS).toBe(false);
      expect(HOME_PILLARS.items).toEqual([
        {
          id: "ahorro",
          iconId: "ahorro",
          title: "Genera y ahorra",
          href: "/soluciones/on-grid",
          imageSrc: "/assets/plates/pillar-1-ahorro.jpg",
          description:
            "Reduce tu cuenta eléctrica cada mes generando energía solar limpia desde tu techo.",
        },
        {
          id: "resiliencia",
          iconId: "resiliencia",
          title: "Anclaje antisísmico",
          href: "#resiliencia",
          imageSrc: "/assets/plates/pillar-2-resiliencia.jpg",
          description:
            "Estructura reforzada contra sismos y respaldo híbrido para un hogar siempre con luz.",
        },
        {
          id: "respaldo",
          iconId: "respaldo",
          title: "Almacenamiento y respaldo",
          href: "/soluciones/off-grid",
          imageSrc: "/assets/plates/pillar-3-respaldo.jpg",
          description:
            "Guarda energía solar de día y disfruta autonomía total con monitoreo continuo.",
        },
        {
          id: "movilidad",
          iconId: "movilidad",
          title: "Energía limpia",
          href: "/tecnologias",
          imageSrc: "/assets/plates/pillar-4-movilidad.jpg",
          description:
            "Alimenta tu hogar, climatización y auto eléctrico con tecnología solar eficiente.",
        },
      ]);
    });

    it("integra HOME_PILLARS en collectHomeCopyStrings() sin términos prohibidos, %, emojis ni cifras no verificadas", () => {
      const pillarTexts = [
        HOME_PILLARS.heading,
        ...HOME_PILLARS.items.flatMap((item) => [item.title, item.description]),
      ];

      expect(findForbiddenHomeTerms(pillarTexts)).toEqual([]);

      const joinedPillars = pillarTexts.join(" ");
      expect(joinedPillars).not.toContain("%");
      expect(joinedPillars).not.toMatch(/\p{Extended_Pictographic}/u);

      const pillarNumbers = joinedPillars.match(/\d+/g) ?? [];
      expect(pillarNumbers).toEqual([]);

      const allCopy = collectHomeCopyStrings();
      for (const text of pillarTexts) {
        expect(allCopy).toContain(text);
      }
    });
  });

  describe("resiliencia sísmica residencial en Inicio (Spec 010: RF-18, RF-19)", () => {
    it("expone HOME_SEISMIC_RESILIENCE con titular antisísmico, subtítulo aprobado, 3 especificaciones arquitectónicas y banda de cierre directa a /cotizador sin kicker", () => {
      expect(HOME_SEISMIC_RESILIENCE.heading).toBe(
        "Ingeniería antisísmica sobre tu techo.",
      );
      expect(HOME_SEISMIC_RESILIENCE.subtitle).toBe(
        "Mira en acción nuestro sistema de anclaje Panelios preparado para sismos de gran intensidad y respaldo continuo.",
      );
      expect(HOME_SEISMIC_RESILIENCE.specs).toEqual([
        {
          id: "anclaje-antisismico",
          title: "Anclaje antisísmico",
          description:
            "Estructura reforzada preparada para zonas de alta actividad sísmica.",
        },
        {
          id: "cambio-en-milisegundos",
          title: "Cambio en milisegundos",
          description:
            "Transición automática a batería ante cualquier corte de la red pública.",
        },
        {
          id: "autonomia-continua",
          title: "Autonomía continua",
          description:
            "La energía solar almacenada de día mantiene tu casa iluminada de noche.",
        },
      ]);
      expect(HOME_SEISMIC_RESILIENCE.closing).toEqual({
        phrase: "Un oasis de luz cuando todo lo demás se apaga.",
        highlight: "oasis de luz",
        cta: {
          label: "Solicitar cotización",
          href: "/cotizador",
        },
        note: "Evaluación técnica de techo y respaldo solar sin costo.",
      });
      expect(HOME_SEISMIC_RESILIENCE.closing.phrase).toContain(
        HOME_SEISMIC_RESILIENCE.closing.highlight,
      );

      expect("eyebrow" in HOME_SEISMIC_RESILIENCE).toBe(false);
      expect("stages" in HOME_SEISMIC_RESILIENCE).toBe(false);
      expect("simulateQuakeLabel" in HOME_SEISMIC_RESILIENCE).toBe(false);
      expect("microClaim" in HOME_SEISMIC_RESILIENCE).toBe(false);
    });

    it("integra HOME_SEISMIC_RESILIENCE en collectHomeCopyStrings() sin dígitos, %, emojis, términos prohibidos ni textos descartados", () => {
      const resilienceTexts = [
        HOME_SEISMIC_RESILIENCE.heading,
        HOME_SEISMIC_RESILIENCE.subtitle,
        ...HOME_SEISMIC_RESILIENCE.specs.flatMap((spec) => [
          spec.title,
          spec.description,
        ]),
        HOME_SEISMIC_RESILIENCE.closing.phrase,
        HOME_SEISMIC_RESILIENCE.closing.cta.label,
        HOME_SEISMIC_RESILIENCE.closing.note,
      ];

      expect(findForbiddenHomeTerms(resilienceTexts)).toEqual([]);

      const joinedResilience = resilienceTexts.join(" ");
      expect(joinedResilience).not.toMatch(/\d/);
      expect(joinedResilience).not.toContain("%");
      expect(joinedResilience).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(joinedResilience).not.toContain(DISCARDED_SEISMIC_FOURTH_SENTENCE);

      const allCopy = collectHomeCopyStrings();
      for (const text of resilienceTexts) {
        expect(allCopy).toContain(text);
      }
      expect(allCopy.join(" ")).not.toContain(DISCARDED_SEISMIC_FOURTH_SENTENCE);
    });
  });

  describe("lista vertical de tres soluciones residenciales con preview fotográfico (Spec 010: RF-14, RF-15; Spec 012: RF-1)", () => {
    it("incluye exactamente On-Grid, Off-Grid e Híbrido con la Foto 1 unificada del Hero de cada solución sin Financiamiento ni plan de inversión", () => {
      expect("eyebrow" in HOME_SOLUTIONS).toBe(false);
      expect(HOME_SOLUTIONS.heading).toBe(
        "3 caminos pensados para la realidad eléctrica de tu casa",
      );
      expect(HOME_SOLUTIONS.intro).toBe(
        "Revisa nuestras 3 alternativas residenciales y elige la que mejor acompaña a tu hogar.",
      );
      expect(HOME_SOLUTIONS.items[0].description).toBe(
        "Tus paneles producen energía y abastecen tu hogar de día, inyectan los excedentes a la red eléctrica como crédito y compensan tu consumo nocturno o en días nublados.",
      );
      expect(HOME_SOLUTIONS.items).toHaveLength(3);
      expect(
        HOME_SOLUTIONS.items.map((item) => ({
          title: item.title,
          href: item.href,
          previewImageSrc: item.previewImageSrc,
        })),
      ).toEqual([
        {
          title: "On-Grid",
          href: "/soluciones/on-grid",
          previewImageSrc: "/assets/solutions/on-grid-1.jpg",
        },
        {
          title: "Híbrido",
          href: "/soluciones/hibrido",
          previewImageSrc: "/assets/solutions/hibrido-1.jpg",
        },
        {
          title: "Off-Grid",
          href: "/soluciones/off-grid",
          previewImageSrc: "/assets/solutions/off-grid-1.jpg",
        },
      ]);

      const joinedSolutions = [
        HOME_SOLUTIONS.heading,
        HOME_SOLUTIONS.intro,
        ...HOME_SOLUTIONS.items.flatMap((item) => [item.title, item.description]),
      ].join(" ");
      expect(joinedSolutions.toLowerCase()).not.toContain("financiamiento");
      expect(joinedSolutions.toLowerCase()).not.toContain("plan de inversión");

      for (const item of HOME_SOLUTIONS.items) {
        expect(item.description.length).toBeGreaterThan(30);
        const assetPath = path.resolve(
          process.cwd(),
          `public${item.previewImageSrc}`,
        );
        expect(fs.existsSync(assetPath)).toBe(true);
      }
    });
  });

  describe("tecnología y beneficios en tres pilares (RF-16, RNF-3)", () => {
    it("define un encabezado y tres tarjetas cubriendo rendimiento, estética invisible y ahorro en CLP", () => {
      expect(HOME_BENEFITS.heading.length).toBeGreaterThan(10);
      expect(HOME_BENEFITS.items).toHaveLength(3);

      const [rendimiento, estetica, ahorro] = HOME_BENEFITS.items;
      expect(`${rendimiento.title} ${rendimiento.description}`).toMatch(/rendimiento/i);
      expect(`${estetica.title} ${estetica.description}`).toMatch(/estética|techo|arquitectura/i);
      expect(`${ahorro.title} ${ahorro.description}`).toMatch(/energía limpia/i);
      expect(`${ahorro.title} ${ahorro.description}`).toContain("CLP");
    });
  });

  describe("servicio de postventa y retiro de ahorro/cierre redundante (Spec 010: RF-20, RF-21, RNF-2)", () => {
    it("retira las exportaciones obsoletas HOME_SAVINGS y HOME_CLOSING de home-data.ts", () => {
      expect("HOME_SAVINGS" in homeDataModule).toBe(false);
      expect("HOME_CLOSING" in homeDataModule).toBe(false);
    });

    it("expone HOME_POSTVENTA con el titular exacto, párrafo profesional y los 3 pilares con fotografías aprobadas sin kicker", () => {
      expect("eyebrow" in HOME_POSTVENTA).toBe(false);
      expect(HOME_POSTVENTA.heading).toBe(
        "Tu inversión solar respaldada por nuestra postventa",
      );
      expect(HOME_POSTVENTA.intro).toBe("");
      expect(HOME_POSTVENTA.items).toHaveLength(3);
      expect(
        HOME_POSTVENTA.items.map((item) => ({
          id: item.id,
          title: item.title,
          description: item.description,
          imageSrc: item.imageSrc,
        })),
      ).toEqual([
        {
          id: "soporte-dudas",
          title: "Soporte cercano ante cualquier duda",
          description:
            "Orientación directa después de la puesta en marcha para que uses tu sistema con total tranquilidad.",
          imageSrc: "/assets/postventa/soporte-dudas.jpg",
        },
        {
          id: "monitoreo-uso",
          title: "Guía de monitoreo y uso diario",
          description:
            "Te ayudamos a interpretar tu generación solar, tus excedentes y el estado de respaldo de tu hogar.",
          imageSrc: "/assets/postventa/monitoreo-uso.jpg",
        },
        {
          id: "respaldo-continuo",
          title: "Respaldo continuo de nuestro equipo",
          description:
            "Seguimiento técnico residencial en las 37 comunas de Santiago para cuidar el rendimiento de tu inversión en el tiempo.",
          imageSrc: "/assets/postventa/respaldo-continuo.jpg",
        },
      ]);

      for (const item of HOME_POSTVENTA.items) {
        expect(item.imageAlt.length).toBeGreaterThan(10);
        const assetPath = path.resolve(process.cwd(), `public${item.imageSrc}`);
        expect(fs.existsSync(assetPath)).toBe(true);
      }

      const allCopy = collectHomeCopyStrings();
      expect(allCopy).toContain(HOME_POSTVENTA.heading);
      expect(allCopy).toContain(HOME_POSTVENTA.intro);
      for (const item of HOME_POSTVENTA.items) {
        expect(allCopy).toContain(item.title);
        expect(allCopy).toContain(item.description);
      }
    });
  });

  describe("restricciones editoriales y veracidad comercial (RF-22, RNF-3, RNF-4)", () => {
    it("detecta términos prohibidos y porcentajes mediante findForbiddenHomeTerms", () => {
      expect(FORBIDDEN_HOME_TERMS).toEqual(
        expect.arrayContaining([
          "industrial",
          "empresas",
          "whatsapp",
          "testimonio",
          "reseña",
          "portafolio",
        ]),
      );

      expect(
        findForbiddenHomeTerms([
          "Soluciones para empresas e industrial con 80% de ahorro vía WhatsApp",
        ]),
      ).toEqual(
        expect.arrayContaining(["industrial", "empresas", "whatsapp", "%"]),
      );
    });

    it("garantiza ausencia de palabras prohibidas, porcentajes y textos reutilizados en todo Inicio", () => {
      const allCopy = collectHomeCopyStrings();
      expect(allCopy.length).toBeGreaterThan(15);

      expect(findForbiddenHomeTerms(allCopy)).toEqual([]);

      const joined = allCopy.join(" ");
      expect(joined).not.toContain("%");
      expect(joined).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(joined).not.toMatch(/52\s*comunas/i);
      expect(joined).not.toMatch(/solar\s*wave/i);

      for (const oldText of PREVIOUS_HOMEPAGE_STRINGS) {
        expect(joined).not.toContain(oldText);
      }

      const foundNumbers = joined.match(/\d+/g) ?? [];
      expect(foundNumbers.length).toBeGreaterThanOrEqual(3);
      for (const num of foundNumbers) {
        expect(VERIFIED_HOME_NUMBERS.has(num)).toBe(true);
      }
    });
  });
});
