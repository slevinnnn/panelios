import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroSection } from "@/components/HeroSection";
import { HERO_COPY, HERO_SLIDES } from "@/lib/hero-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  HERO_CASCADE_DELAYS_MS,
  REVEAL_CTA_STAGGER_MS,
  REVEAL_H1_WORD_STAGGER_MS,
} from "@/lib/reveal-logic";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));

interface MockMatchMediaController {
  setMatches: (next: boolean) => void;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

function setupMockMatchMedia(initialMatches: boolean): MockMatchMediaController {
  let currentMatches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  const addEventListener = vi.fn(
    (type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (type === "change") {
        listeners.add(listener);
      }
    },
  );
  const removeEventListener = vi.fn(
    (type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (type === "change") {
        listeners.delete(listener);
      }
    },
  );

  const mql = {
    get matches() {
      return currentMatches;
    },
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener,
    removeEventListener,
    dispatchEvent: vi.fn(),
  };

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) =>
      query === "(prefers-reduced-motion: reduce)"
        ? mql
        : {
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          },
    ),
  });

  return {
    addEventListener,
    removeEventListener,
    setMatches(next: boolean) {
      currentMatches = next;
      const event = {
        matches: next,
        media: "(prefers-reduced-motion: reduce)",
      } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
  };
}

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
}

