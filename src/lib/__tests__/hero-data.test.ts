import { describe, expect, it } from "vitest";
import {
  HERO_COPY,
  HERO_SLIDES,
  MAX_FRAME_DT_MS,
  SLIDE_DURATION_MS,
  advanceHeroSlideshow,
  computeSlideProgressPercent,
  goToHeroSlide,
  resolveInitialHeroPaused,
  shouldRunHeroSlideshow,
} from "@/lib/hero-data";
import { findForbiddenHomeTerms } from "@/lib/home-data";

const EXPECTED_SLIDE_ALTS = [
  "Casa moderna con paneles solares y la Cordillera de los Andes al atardecer",
  "Barrio residencial urbano con paneles solares y la Cordillera de los Andes de día",
  "Casa contemporánea luminosa con paneles solares de día",
  "Casa familiar urbana con paneles solares en hora dorada",
  "Casa de vidrio y hormigón con paneles solares al atardecer",
  "Casa moderna en ladera con paneles solares y la Cordillera de los Andes",
] as const;

describe("hero-data (RF-2, RF-4, RF-5, RF-6, RF-7, RF-18)", () => {
  it("define las constantes exactas del carrusel (5200 ms por diapositiva y dt acotado a 100 ms)", () => {
    expect(SLIDE_DURATION_MS).toBe(5200);
    expect(MAX_FRAME_DT_MS).toBe(100);
  });

  it("expone las 6 diapositivas WebP locales en orden 1..6 con sus atributos alt y etiquetas literales", () => {
    expect(HERO_SLIDES).toHaveLength(6);

    HERO_SLIDES.forEach((slide, index) => {
      const num = index + 1;
      expect(slide.id).toBe(`slide-${num}`);
      expect(slide.src).toBe(`/assets/hero/slide-${num}.webp`);
      expect(slide.alt).toBe(EXPECTED_SLIDE_ALTS[index]);
      expect(slide.label).toBe(`Foto ${num}`);
    });
  });

  it("expone el copy literal del Hero, la palabra acentuada 'oasis' y el CTA directo a /cotizador sin términos prohibidos ni '%'", () => {
    expect(HERO_COPY.titlePrefix).toBe("Tu hogar, un ");
    expect(HERO_COPY.titleAccent).toBe("oasis");
    expect(HERO_COPY.titleSuffix).toBe(" de luz.");
    expect(
      `${HERO_COPY.titlePrefix}${HERO_COPY.titleAccent}${HERO_COPY.titleSuffix}`,
    ).toBe(HERO_COPY.headline);
    expect(HERO_COPY.headline).toBe("Tu hogar, un oasis de luz.");
    expect(HERO_COPY.subtitle).toBe(
      "Instalación de paneles solares diseñados para reducir tu cuenta de electricidad, adaptarse a tu techo con anclaje antisísmico y sumar batería inteligente para tener independencia eléctrica.",
    );
    expect(HERO_COPY.cta).toEqual({
      label: "Cotizar",
      href: "/cotizador",
    });

    const texts = [
      HERO_COPY.headline,
      HERO_COPY.subtitle,
      HERO_COPY.cta.label,
      ...HERO_SLIDES.map((slide) => slide.alt),
    ];
    expect(findForbiddenHomeTerms(texts)).toEqual([]);
  });

  describe("resolveInitialHeroPaused y shouldRunHeroSlideshow", () => {
    it("inicia pausado únicamente cuando prefers-reduced-motion está activo", () => {
      expect(resolveInitialHeroPaused(false)).toBe(false);
      expect(resolveInitialHeroPaused(true)).toBe(true);
    });

    it("ejecuta el carrusel solo cuando no está pausado y la pestaña está visible", () => {
      expect(shouldRunHeroSlideshow({ isPaused: false, documentHidden: false })).toBe(true);
      expect(shouldRunHeroSlideshow({ isPaused: true, documentHidden: false })).toBe(false);
      expect(shouldRunHeroSlideshow({ isPaused: false, documentHidden: true })).toBe(false);
      expect(shouldRunHeroSlideshow({ isPaused: true, documentHidden: true })).toBe(false);
    });
  });

  describe("advanceHeroSlideshow", () => {
    it("acumula el tiempo transcurrido acotando cada paso dt a <= 100 ms", () => {
      const s1 = advanceHeroSlideshow({ currentIndex: 0, elapsedMs: 0 }, 50, 6);
      expect(s1).toEqual({ currentIndex: 0, elapsedMs: 50 });

      const s2 = advanceHeroSlideshow(s1, 950, 6);
      expect(s2).toEqual({ currentIndex: 0, elapsedMs: 150 });

      const s3 = advanceHeroSlideshow(s2, -40, 6);
      expect(s3).toEqual({ currentIndex: 0, elapsedMs: 150 });

      const s4 = advanceHeroSlideshow(s3, Number.NaN, 6);
      expect(s4).toEqual({ currentIndex: 0, elapsedMs: 150 });
    });

    it("avanza cíclicamente de 0 a 5 y vuelve a 0 al alcanzar 5200 ms reiniciando elapsedMs", () => {
      let state = { currentIndex: 0, elapsedMs: 0 };

      for (let expectedSlide = 1; expectedSlide <= 6; expectedSlide += 1) {
        for (let tick = 0; tick < 52; tick += 1) {
          state = advanceHeroSlideshow(state, 100, 6);
        }
        expect(state).toEqual({
          currentIndex: expectedSlide % 6,
          elapsedMs: 0,
        });
      }
    });

    it("maneja de forma segura slideCount <= 0", () => {
      expect(advanceHeroSlideshow({ currentIndex: 2, elapsedMs: 1000 }, 50, 0)).toEqual({
        currentIndex: 0,
        elapsedMs: 0,
      });
    });
  });

  describe("goToHeroSlide", () => {
    it("salta a la diapositiva solicitada reiniciando elapsedMs a 0 y normalizando índices fuera de rango", () => {
      expect(goToHeroSlide(3, 6)).toEqual({ currentIndex: 3, elapsedMs: 0 });
      expect(goToHeroSlide(6, 6)).toEqual({ currentIndex: 0, elapsedMs: 0 });
      expect(goToHeroSlide(-1, 6)).toEqual({ currentIndex: 5, elapsedMs: 0 });
      expect(goToHeroSlide(2, 0)).toEqual({ currentIndex: 0, elapsedMs: 0 });
    });
  });

  describe("computeSlideProgressPercent", () => {
    it("devuelve 100% en diapositivas anteriores, progreso continuo 0–100% en la activa y 0% en las siguientes", () => {
      expect(computeSlideProgressPercent(0, 2, 2600)).toBe(100);
      expect(computeSlideProgressPercent(1, 2, 2600)).toBe(100);
      expect(computeSlideProgressPercent(2, 2, 0)).toBe(0);
      expect(computeSlideProgressPercent(2, 2, 2600)).toBe(50);
      expect(computeSlideProgressPercent(2, 2, 5200)).toBe(100);
      expect(computeSlideProgressPercent(2, 2, 9999)).toBe(100);
      expect(computeSlideProgressPercent(2, 2, -100)).toBe(0);
      expect(computeSlideProgressPercent(3, 2, 2600)).toBe(0);
      expect(computeSlideProgressPercent(5, 2, 2600)).toBe(0);
    });
  });
});
