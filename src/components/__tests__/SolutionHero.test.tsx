import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SolutionHero } from "@/components/SolutionHero";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import { HERO_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import { SOLUTION_KEYS, SOLUTIONS_CATALOG } from "@/lib/solutions-data";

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

describe("SolutionHero (RF-13 a RF-15, RNF-1 a RNF-3, RNF-5, CL-1, CL-3 a CL-5)", () => {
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

  it.each(SOLUTION_KEYS)(
    "renderiza <section class='hero panelios-hero'> sin <header> ni #quoteModal con copy literal, .oasis-accent y CTA Cotizar -> /cotizador para %s (RF-13, RF-15, RNF-1 a RNF-3)",
    (solutionKey) => {
      const spec = SOLUTIONS_CATALOG[solutionKey];
      const { container } = render(<SolutionHero spec={spec} />);

      expect(container.querySelector("header")).toBeNull();
      expect(container.querySelector("#quoteModal")).toBeNull();
      expect(container.querySelector("form")).toBeNull();

      const section = container.querySelector<HTMLElement>("section.hero");
      expect(section).not.toBeNull();
      expect(section).toHaveClass("hero", "panelios-hero");
      expect(section).toHaveAttribute("data-solution-hero", spec.id);
      expect(section).toHaveAttribute("data-navbar-hero", "true");
      expect(section).toHaveAttribute("data-reduced-motion", "false");
      expect(section).toHaveAttribute("aria-label", `Portada ${spec.title}`);

      const heading = screen.getByRole("heading", { level: 1 });
      expect(heading).toHaveClass("hero-title");
      expect(heading.textContent).toBe(spec.hero.headline);

      const accent = heading.querySelector("span.oasis-accent");
      expect(accent).not.toBeNull();
      expect(accent?.textContent).toBe(spec.hero.titleAccent);

      const subtitle = container.querySelector("p.hero-subtitle");
      expect(subtitle?.textContent).toBe(spec.hero.subtitle);

      const ctaLink = screen.getByRole("link", { name: "Cotizar" });
      expect(ctaLink).toHaveAttribute("href", "/cotizador");
      expect(ctaLink).toHaveClass("btn-primary");
      const ctaSvg = ctaLink.querySelector("svg");
      expect(ctaSvg).not.toBeNull();
      expect(ctaSvg).toHaveAttribute("aria-hidden", "true");

      expect(container.textContent).not.toMatch(/solar\s*wave/i);
      expect(container.textContent).not.toContain("%");
    },
  );

  it("renderiza exactamente 3 diapositivas con alt descriptivos expuestos al árbol de accesibilidad, loading eager/lazy y .hero-scrim (RF-13, RNF-3, RNF-5)", () => {
    const spec = SOLUTIONS_CATALOG["on-grid"];
    const { container } = render(<SolutionHero spec={spec} />);

    const slidesWrap = container.querySelector(".hero-slides");
    expect(slidesWrap).not.toBeNull();
    expect(slidesWrap).not.toHaveAttribute("aria-hidden", "true");

    const scrim = container.querySelector(".hero-scrim");
    expect(scrim).not.toBeNull();
    expect(scrim).toHaveAttribute("aria-hidden", "true");

    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );
    expect(slides).toHaveLength(3);
    expect(slides[0]).toHaveClass("active");
    expect(slides[0]).not.toHaveAttribute("aria-hidden", "true");
    expect(slides[1]).not.toHaveClass("active");
    expect(slides[1]).toHaveAttribute("aria-hidden", "true");
    expect(slides[2]).not.toHaveClass("active");
    expect(slides[2]).toHaveAttribute("aria-hidden", "true");

    // La diapositiva activa queda expuesta al lector de pantalla con su alt descriptivo
    const accessibleImg = screen.getByRole("img");
    expect(accessibleImg).toHaveAttribute("src", spec.hero.slides[0].src);
    expect(accessibleImg).toHaveAttribute("alt", spec.hero.slides[0].alt);

    const images = Array.from(
      container.querySelectorAll<HTMLImageElement>(".hero-slides .slide img"),
    );
    expect(images).toHaveLength(3);
    images.forEach((img, index) => {
      expect(img).toHaveAttribute("src", spec.hero.slides[index].src);
      expect(img).toHaveAttribute("alt", spec.hero.slides[index].alt);
      expect(img).toHaveAttribute("decoding", "async");
    });
    expect(images[0]).toHaveAttribute("loading", "eager");
    expect(images[1]).toHaveAttribute("loading", "lazy");
    expect(images[2]).toHaveAttribute("loading", "lazy");
  });

  it("avanza el carrusel de 3 diapositivas cada 5200 ms con dt <= 100 ms, actualiza las 3 barras y rota cíclicamente 3 -> 1 (RF-14, RNF-5)", () => {
    const spec = SOLUTIONS_CATALOG["off-grid"];
    const { container } = render(<SolutionHero spec={spec} />);

    const controls = container.querySelector(".slide-controls");
    expect(controls).toHaveAttribute("aria-label", "Control de galería de fondo");

    const bars = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".slide-bar"),
    );
    const fills = Array.from(
      container.querySelectorAll<HTMLElement>(".slide-bar-fill"),
    );
    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );

    expect(bars).toHaveLength(3);
    expect(fills).toHaveLength(3);
    bars.forEach((bar, index) => {
      expect(bar).toHaveAttribute("aria-label", `Foto ${index + 1}`);
    });
    expect(bars[0]).toHaveClass("active");
    expect(bars[0]).toHaveAttribute("aria-current", "true");
    expect(bars[1]).not.toHaveAttribute("aria-current");
    expect(bars[2]).not.toHaveAttribute("aria-current");

    // Primer frame establece baseline (dt = 0)
    flushRaf(1000);
    expect(fills[0].style.width).toBe("0%");

    // Salto grande (5000 ms) acotado a dt <= 100 ms
    flushRaf(6000);
    expect(slides[0]).toHaveClass("active");
    expect(Number.parseFloat(fills[0].style.width)).toBeCloseTo(
      (100 / 5200) * 100,
      2,
    );

    // Completar 51 ticks restantes de 100 ms -> 5200 ms exactos -> pasa a slide 1
    let now = 6000;
    for (let i = 0; i < 51; i += 1) {
      now += 100;
      flushRaf(now);
    }

    expect(slides[1]).toHaveClass("active");
    expect(slides[0]).not.toHaveClass("active");
    expect(bars[1]).toHaveClass("active");
    expect(bars[1]).toHaveAttribute("aria-current", "true");
    expect(bars[0]).not.toHaveAttribute("aria-current");
    expect(fills[0].style.width).toBe("100%");
    expect(fills[1].style.width).toBe("0%");
    expect(fills[2].style.width).toBe("0%");
    expect(screen.getByRole("img")).toHaveAttribute(
      "alt",
      spec.hero.slides[1].alt,
    );

    // Avanzar 2 diapositivas más (2 × 52 ticks de 100 ms) para verificar retorno cíclico 3 -> 1
    for (let i = 0; i < 2 * 52; i += 1) {
      now += 100;
      flushRaf(now);
    }

    expect(slides[0]).toHaveClass("active");
    expect(bars[0]).toHaveClass("active");
    expect(bars[0]).toHaveAttribute("aria-current", "true");
    expect(fills[0].style.width).toBe("0%");
    expect(fills[1].style.width).toBe("0%");
    expect(fills[2].style.width).toBe("0%");
  });

  it("permite selección manual vía .slide-bar y alternar pausa/reanudación con .pause-btn (RF-14, RNF-3)", async () => {
    const user = userEvent.setup();
    const spec = SOLUTIONS_CATALOG.hibrido;
    const { container } = render(<SolutionHero spec={spec} />);

    const bar3 = screen.getByRole("button", { name: "Foto 3" });
    await user.click(bar3);

    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );
    const fills = Array.from(
      container.querySelectorAll<HTMLElement>(".slide-bar-fill"),
    );
    expect(slides[2]).toHaveClass("active");
    expect(bar3).toHaveClass("active");
    expect(bar3).toHaveAttribute("aria-current", "true");
    expect(fills[0].style.width).toBe("100%");
    expect(fills[1].style.width).toBe("100%");
    expect(fills[2].style.width).toBe("0%");
    expect(screen.getByRole("img")).toHaveAttribute(
      "alt",
      spec.hero.slides[2].alt,
    );

    const pauseBtn = screen.getByRole("button", { name: "Pausar galería" });
    expect(pauseBtn).toHaveClass("pause-btn");
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

    // Avanzar a 2600 ms (50 %) antes de pausar
    flushRaf(1000);
    for (let i = 1; i <= 26; i += 1) {
      flushRaf(1000 + i * 100);
    }
    expect(Number.parseFloat(fills[2].style.width)).toBeCloseTo(50, 1);

    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("▶");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(pauseBtn).toHaveAttribute("aria-label", "Reanudar galería");
    expect(rafQueue.size).toBe(0);
    expect(Number.parseFloat(fills[2].style.width)).toBeCloseTo(50, 1);

    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    expect(pauseBtn).toHaveAttribute("aria-label", "Pausar galería");
    expect(rafQueue.size).toBe(1);
  });

  it("pausa automáticamente cuando document.hidden es true y respeta la pausa manual al volver a primer plano (RF-14, CL-5)", async () => {
    const user = userEvent.setup();
    render(<SolutionHero spec={SOLUTIONS_CATALOG["on-grid"]} />);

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

    // Pausa manual combinada con cambio de pestaña: NO debe reanudar automáticamente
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

  it("bajo prefers-reduced-motion: reduce inicia pausado sin Ken Burns, permite control manual y reacciona en vivo a matchMedia (RF-14, RNF-5, CL-5)", async () => {
    const user = userEvent.setup();
    mediaController = setupMockMatchMedia(true);

    const { container } = render(
      <SolutionHero spec={SOLUTIONS_CATALOG["off-grid"]} />,
    );
    const section = container.querySelector<HTMLElement>("section.hero");
    const pauseBtn = screen.getByRole("button", { name: "Reanudar galería" });

    expect(section).toHaveAttribute("data-reduced-motion", "true");
    expect(pauseBtn.textContent).toBe("▶");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "true");
    expect(rafQueue.size).toBe(0);

    // Cambio manual vía .slide-bar mantiene data-reduced-motion="true"
    await user.click(screen.getByRole("button", { name: "Foto 2" }));
    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );
    expect(slides[1]).toHaveClass("active");
    expect(section).toHaveAttribute("data-reduced-motion", "true");

    // Reanudación manual con .pause-btn activa avance manteniendo data-reduced-motion="true" (sin Ken Burns)
    await user.click(pauseBtn);
    expect(pauseBtn.textContent).toBe("❚❚");
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    expect(pauseBtn).toHaveAttribute("aria-label", "Pausar galería");
    expect(section).toHaveAttribute("data-reduced-motion", "true");
    expect(rafQueue.size).toBe(1);

    // Cambio en vivo de matchMedia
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

  it("oculta únicamente la imagen rota ante onError manteniendo #0b1526, scrim, copy, CTA y las otras 2 fotos intactas (RF-13, CL-1)", async () => {
    const user = userEvent.setup();
    const spec = SOLUTIONS_CATALOG.hibrido;
    const { container } = render(<SolutionHero spec={spec} />);

    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );
    const firstImg = slides[0].querySelector("img");
    expect(firstImg).not.toBeNull();

    fireEvent.error(firstImg!);

    expect(slides[0]).toHaveAttribute("data-image-fallback", "true");
    expect(slides[0].querySelector("img")).toBeNull();
    expect(slides[1]).toHaveAttribute("data-image-fallback", "false");
    expect(slides[2]).toHaveAttribute("data-image-fallback", "false");
    expect(
      container.querySelectorAll(".hero-slides .slide img"),
    ).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      spec.hero.headline,
    );
    expect(screen.getByRole("link", { name: "Cotizar" })).toHaveAttribute(
      "href",
      "/cotizador",
    );
    expect(
      screen.getByRole("button", { name: "Pausar galería" }),
    ).toBeInTheDocument();

    // Las otras diapositivas continúan operativas al seleccionarlas
    await user.click(screen.getByRole("button", { name: "Foto 2" }));
    expect(slides[1]).toHaveClass("active");
    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      spec.hero.slides[1].src,
    );
  });

  it("reinicia limpiamente el carrusel al índice 0, barras a 0% y fallbacks al cambiar de solución (CL-3)", async () => {
    const user = userEvent.setup();
    const onGrid = SOLUTIONS_CATALOG["on-grid"];
    const offGrid = SOLUTIONS_CATALOG["off-grid"];

    const { container, rerender } = render(<SolutionHero spec={onGrid} />);

    // Seleccionar foto 3 y provocar error en foto 1
    await user.click(screen.getByRole("button", { name: "Foto 3" }));
    const onGridFirstImg = container.querySelector<HTMLImageElement>(
      '.hero-slides .slide[data-slide-index="0"] img',
    );
    expect(onGridFirstImg).not.toBeNull();
    fireEvent.error(onGridFirstImg!);

    expect(
      container.querySelector('.hero-slides .slide[data-slide-index="2"]'),
    ).toHaveClass("active");
    expect(
      container.querySelector('.hero-slides .slide[data-slide-index="0"]'),
    ).toHaveAttribute("data-image-fallback", "true");

    // Cambiar de solución -> debe resetear a índice 0, barras 0 % y limpiar errores
    rerender(<SolutionHero spec={offGrid} />);

    const section = container.querySelector<HTMLElement>("section.hero");
    expect(section).toHaveAttribute("data-solution-hero", "off-grid");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      offGrid.hero.headline,
    );

    const slides = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-slides .slide"),
    );
    const bars = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".slide-bar"),
    );
    const fills = Array.from(
      container.querySelectorAll<HTMLElement>(".slide-bar-fill"),
    );

    expect(slides[0]).toHaveClass("active");
    expect(slides[1]).not.toHaveClass("active");
    expect(slides[2]).not.toHaveClass("active");
    expect(slides[0]).toHaveAttribute("data-image-fallback", "false");
    expect(
      container.querySelectorAll(".hero-slides .slide img"),
    ).toHaveLength(3);
    expect(screen.getByRole("img")).toHaveAttribute(
      "src",
      offGrid.hero.slides[0].src,
    );
    expect(bars[0]).toHaveClass("active");
    expect(bars[0]).toHaveAttribute("aria-current", "true");
    expect(fills[0].style.width).toBe("0%");
    expect(fills[1].style.width).toBe("0%");
    expect(fills[2].style.width).toBe("0%");
  });

  it("cancela requestAnimationFrame y desconecta listeners de visibilitychange y matchMedia al desmontar (RNF-5)", () => {
    const removeDocListenerSpy = vi.spyOn(document, "removeEventListener");

    const { unmount } = render(
      <SolutionHero spec={SOLUTIONS_CATALOG["on-grid"]} />,
    );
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

  it("conserva intacta la única regla background-clip: text (.hero .oasis-accent) y 0 colores retirados en hero-section.css (RF-13, RNF-1, RNF-2)", () => {
    const cssPath = path.resolve(
      process.cwd(),
      "src/components/hero-section.css",
    );
    const css = fs.readFileSync(cssPath, "utf-8");

    expect(findRetiredPaletteMatches(css)).toEqual([]);

    const withoutOasisRule = css.replace(
      /\.hero\s+\.oasis-accent\s*\{[^}]*\}/g,
      "",
    );
    expect(withoutOasisRule).not.toMatch(/background-clip:\s*text/i);
  });

  it.each(SOLUTION_KEYS)(
    "orquesta la cascada estrictamente creciente RF-3 en %s: H1 (620ms) -> subtítulo text (1200ms) -> botón Cotizar (1340ms) -> controles +90ms (1430ms) (Spec 015)",
    (solutionKey) => {
      const spec = SOLUTIONS_CATALOG[solutionKey];
      const { container } = render(<SolutionHero spec={spec} />);

      const heading = container.querySelector<HTMLElement>("h1.hero-title");
      const firstWord = heading?.querySelector<HTMLElement>(
        '.sw-reveal-word[data-reveal-word-index="0"]',
      );
      const subtitle = container.querySelector<HTMLElement>("p.hero-subtitle");
      const rightCorner = container.querySelector<HTMLElement>(".hero-right-corner");
      const ctaReveal = rightCorner?.querySelector<HTMLElement>(".hero-cta-reveal");
      const controlsReveal = rightCorner?.querySelector<HTMLElement>(
        ".hero-controls-reveal",
      );

      expect(heading).toHaveAttribute("data-reveal-immediate", "true");
      expect(heading).toHaveAttribute("data-reveal-level", "h1");
      expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${HERO_CASCADE_DELAYS_MS.heading}ms`,
      );

      expect(subtitle).toHaveClass("sw-scroll-reveal");
      expect(subtitle).toHaveAttribute("data-reveal-variant", "text");
      expect(subtitle).toHaveAttribute("data-reveal-immediate", "true");
      expect(subtitle?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${HERO_CASCADE_DELAYS_MS.subtitle}ms`,
      );

      expect(rightCorner).not.toBeNull();
      expect(rightCorner).not.toHaveClass("sw-scroll-reveal");

      expect(ctaReveal).toHaveClass("sw-scroll-reveal");
      expect(ctaReveal).toHaveAttribute("data-reveal-variant", "cta");
      expect(ctaReveal).toHaveAttribute("data-reveal-immediate", "true");
      expect(ctaReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${HERO_CASCADE_DELAYS_MS.cta}ms`,
      );

      expect(controlsReveal).toHaveClass("sw-scroll-reveal");
      expect(controlsReveal).toHaveAttribute("data-reveal-variant", "cta");
      expect(controlsReveal).toHaveAttribute("data-reveal-immediate", "true");
      expect(controlsReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
        `${HERO_CASCADE_DELAYS_MS.controls}ms`,
      );
    },
  );
});