describe("HeroSection (RF-2 a RF-7, RF-13, RF-18, RNF-1 a RNF-4, CL-1 a CL-3, CL-8)", () => {
  let rafQueue: Map<number, FrameRequestCallback>;
  let nextRafId: number;
  let rafSpy: ReturnType<typeof vi.spyOn>;
  let cancelRafSpy: ReturnType<typeof vi.spyOn>;
  let mediaController: MockMatchMediaController;

  function flushRaf(timestamp: number) {
    const callbacks = Array.from(rafQueue.entries());
    rafQueue.clear();
    act(() => {
      for (const [, callback] of callbacks) {
        callback(timestamp);
      }
    });
  }

  beforeEach(() => {
    rafQueue = new Map();
    nextRafId = 1;
    setDocumentHidden(false);
    mediaController = setupMockMatchMedia(false);

    rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback: FrameRequestCallback) => {
        const id = nextRafId;
        nextRafId += 1;
        rafQueue.set(id, callback);
        return id;
      });

    cancelRafSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation((id: number) => {
        rafQueue.delete(id);
      });
  });

  afterEach(() => {
    rafSpy.mockRestore();
    cancelRafSpy.mockRestore();
    setDocumentHidden(false);
    vi.clearAllMocks();
  });

  it("renderiza <section> con data-home-section='hero' y data-navbar-hero='true' sin duplicar <header> ni incluir modal o formulario (RF-4, RF-5, RF-13)", () => {
    const { container } = render(<HeroSection />);

    expect(container.querySelector("header")).toBeNull();
    expect(container.querySelector("#quoteModal")).toBeNull();
    expect(container.querySelector("form")).toBeNull();

    const section = container.querySelector<HTMLElement>("section.hero");
    expect(section).not.toBeNull();
    expect(section).toHaveAttribute("data-home-section", "hero");
    expect(section).toHaveAttribute("data-navbar-hero", "true");
    expect(section).toHaveAttribute("aria-label", "Portada principal");

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveClass("hero-title");
    expect(heading.textContent).toBe(HERO_COPY.headline);

    const oasisAccent = heading.querySelector("span.oasis-accent");
    expect(oasisAccent).not.toBeNull();
    expect(oasisAccent?.textContent).toBe("oasis");

    const subtitle = container.querySelector("p.hero-subtitle");
    expect(subtitle?.textContent).toBe(HERO_COPY.subtitle);

    const ctaLink = screen.getByRole("link", { name: "Cotizar" });
    expect(ctaLink).toHaveAttribute("href", "/cotizador");
    expect(ctaLink).toHaveClass("btn-primary");
    const ctaSvg = ctaLink.querySelector("svg");
    expect(ctaSvg).not.toBeNull();
    expect(ctaSvg).toHaveAttribute("aria-hidden", "true");

    expect(screen.queryByRole("link", { name: /explorar/i })).toBeNull();
    expect(screen.queryByText(/soluciones residenciales/i)).toBeNull();
  });

  it("renderiza .hero-slides (aria-hidden='true') con las 6 fotografías WebP y sus alt literales, más .hero-scrim (RF-2, RF-3)", () => {
    const { container } = render(<HeroSection />);

    const slidesWrap = container.querySelector(".hero-slides");
    expect(slidesWrap).not.toBeNull();
    expect(slidesWrap).toHaveAttribute("aria-hidden", "true");

    const scrim = container.querySelector(".hero-scrim");
    expect(scrim).not.toBeNull();
    expect(scrim).toHaveAttribute("aria-hidden", "true");

    const slides = Array.from(container.querySelectorAll<HTMLElement>(".hero-slides .slide"));
    expect(slides).toHaveLength(6);
    expect(slides[0]).toHaveClass("active");
    slides.slice(1).forEach((slide) => {
      expect(slide).not.toHaveClass("active");
    });

    const images = Array.from(
      container.querySelectorAll<HTMLImageElement>(".hero-slides .slide img"),
    );
    expect(images).toHaveLength(6);
    images.forEach((img, index) => {
      expect(img).toHaveAttribute("src", HERO_SLIDES[index].src);
      expect(img).toHaveAttribute("alt", HERO_SLIDES[index].alt);
      expect(img).toHaveAttribute("decoding", "async");
    });
    expect(images[0]).toHaveAttribute("loading", "eager");
  });

  it("avanza el carrusel cada 5200 ms con dt <= 100 ms, actualiza las barras de progreso y rota cíclicamente de la foto 6 a la 1 (RF-6)", () => {
    const { container } = render(<HeroSection />);

    const bars = Array.from(container.querySelectorAll<HTMLButtonElement>(".slide-bar"));
    const fills = Array.from(container.querySelectorAll<HTMLElement>(".slide-bar-fill"));
    const slides = Array.from(container.querySelectorAll<HTMLElement>(".slide"));

    expect(bars).toHaveLength(6);
    expect(fills).toHaveLength(6);
    bars.forEach((bar, index) => {
      expect(bar).toHaveAttribute("aria-label", `Foto ${index + 1}`);
    });
    expect(bars[0]).toHaveClass("active");

    const readFillPercent = (el: HTMLElement): number => {
      const match = /scaleX\(([^)]+)\)/.exec(el.style.transform);
      return match ? Number.parseFloat(match[1]) * 100 : Number.NaN;
    };

    // Primer frame establece baseline (dt = 0)
    flushRaf(1000);
    expect(readFillPercent(fills[0])).toBeCloseTo(0, 2);

    // Un salto grande (5000 ms) se acota a dt <= 100 ms
    flushRaf(6000);
    expect(slides[0]).toHaveClass("active");
    expect(readFillPercent(fills[0])).toBeCloseTo((100 / 5200) * 100, 2);

    // Completar los 51 ticks restantes de 100 ms para llegar a 5200 ms y pasar a slide 1
    let now = 6000;
    for (let i = 0; i < 51; i += 1) {
      now += 100;
      flushRaf(now);
    }

    expect(slides[1]).toHaveClass("active");
    expect(slides[0]).not.toHaveClass("active");
    expect(bars[1]).toHaveClass("active");
    expect(readFillPercent(fills[0])).toBeCloseTo(100, 2);
    expect(readFillPercent(fills[1])).toBeCloseTo(0, 2);
    expect(readFillPercent(fills[2])).toBeCloseTo(0, 2);

    // Avanzar 5 diapositivas más (5 × 52 ticks de 100 ms) para verificar el retorno cíclico 6 → 1
    for (let i = 0; i < 5 * 52; i += 1) {
      now += 100;
      flushRaf(now);
    }

    expect(slides[0]).toHaveClass("active");
    expect(bars[0]).toHaveClass("active");
    expect(readFillPercent(fills[0])).toBeCloseTo(0, 2);
  });

  it("permite seleccionar cualquier diapositiva vía .slide-bar y alternar pausa/reanudación con .pause-btn (RF-6)", async () => {
    const readFillPercent = (el: HTMLElement): number => {
      const match = /scaleX\(([^)]+)\)/.exec(el.style.transform);
      return match ? Number.parseFloat(match[1]) * 100 : Number.NaN;
    };

    const user = userEvent.setup();
    const { container } = render(<HeroSection />);

    const bar4 = screen.getByRole("button", { name: "Foto 4" });
    await user.click(bar4);

    const slides = Array.from(container.querySelectorAll<HTMLElement>(".slide"));
    const fills = Array.from(container.querySelectorAll<HTMLElement>(".slide-bar-fill"));
    expect(slides[3]).toHaveClass("active");
    expect(bar4).toHaveClass("active");
    expect(readFillPercent(fills[0])).toBeCloseTo(100, 2);
    expect(readFillPercent(fills[1])).toBeCloseTo(100, 2);
    expect(readFillPercent(fills[2])).toBeCloseTo(100, 2);
    expect(readFillPercent(fills[3])).toBeCloseTo(0, 2);
    expect(readFillPercent(fills[4])).toBeCloseTo(0, 2);

    const pauseBtn = screen.getByRole("button", { name: "Pausar galería" });
    expect(pauseBtn).toHaveClass("pause-btn");
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

    // Avanzar a 2600 ms (50%) antes de pausar
    flushRaf(1000);
    for (let i = 1; i <= 26; i += 1) {
      flushRaf(1000 + i * 100);
    }
    expect(readFillPercent(fills[3])).toBeCloseTo(50, 1);

    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("▶");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(pauseBtn).toHaveAttribute("aria-label", "Reanudar galería");
    expect(rafQueue.size).toBe(0);
    expect(readFillPercent(fills[3])).toBeCloseTo(50, 1);

    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    expect(pauseBtn).toHaveAttribute("aria-label", "Pausar galería");
    expect(rafQueue.size).toBe(1);
  });

  it("pausa el avance cuando document.hidden es true y respeta la pausa manual al volver a la pestaña (RF-7, CL-3)", async () => {
    const user = userEvent.setup();
    render(<HeroSection />);

    // Reproduciendo: al ocultar pestaña detiene rAF; al volver, reanuda sin saltos
    expect(rafQueue.size).toBe(1);
    act(() => {
      setDocumentHidden(true);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(rafQueue.size).toBe(0);

    act(() => {
      setDocumentHidden(false);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(rafQueue.size).toBe(1);

    // Pausa manual combinada con cambio de pestaña (CL-3): NO debe reanudar automáticamente
    const pauseBtn = screen.getByRole("button", { name: "Pausar galería" });
    await user.click(pauseBtn);
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(rafQueue.size).toBe(0);

    act(() => {
      setDocumentHidden(true);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    act(() => {
      setDocumentHidden(false);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(rafQueue.size).toBe(0);
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(pauseBtn.textContent).toBe("▶");
    expect(pauseBtn).toHaveAttribute("aria-label", "Reanudar galería");
  });

  it("bajo prefers-reduced-motion: reduce inicia pausado sin Ken Burns, permite control manual y reacciona en vivo a cambios de matchMedia (RF-7, CL-2)", async () => {
    const user = userEvent.setup();
    mediaController = setupMockMatchMedia(true);

    const { container } = render(<HeroSection />);
    const section = container.querySelector<HTMLElement>("section.hero");
    const pauseBtn = screen.getByRole("button", { name: "Reanudar galería" });

    expect(section).toHaveAttribute("data-reduced-motion", "true");
    expect(pauseBtn.textContent).toBe("▶");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(rafQueue.size).toBe(0);

    // Cambio manual de diapositiva vía .slide-bar funciona manteniendo reduced motion
    await user.click(screen.getByRole("button", { name: "Foto 3" }));
    const slides = Array.from(container.querySelectorAll<HTMLElement>(".slide"));
    expect(slides[2]).toHaveClass("active");
    expect(section).toHaveAttribute("data-reduced-motion", "true");

    // El usuario puede activar el avance manualmente con .pause-btn (siempre sin Ken Burns)
    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    expect(pauseBtn).toHaveAttribute("aria-label", "Pausar galería");
    expect(section).toHaveAttribute("data-reduced-motion", "true");
    expect(rafQueue.size).toBe(1);

    // Cambio en vivo: desactivar reduced motion y volver a activarlo
    act(() => {
      mediaController.setMatches(false);
    });
    expect(section).toHaveAttribute("data-reduced-motion", "false");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

    act(() => {
      mediaController.setMatches(true);
    });
    expect(section).toHaveAttribute("data-reduced-motion", "true");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(pauseBtn.textContent).toBe("▶");
    expect(rafQueue.size).toBe(0);
  });

  it("oculta silenciosamente cualquier imagen que falle al cargar manteniendo fondo #0b1526, scrim, copy y controles intactos (CL-1)", () => {
    const { container } = render(<HeroSection />);
    const slides = Array.from(container.querySelectorAll<HTMLElement>(".slide"));
    const firstImg = slides[0].querySelector("img");
    expect(firstImg).not.toBeNull();

    fireEvent.error(firstImg!);

    expect(slides[0]).toHaveAttribute("data-image-fallback", "true");
    expect(slides[0].querySelector("img")).toBeNull();
    // Las otras 5 imágenes siguen presentes y el contenido del Hero permanece legible
    expect(container.querySelectorAll(".hero-slides .slide img")).toHaveLength(5);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(HERO_COPY.headline);
    expect(screen.getByRole("link", { name: "Cotizar" })).toHaveAttribute("href", "/cotizador");
    expect(screen.getByRole("button", { name: "Pausar galería" })).toBeInTheDocument();
  });

  it("cancela requestAnimationFrame y desconecta listeners de visibilitychange y matchMedia al desmontar (RNF-4)", () => {
    const removeDocListenerSpy = vi.spyOn(document, "removeEventListener");

    const { unmount } = render(<HeroSection />);
    expect(rafQueue.size).toBe(1);

    unmount();

    expect(cancelRafSpy).toHaveBeenCalled();
    expect(rafQueue.size).toBe(0);
    expect(removeDocListenerSpy).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
    expect(mediaController.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );

    removeDocListenerSpy.mockRestore();
  });

  it("audita hero-section.css: 0 colores retirados, stops exactos de .hero-scrim, gradiente 120deg de .oasis-accent, 100svh, despeje móvil >= 96px y reduced motion (RF-2 a RF-7, RNF-2, RNF-3, CL-2, CL-8)", () => {
    const cssPath = path.resolve(process.cwd(), "src/components/hero-section.css");
    const css = fs.readFileSync(cssPath, "utf-8");

    expect(findRetiredPaletteMatches(css)).toEqual([]);

    // 100vh + 100svh y fondo #0b1526
    expect(css).toContain("min-height: 100vh;");
    expect(css).toContain("min-height: 100svh;");
    expect(css).toContain("#0b1526");

    // Crossfade 1.35s y Ken Burns scale(1.0) -> scale(1.06) en 7s ease-out
    expect(css).toContain("opacity 1.35s cubic-bezier(0.4, 0, 0.2, 1)");
    expect(css).toContain("object-position: center 48%;");
    expect(css).toContain("transform: scale(1.0);");
    expect(css).toContain("transition: transform 7s ease-out;");
    expect(css).toContain("transform: scale(1.06);");

    // Velo .hero-scrim exacto
    expect(css).toContain(
      "linear-gradient(180deg, rgba(8, 14, 26, 0.56) 0%, rgba(8, 14, 26, 0.16) 28%, rgba(8, 14, 26, 0.36) 62%, rgba(8, 14, 26, 0.78) 100%)",
    );
    expect(css).toContain(
      "linear-gradient(95deg, rgba(8, 14, 26, 0.72) 0%, rgba(8, 14, 26, 0.36) 48%, rgba(8, 14, 26, 0.08) 100%)",
    );

    // Excepción aprobada de gradiente dorado 120deg solo en .oasis-accent
    expect(css).toContain(
      "linear-gradient(120deg, #fde68a 0%, #fbbf24 55%, #f59e0b 100%)",
    );
    expect(css).toContain("background-clip: text;");

    // Despeje superior >= 96px en .hero-body
    const heroBodyMatch = css.match(/\.hero-body\s*\{[^}]*padding(?:-top)?:\s*(\d+)px/);
    expect(heroBodyMatch).not.toBeNull();
    expect(Number(heroBodyMatch![1])).toBeGreaterThanOrEqual(96);

    // Breakpoint <= 560px compacta .slide-bar a 20px / 32px
    expect(css).toContain("@media (max-width: 560px)");
    expect(css).toContain("width: 20px;");
    expect(css).toContain("width: 32px;");

    // Preferencia de movimiento reducido desactiva Ken Burns y transiciones
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("transform: none");
  });

  it("aplica asentamiento calibrado Openbrief (1350ms, opacity 0.12 -> 1, scale 0.94 -> 1, sin blur ni clip-path) a .hero-slides, respeta prefers-reduced-motion, mantiene Ken Burns intacto y alinea hover .btn-primary a 220ms cubic-bezier(0.44, 0, 0.56, 1) (Spec 015 T3: RF-2, RF-8, RF-12, RNF-1, RNF-2)", () => {
    const cssPath = path.resolve(process.cwd(), "src/components/hero-section.css");
    const css = fs.readFileSync(cssPath, "utf-8");

    // Keyframe swHeroBackdropSettle: opacity 0.12 -> 1 + scale 0.94 -> 1, sin blur, sin clip-path, sin opacity: 0
    const keyframeMatch = css.match(
      /@keyframes\s+swHeroBackdropSettle\s*\{[\s\S]*?\n\}/,
    );
    expect(keyframeMatch).not.toBeNull();
    const keyframeBody = keyframeMatch![0];
    expect(keyframeBody).toContain("opacity: 0.12");
    expect(keyframeBody).toContain("scale(0.94)");
    expect(keyframeBody).toContain("opacity: 1");
    expect(keyframeBody).toContain("scale(1)");
    expect(keyframeBody).not.toMatch(/blur\s*\(/i);
    expect(keyframeBody).not.toMatch(/clip-path/i);
    expect(keyframeBody).not.toMatch(/opacity\s*:\s*0\s*;/);

    // Regla .hero .hero-slides usa swHeroBackdropSettle 1350ms cubic-bezier(0.16, 1, 0.3, 1) both sin opacity: 0
    const slidesBlockMatch = css.match(/\.hero\s+\.hero-slides\s*\{[^}]*\}/);
    expect(slidesBlockMatch).not.toBeNull();
    const slidesBlock = slidesBlockMatch![0];
    expect(slidesBlock).toMatch(
      /animation:\s*swHeroBackdropSettle\s+1350ms\s+cubic-bezier\(0\.16,\s*1,\s*0\.3,\s*1\)\s+both/,
    );
    expect(slidesBlock).not.toMatch(/opacity\s*:\s*0\b/);

    // Hover .btn-primary calibrado a 220ms cubic-bezier(0.44, 0, 0.56, 1) con translateY(-2px) y flecha svg (RF-8)
    const btnPrimaryBlockMatch = css.match(/\.hero\s+\.btn-primary\s*\{[^}]*\}/);
    expect(btnPrimaryBlockMatch).not.toBeNull();
    expect(btnPrimaryBlockMatch![0]).toMatch(
      /220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
    );

    const btnPrimaryHoverMatch = css.match(
      /\.hero\s+\.btn-primary:hover\s*\{[^}]*\}/,
    );
    expect(btnPrimaryHoverMatch).not.toBeNull();
    expect(btnPrimaryHoverMatch![0]).toContain("translateY(-2px)");

    const btnPrimarySvgMatch = css.match(
      /\.hero\s+\.btn-primary\s+svg\s*\{[^}]*\}/,
    );
    expect(btnPrimarySvgMatch).not.toBeNull();
    expect(btnPrimarySvgMatch![0]).toMatch(
      /transform\s+220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
    );

    const btnPrimaryHoverSvgMatch = css.match(
      /\.hero\s+\.btn-primary:hover\s+svg\s*\{[^}]*\}/,
    );
    expect(btnPrimaryHoverSvgMatch).not.toBeNull();
    expect(btnPrimaryHoverSvgMatch![0]).toMatch(/translateX\(/);

    // Reduced motion desactiva animación en .hero-slides y micro-interacción en .btn-primary
    expect(css).toMatch(/\.hero\[data-reduced-motion="true"\]\s+\.hero-slides/);
    const reducedMediaMatch = css.match(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/,
    );
    expect(reducedMediaMatch).not.toBeNull();
    expect(reducedMediaMatch![0]).toContain(".hero .hero-slides");
    expect(reducedMediaMatch![0]).toContain(".hero .btn-primary");
    expect(reducedMediaMatch![0]).toContain(".hero .btn-primary svg");
    expect(reducedMediaMatch![0]).toMatch(/animation:\s*none/);

    // Ken Burns intacto en .hero .slide.active img
    expect(css).toMatch(
      /\.hero\s+\.slide\.active\s+img\s*\{[^}]*transform:\s*scale\(1\.06\)/,
    );
  });

  it("orquesta la cascada pausada RF-3: H1 (620ms, nivel h1) -> subtítulo text (1200ms) -> botón Cotizar (1340ms) -> .slide-controls (1430ms, +90ms stagger) (Spec 015 T3: RF-3, CL-7)", () => {
    const { container } = render(<HeroSection />);

    const heading = container.querySelector<HTMLElement>("h1.hero-title");
    const firstWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="0"]',
    );
    const secondWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="1"]',
    );
    const subtitle = container.querySelector<HTMLElement>("p.hero-subtitle");
    const rightCorner = container.querySelector<HTMLElement>(".hero-right-corner");
    const ctaLink = screen.getByRole("link", { name: "Cotizar" });
    const ctaReveal = ctaLink.closest<HTMLElement>(".sw-scroll-reveal");
    const slideControls = container.querySelector<HTMLElement>(".slide-controls");
    const controlsReveal = slideControls?.closest<HTMLElement>(".sw-scroll-reveal");

    expect(heading).toHaveAttribute("data-reveal-immediate", "true");
    expect(heading).toHaveAttribute("data-reveal-level", "h1");
    expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading}ms`,
    );
    expect(secondWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.heading + REVEAL_H1_WORD_STAGGER_MS}ms`,
    );

    expect(subtitle).toHaveClass("sw-scroll-reveal");
    expect(subtitle).toHaveAttribute("data-reveal-variant", "text");
    expect(subtitle).toHaveAttribute("data-reveal-immediate", "true");
    expect(subtitle?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.subtitle}ms`,
    );

    // .hero-right-corner es contenedor flex normal con dos hijos <ScrollReveal variant="cta"> escalonados +90ms
    expect(rightCorner).not.toBeNull();
    expect(rightCorner).not.toHaveClass("sw-scroll-reveal");

    expect(ctaReveal).not.toBeNull();
    expect(ctaReveal).toHaveAttribute("data-reveal-variant", "cta");
    expect(ctaReveal).toHaveAttribute("data-reveal-immediate", "true");
    expect(ctaReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.cta}ms`,
    );

    expect(slideControls).toHaveAttribute(
      "aria-label",
      "Control de galería de fondo",
    );
    expect(controlsReveal).not.toBeNull();
    expect(controlsReveal).not.toBe(ctaReveal);
    expect(controlsReveal).toHaveAttribute("data-reveal-variant", "cta");
    expect(controlsReveal).toHaveAttribute("data-reveal-immediate", "true");
    expect(controlsReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${HERO_CASCADE_DELAYS_MS.controls}ms`,
    );

    const h1Delay = Number.parseInt(
      firstWord?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const subtitleDelay = Number.parseInt(
      subtitle?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const ctaDelay = Number.parseInt(
      ctaReveal?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );
    const controlsDelay = Number.parseInt(
      controlsReveal?.style.getPropertyValue("--sw-reveal-delay") ?? "0",
      10,
    );

    expect(h1Delay).toBe(620);
    expect(subtitleDelay).toBe(1200);
    expect(ctaDelay).toBe(1340);
    expect(controlsDelay).toBe(1430);
    expect(controlsDelay - ctaDelay).toBe(REVEAL_CTA_STAGGER_MS);
    expect(h1Delay).toBeLessThan(subtitleDelay);
    expect(subtitleDelay).toBeLessThan(ctaDelay);
    expect(ctaDelay).toBeLessThan(controlsDelay);
  });
});
