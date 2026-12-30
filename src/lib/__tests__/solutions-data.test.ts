import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findForbiddenHomeTerms } from "@/lib/home-data";
import * as solutionsData from "@/lib/solutions-data";
import {
  SOLUTION_KEYS,
  SOLUTIONS_CATALOG,
  collectSolutionCopyStrings,
  getOtherSolutions,
  getSolutionByKey,
} from "@/lib/solutions-data";

const EXPECTED_SOLUTION_ASSETS = [
  "hibrido-1.jpg",
  "hibrido-2.jpg",
  "hibrido-3.jpg",
  "off-grid-1.jpg",
  "off-grid-2.jpg",
  "off-grid-3.jpg",
  "on-grid-1.jpg",
  "on-grid-2.jpg",
  "on-grid-3.jpg",
] as const;

describe("solutions-data y activos aprobados (Spec 008 T1 — RF-1..RF-5, RF-7, RF-13, RF-17, RF-19, CL-6)", () => {
  describe("activos fotográficos aprobados en public/assets/solutions/", () => {
    it("contiene exactamente las 9 fotografías JPEG aprobadas (> 0 bytes) y ninguna imagen descartada", () => {
      const solutionsAssetsDir = path.resolve(
        process.cwd(),
        "public/assets/solutions",
      );

      expect(fs.existsSync(solutionsAssetsDir)).toBe(true);

      const entries = fs.readdirSync(solutionsAssetsDir).sort();
      expect(entries).toEqual([...EXPECTED_SOLUTION_ASSETS]);

      for (const filename of EXPECTED_SOLUTION_ASSETS) {
        const fullPath = path.join(solutionsAssetsDir, filename);
        const stat = fs.statSync(fullPath);
        expect(stat.isFile(), filename).toBe(true);
        expect(stat.size, filename).toBeGreaterThan(0);

        const header = fs.readFileSync(fullPath).subarray(0, 3);
        expect(
          header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff,
          `${filename} debe ser un JPEG válido`,
        ).toBe(true);
      }
    });

    it("cada solución referencia sus 3 diapositivas exactas en /assets/solutions/ con textos alt descriptivos", () => {
      for (const key of SOLUTION_KEYS) {
        const spec = getSolutionByKey(key);
        expect(spec.hero.slides).toHaveLength(3);

        spec.hero.slides.forEach((slide, index) => {
          const expectedSrc = `/assets/solutions/${key}-${index + 1}.jpg`;
          expect(slide.id).toBe(`${key}-${index + 1}`);
          expect(slide.src).toBe(expectedSrc);
          expect(slide.label).toBe(`Foto ${index + 1}`);
          expect(slide.alt.trim().length).toBeGreaterThan(25);

          const diskPath = path.resolve(
            process.cwd(),
            "public",
            slide.src.replace(/^\//, ""),
          );
          expect(fs.existsSync(diskPath), slide.src).toBe(true);
        });
      }
    });
  });

  describe("catálogo y metadatos literales (RF-7)", () => {
    it("expone las 3 claves canónicas y sus rutas dedicadas", () => {
      expect(SOLUTION_KEYS).toEqual(["on-grid", "off-grid", "hibrido"]);
      expect(SOLUTIONS_CATALOG["on-grid"].href).toBe("/soluciones/on-grid");
      expect(SOLUTIONS_CATALOG["off-grid"].href).toBe("/soluciones/off-grid");
      expect(SOLUTIONS_CATALOG.hibrido.href).toBe("/soluciones/hibrido");
    });

    it("asigna los metadatos literales exactos de Panelios para cada ruta", () => {
      expect(getSolutionByKey("on-grid").metadata).toEqual({
        title: "Sistema On-Grid | Panelios — Energía Solar Residencial",
        description:
          "Reduce tu cuenta de luz mes a mes con un sistema solar On-Grid conectado a la red y medición neta Net Billing en Chile. Cotiza en línea en CLP con Panelios.",
      });

      expect(getSolutionByKey("off-grid").metadata).toEqual({
        title: "Sistema Off-Grid | Panelios — Autonomía Eléctrica Total",
        description:
          "Independencia energética total para tu casa con paneles solares, inversor y banco de baterías sin depender de la red eléctrica. Cotiza en línea con Panelios.",
      });

      expect(getSolutionByKey("hibrido").metadata).toEqual({
        title: "Sistema Híbrido | Panelios — Ahorro Diario y Respaldo Inteligente",
        description:
          "Combina ahorro solar conectado a la red con batería inteligente de respaldo automático ante cortes y sismos. Cotiza tu sistema híbrido en Panelios.",
      });
    });
  });

  describe("copy literal de Hero (RF-13) y beneficios clave (RF-17)", () => {
    it("define exactamente los titulares con palabra acentuada, subtítulos y CTA Cotizar -> /cotizador", () => {
      const onGridHero = getSolutionByKey("on-grid").hero;
      expect(onGridHero.titlePrefix).toBe("Reduce tu cuenta con energía ");
      expect(onGridHero.titleAccent).toBe("solar");
      expect(onGridHero.titleSuffix).toBe(" conectada a la red.");
      expect(
        `${onGridHero.titlePrefix}${onGridHero.titleAccent}${onGridHero.titleSuffix}`,
      ).toBe(onGridHero.headline);
      expect(onGridHero.subtitle).toBe(
        "Tus paneles abastecen tu hogar de día, inyectan excedentes a la red eléctrica como crédito y compensan tu consumo nocturno.",
      );
      expect(onGridHero.cta).toEqual({ label: "Cotizar", href: "/cotizador" });

      const offGridHero = getSolutionByKey("off-grid").hero;
      expect(offGridHero.titlePrefix).toBe("Independencia eléctrica ");
      expect(offGridHero.titleAccent).toBe("total");
      expect(offGridHero.titleSuffix).toBe(" en cualquier lugar.");
      expect(
        `${offGridHero.titlePrefix}${offGridHero.titleAccent}${offGridHero.titleSuffix}`,
      ).toBe(offGridHero.headline);
      expect(offGridHero.subtitle).toBe(
        "Genera tu propia electricidad de día, almacena el excedente en tu banco de baterías y disfruta energía continua día y noche sin conexión a la red.",
      );
      expect(offGridHero.cta).toEqual({ label: "Cotizar", href: "/cotizador" });

      const hibridoHero = getSolutionByKey("hibrido").hero;
      expect(hibridoHero.titlePrefix).toBe("Ahorro diario y respaldo ");
      expect(hibridoHero.titleAccent).toBe("inmediato");
      expect(hibridoHero.titleSuffix).toBe(" ante cortes.");
      expect(
        `${hibridoHero.titlePrefix}${hibridoHero.titleAccent}${hibridoHero.titleSuffix}`,
      ).toBe(hibridoHero.headline);
      expect(hibridoHero.subtitle).toBe(
        "Alimenta tu casa y carga tu batería inteligente de día, vende excedentes a la red y mantén tu hogar encendido automáticamente si se corta la luz con el respaldo de tu batería.",
      );
      expect(hibridoHero.cta).toEqual({ label: "Cotizar", href: "/cotizador" });
    });

    it("define exactamente los 3 beneficios literales por solución (RF-17)", () => {
      expect(getSolutionByKey("on-grid").highlights).toEqual([
        "Consumo directo de la energía generada por tus paneles durante el día.",
        "El excedente de energía que no consumes se vende a la red eléctrica, acumulándose como saldo a favor en tu cuenta.",
        "De noche o en días nublados tu hogar se abastece de la red, consumiendo los excedentes acumulados.",
      ]);

      const offGrid = getSolutionByKey("off-grid");
      expect(offGrid.highlights).toEqual([
        "Los paneles solares producen energía para el consumo directo del hogar durante el día.",
        "El excedente de energía se carga al banco de baterías.",
        "De noche y en días nublados, el hogar se alimenta de la energía almacenada en las baterías.",
      ]);
      expect(offGrid.energyFlow.map((card) => card.title)).toEqual([
        "Genera",
        "Carga inteligente",
        "Consumo",
      ]);
      expect(
        offGrid.includes.items.find((item) => item.id === "off-battery")
          ?.figureDisplay,
      ).toBe("6.000 ciclos");
      expect(
        getSolutionByKey("hibrido").includes.items.find(
          (item) => item.id === "hib-battery",
        )?.figureDisplay,
      ).toBe("6.000 ciclos");
      expect(
        getSolutionByKey("hibrido").includes.items.find(
          (item) => item.id === "hib-inverter",
        ),
      ).toMatchObject({
        figureDisplay: "0,01 s",
        title: "Respaldo ante cortes",
      });

      const hibrido = getSolutionByKey("hibrido");
      expect(hibrido.highlights).toEqual([
        "Durante el día los paneles solares producen energía para el consumo directo del hogar.",
        "El excedente de energía producida prioriza la carga de las baterías. Con las baterías llenas, los excedentes se venden a la red acumulando crédito.",
        "De noche y en invierno, tu hogar se abastece de la red consumiendo los créditos acumulados. Ante cortes de luz se cambia automáticamente a la batería.",
      ]);
      expect(hibrido.energyFlow.map((card) => card.title)).toEqual([
        "Generación diurna",
        "Carga y venta",
        "Consumo y respaldo",
      ]);
      expect(hibrido.energyFlow.map((card) => card.badge)).toEqual([
        "Consumo directo",
        "Batería + Net Billing",
        "Cambio en milisegundos",
      ]);
    });
  });

  describe("navegación cruzada y retiro del cierre duplicado (Spec 010: RF-24)", () => {
    it("getOtherSolutions devuelve exactamente las otras 2 soluciones en orden canónico", () => {
      expect(getOtherSolutions("on-grid").map((item) => item.id)).toEqual([
        "off-grid",
        "hibrido",
      ]);
      expect(getOtherSolutions("off-grid").map((item) => item.id)).toEqual([
        "on-grid",
        "hibrido",
      ]);
      expect(getOtherSolutions("hibrido").map((item) => item.id)).toEqual([
        "on-grid",
        "off-grid",
      ]);
    });

    it("no exporta SOLUTION_CLOSING_CTA tras unificar el cierre crepuscular en el Footer panorámico (RF-24)", () => {
      expect("SOLUTION_CLOSING_CTA" in solutionsData).toBe(false);
    });
  });

  describe("secciones rediseñadas: Feature 16, 4 pasos con fotos, Bento 5 bloques (sin TE4, con Sismo 9+ y App), sección amplia Sismo 9+ y 5 FAQs", () => {
    it("define 3 tarjetas energyFlow, 4 pasos de instalación con fotos existentes, Bento de 5 bloques con countTo > 0 (incluyendo sismo 9+ y app 24/7 sin TE4), sección amplia sismo 9+ con 3 fotos y 5 FAQs", () => {
      const checkPublicAssetExists = (publicSrc: string) => {
        const diskPath = path.resolve(
          process.cwd(),
          "public",
          publicSrc.replace(/^\//, ""),
        );
        expect(fs.existsSync(diskPath), publicSrc).toBe(true);
      };

      for (const key of SOLUTION_KEYS) {
        const spec = getSolutionByKey(key);

        expect(spec.energyFlow).toHaveLength(3);
        expect(spec.energyFlow.map((item) => item.stepNumber)).toEqual([
          "01",
          "02",
          "03",
        ]);

        // 4 pasos para tu casa solar con fotos reales
        expect(spec.installSteps).toHaveLength(4);
        expect(spec.installSteps.map((step) => step.title)).toEqual([
          "Cotización online",
          "Visita técnica",
          "Instalación en 2–4 días",
          "Puesta en marcha y ahorro",
        ]);
        for (const step of spec.installSteps) {
          checkPublicAssetExists(step.imageSrc);
          expect(step.imageAlt.trim().length).toBeGreaterThan(20);
        }

        // Bento estilo Archun: 5 bloques con count-up desde 0, sin TE4, Paneles monocristalinos y foto vertical en disco
        checkPublicAssetExists(spec.includes.imageSrc);
        expect(spec.includes.imageAlt.trim().length).toBeGreaterThan(20);
        expect(spec.includes.items).toHaveLength(5);
        expect(spec.includes.items[0].title).toBe("Paneles monocristalinos");

        // 2 diapositivas adicionales en disco para completar anillo circular 3D de 10 fotos
        expect(spec.carouselExtraSlides).toHaveLength(2);
        for (const extraSlide of spec.carouselExtraSlides) {
          checkPublicAssetExists(extraSlide.src);
        }
        expect(spec.includes.items.map((item) => item.iconId)).toContain(
          "seismic",
        );
        expect(spec.includes.items.map((item) => item.iconId)).toContain("app");
        for (const includeItem of spec.includes.items) {
          expect(includeItem.countTo).toBeGreaterThan(0);
          expect(includeItem.figureDisplay.trim().length).toBeGreaterThan(0);
          expect(includeItem.figureUnit.trim().length).toBeGreaterThan(0);
          expect(includeItem.title.toLowerCase()).not.toContain("te4");
        }

        // Sección amplia Sistema de Anclaje Antisísmico Grado 9+ con fotos aprobadas
        expect(spec.seismicShowcase.figure).toBe("9+");
        expect(spec.seismicShowcase.heading.toLowerCase()).toContain(
          "anclaje antisísmico",
        );
        expect(spec.seismicShowcase.heading.toLowerCase()).toContain("grado 9+");
        checkPublicAssetExists(spec.seismicShowcase.heroImageSrc);
        expect(spec.seismicShowcase.cards).toHaveLength(3);
        for (const seismicCard of spec.seismicShowcase.cards) {
          checkPublicAssetExists(seismicCard.imageSrc);
        }

        expect(spec.faqs).toHaveLength(5);
        const combinedFaqText = spec.faqs
          .map((faq) => `${faq.question} ${faq.answer}`)
          .join(" ")
          .toLowerCase();
        expect(combinedFaqText).toContain("anclaje antisísmico");
        expect(combinedFaqText).toContain("grado 9+");
      }
    });
  });

  describe("auditoría de copy y marca Panelios (RF-17, RNF-1, RNF-2)", () => {
    it("mantiene 0 porcentajes comerciales no verificados, 0 términos prohibidos y 0 menciones a Solar Wave en todo el catálogo", () => {
      const stripVerifiedHardwarePct = (value: string) =>
        value.replace(/98,4\s*%/g, "98,4");
      const allStrings = collectSolutionCopyStrings().map(
        stripVerifiedHardwarePct,
      );
      expect(allStrings.length).toBeGreaterThan(100);

      expect(findForbiddenHomeTerms(allStrings)).toEqual([]);

      for (const text of allStrings) {
        expect(text).not.toContain("%");
        expect(text).not.toMatch(/Solar\s*Wave|solar-wave/i);
      }

      for (const key of SOLUTION_KEYS) {
        const solutionStrings = collectSolutionCopyStrings(key).map(
          stripVerifiedHardwarePct,
        );
        expect(solutionStrings.length).toBeGreaterThan(8);
        expect(findForbiddenHomeTerms(solutionStrings)).toEqual([]);
      }
    });
  });
});
