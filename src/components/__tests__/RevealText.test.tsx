import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  REVEAL_BLOCK_STAGGER_MS,
  REVEAL_H1_WORD_STAGGER_MS,
  REVEAL_H2_WORD_STAGGER_MS,
  REVEAL_OBSERVER_THRESHOLD,
  REVEAL_WORD_MAX_SPREAD_MS,
  REVEAL_WORD_STAGGER_MS,
} from "@/lib/reveal-logic";

type ObserverCallback = (
  entries: IntersectionObserverEntry[],
  observer: IntersectionObserver,
) => void;

interface MockObserverInstance {
  callback: ObserverCallback;
  options?: IntersectionObserverInit;
  observed: Element[];
  disconnect: ReturnType<typeof vi.fn<() => void>>;
  trigger: (
    isIntersecting: boolean,
    target?: Element,
    rectBottom?: number,
  ) => void;
}

type MediaChangeListener = (event: MediaQueryListEvent) => void;

interface MockMediaQueryController {
  setMatches: (next: boolean) => void;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  listenerCount: () => number;
}

let observerInstances: MockObserverInstance[] = [];
let mediaController: MockMediaQueryController;
const originalIntersectionObserver = globalThis.IntersectionObserver;

function installMockIntersectionObserver() {
  observerInstances = [];

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = "0px";
    readonly thresholds = [0];
    private readonly record: MockObserverInstance;

    constructor(callback: ObserverCallback, options?: IntersectionObserverInit) {
      const disconnect = vi.fn<() => void>();
      const observed: Element[] = [];
      this.record = {
        callback,
        options,
        observed,
        disconnect,
        trigger: (
          isIntersecting: boolean,
          target?: Element,
          rectBottom = 100,
        ) => {
          const el = target ?? observed[0];
          const entry = {
            isIntersecting,
            target: el,
            intersectionRatio: isIntersecting ? 1 : 0,
            boundingClientRect: { bottom: rectBottom } as DOMRectReadOnly,
          } as IntersectionObserverEntry;
          callback([entry], this);
        },
      };
      observerInstances.push(this.record);
    }

    observe(target: Element) {
      this.record.observed.push(target);
    }

    unobserve() {}

    disconnect() {
      this.record.disconnect();
    }

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  Object.defineProperty(globalThis, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });
}

function mockMatchMedia(reducedMotion: boolean): MockMediaQueryController {
  let currentMatches = reducedMotion;
  const listeners = new Set<MediaChangeListener>();

  const addEventListener = vi.fn(
    (type: string, listener: MediaChangeListener) => {
      if (type === "change") {
        listeners.add(listener);
      }
    },
  );
  const removeEventListener = vi.fn(
    (type: string, listener: MediaChangeListener) => {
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
    value: vi.fn().mockImplementation((query: string) => {
      if (query === "(prefers-reduced-motion: reduce)") {
        return mql;
      }
      return {
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });

  const controller: MockMediaQueryController = {
    setMatches(next: boolean) {
      currentMatches = next;
      const event = {
        matches: next,
        media: "(prefers-reduced-motion: reduce)",
      } as MediaQueryListEvent;
      for (const listener of Array.from(listeners)) {
        listener(event);
      }
    },
    addEventListener,
    removeEventListener,
    listenerCount: () => listeners.size,
  };

  mediaController = controller;
  return controller;
}

function mockViewportAndRect(
  rectTop: number,
  viewportHeight = 800,
  scrollY = 0,
  height = 60,
  viewportWidth = 1440,
  documentHeight = 2600,
) {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: viewportWidth,
  });
  Object.defineProperty(window, "innerHeight", {
    writable: true,
    configurable: true,
    value: viewportHeight,
  });
  Object.defineProperty(window, "scrollY", {
    writable: true,
    configurable: true,
    value: scrollY,
  });
  Object.defineProperty(document.documentElement, "scrollHeight", {
    writable: true,
    configurable: true,
    value: documentHeight,
  });

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: rectTop,
    bottom: rectTop + height,
    height,
    width: Math.min(600, viewportWidth),
    left: 0,
    right: Math.min(600, viewportWidth),
    x: 0,
    y: rectTop,
    toJSON: () => ({}),
  } as DOMRect);
}

describe("RevealText, ScrollReveal y reveal-runtime (Spec 015 — RF-1, RF-3, RF-5, RF-6, RF-12, RNF-1..3, CL-2, CL-3, CL-5..7)", () => {
  beforeEach(() => {
    installMockIntersectionObserver();
    mockMatchMedia(false);
    mockViewportAndRect(1200, 800, 0, 60, 1440, 2600);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, "IntersectionObserver", {
      writable: true,
      configurable: true,
      value: originalIntersectionObserver,
    });
  });

  describe("RevealText — jerarquía H1/H2, lectura continua, tope +950 ms y preservación de acentos", () => {
    it("infiere data-reveal-level='h2', mantiene aria-label continuo, capa aria-hidden y stagger H2 de 65 ms (RF-5, RNF-3)", () => {
      render(
        <RevealText
          as="h2"
          id="pilares-heading"
          className="home-heading"
          text="Transforma la energía de tu hogar"
        />,
      );

      const heading = screen.getByRole("heading", {
        level: 2,
        name: "Transforma la energía de tu hogar",
      });

      expect(heading).toHaveAttribute("id", "pilares-heading");
      expect(heading).toHaveAttribute("data-reveal-level", "h2");
      expect(heading).toHaveAttribute(
        "aria-label",
        "Transforma la energía de tu hogar",
      );
      expect(heading.textContent).toBe("Transforma la energía de tu hogar");

      const visualLayer = heading.querySelector(".sw-reveal-visual");
      expect(visualLayer).not.toBeNull();
      expect(visualLayer).toHaveAttribute("aria-hidden", "true");

      const words = heading.querySelectorAll<HTMLSpanElement>(".sw-reveal-word");
      expect(words).toHaveLength(6);
      expect(REVEAL_H2_WORD_STAGGER_MS).toBe(65);
      expect(REVEAL_WORD_STAGGER_MS).toBe(65);
      expect(words[0].style.getPropertyValue("--sw-reveal-delay")).toBe("0ms");
      expect(words[1].style.getPropertyValue("--sw-reveal-delay")).toBe("65ms");
      expect(words[2].style.getPropertyValue("--sw-reveal-delay")).toBe("130ms");
    });

    it("infiere data-reveal-level='h1' desde as='h1' con stagger H1 de 70 ms y admite prop explícita level (RF-5)", () => {
      mockViewportAndRect(120, 900, 0, 80, 1440, 2600);

      const { container } = render(
        <>
          <RevealText
            as="h1"
            immediate
            baseDelayMs={620}
            text="Tu hogar un oasis"
          />
          <RevealText
            as="p"
            level="h1"
            baseDelayMs={150}
            text="Declaración destacada"
          />
        </>,
      );

      const h1 = screen.getByRole("heading", { level: 1 });
      expect(h1).toHaveAttribute("data-reveal-level", "h1");
      expect(REVEAL_H1_WORD_STAGGER_MS).toBe(70);
      const h1Words = h1.querySelectorAll<HTMLSpanElement>(".sw-reveal-word");
      expect(h1Words[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "620ms",
      );
      expect(h1Words[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "690ms",
      );
      expect(h1Words[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "760ms",
      );

      const p = container.querySelector("p.sw-reveal-text") as HTMLElement;
      expect(p).toHaveAttribute("data-reveal-level", "h1");
      const pWords = p.querySelectorAll<HTMLSpanElement>(".sw-reveal-word");
      expect(pWords[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "150ms",
      );
      expect(pWords[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "220ms",
      );
    });

    it("aplica el tope determinista baseDelayMs + 950 ms en titulares extensos para H1 y H2 (RF-5, CL-6)", () => {
      const longText = Array.from({ length: 30 }, (_, i) => `palabra${i}`).join(
        " ",
      );
      render(
        <>
          <RevealText as="h1" baseDelayMs={620} text={longText} />
          <RevealText as="h2" baseDelayMs={140} text={longText} />
        </>,
      );

      expect(REVEAL_WORD_MAX_SPREAD_MS).toBe(950);

      const h1 = screen.getByRole("heading", { level: 1 });
      const h1Words = h1.querySelectorAll<HTMLSpanElement>(".sw-reveal-word");
      expect(h1Words).toHaveLength(30);
      expect(h1Words[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "620ms",
      );
      expect(h1Words[29].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "1570ms",
      );

      const h2 = screen.getByRole("heading", { level: 2 });
      const h2Words = h2.querySelectorAll<HTMLSpanElement>(".sw-reveal-word");
      expect(h2Words).toHaveLength(30);
      expect(h2Words[0].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "140ms",
      );
      expect(h2Words[29].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "1090ms",
      );
    });

    it("preserva .oasis-accent, .accent atómico, .sw-resilience-accent y .tabular-num (RF-5)", () => {
      const { container } = render(
        <div>
          <RevealText
            as="h1"
            className="hero-title"
            immediate
            segments={[
              { text: "Tu hogar, un " },
              { text: "oasis", className: "oasis-accent", atomic: true },
              { text: " de luz." },
            ]}
          />
          <RevealText
            as="p"
            className="statement-quote"
            segments={[
              { text: "Tu hogar es un " },
              { text: "oasis de luz", className: "accent", atomic: true },
              { text: "." },
            ]}
          />
          <RevealText
            as="h2"
            segments={[
              { text: "Ingeniería " },
              {
                text: "antisísmica",
                className: "sw-resilience-accent",
                atomic: true,
              },
              { text: " sobre tu techo." },
            ]}
          />
          <RevealText
            as="h2"
            segments={[
              { text: "Instalamos en las " },
              { text: "37", className: "tabular-num", atomic: true },
              { text: " comunas de Santiago" },
            ]}
          />
        </div>,
      );

      const h1 = screen.getByRole("heading", {
        level: 1,
        name: "Tu hogar, un oasis de luz.",
      });
      expect(h1.querySelector(".oasis-accent")?.textContent).toBe("oasis");

      const quote = container.querySelector(".statement-quote");
      expect(quote).toHaveAttribute("data-reveal-level", "h2");
      expect(quote?.querySelector(".accent")?.textContent).toBe("oasis de luz");

      const resilienceH2 = screen.getByRole("heading", {
        level: 2,
        name: "Ingeniería antisísmica sobre tu techo.",
      });
      expect(
        resilienceH2.querySelector(".sw-resilience-accent")?.textContent,
      ).toBe("antisísmica");

      const coverageH2 = screen.getByRole("heading", {
        level: 2,
        name: "Instalamos en las 37 comunas de Santiago",
      });
      expect(coverageH2.querySelector(".tabular-num")?.textContent).toBe("37");
    });

    it("renderiza estado SSR limpio en idle sin clases ocultas ni opacity: 0 (RNF-2)", () => {
      const html = renderToStaticMarkup(
        <RevealText
          as="h1"
          className="hero-title"
          immediate
          segments={[
            { text: "Tu hogar, un " },
            { text: "oasis", className: "oasis-accent", atomic: true },
            { text: " de luz." },
          ]}
        />,
      );

      expect(html).toContain('data-reveal-state="idle"');
      expect(html).toContain('data-reveal-level="h1"');
      expect(html).toContain('aria-label="Tu hogar, un oasis de luz."');
      expect(html).not.toContain("sw-reveal-text--hidden");
      expect(html).not.toContain("sw-reveal-text--immediate-active");
      expect(html).not.toContain("opacity:0");
      expect(html).not.toContain("opacity: 0");
    });
  });

  describe("RevealText — modo immediate, márgenes adaptables (-135/-64/-48 px), recarga desplazada y movimiento reducido", () => {
    it("en modo immediate sobre el pliegue activa sw-reveal-text--immediate-active sin IntersectionObserver (RF-3)", () => {
      mockViewportAndRect(120, 900, 0, 80, 1440, 2600);

      render(
        <RevealText
          as="h1"
          immediate
          baseDelayMs={620}
          text="Reduce tu cuenta con energía solar."
        />,
      );

      const h1 = screen.getByRole("heading", { level: 1 });
      expect(h1).toHaveAttribute("data-reveal-state", "visible");
      expect(h1).toHaveClass("sw-reveal-text--immediate-active");
      expect(observerInstances).toHaveLength(0);
    });

    it("aplica rootMargin adaptable según dimensiones del viewport (-135 px desktop, -64 px baja altura, -48 px móvil) (RF-6, CL-3)", () => {
      // Desktop estándar 1440x900 -> -135px
      mockViewportAndRect(1400, 900, 0, 60, 1440, 3000);
      const desktopRender = render(
        <RevealText as="h2" text="Ingeniería antisísmica sobre tu techo." />,
      );

      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveAttribute("data-reveal-state", "hidden");
      expect(heading).toHaveClass("sw-reveal-text--hidden");
      expect(observerInstances).toHaveLength(1);
      expect(observerInstances[0].options?.threshold).toBe(
        REVEAL_OBSERVER_THRESHOLD,
      );
      expect(
        Number(observerInstances[0].options?.threshold),
      ).toBeLessThanOrEqual(0.06);
      expect(observerInstances[0].options?.rootMargin).toBe(
        "0px 0px -135px 0px",
      );

      act(() => {
        observerInstances[0].trigger(true);
      });
      expect(heading).toHaveAttribute("data-reveal-state", "visible");
      expect(heading).toHaveClass("sw-reveal-text--visible");
      expect(observerInstances[0].disconnect).toHaveBeenCalledTimes(1);
      desktopRender.unmount();

      // Desktop/tableta baja altura 1280x700 -> -64px
      observerInstances = [];
      mockViewportAndRect(1100, 700, 0, 60, 1280, 3000);
      const shortRender = render(
        <ScrollReveal variant="card">
          <div>Bloque baja altura</div>
        </ScrollReveal>,
      );
      expect(observerInstances).toHaveLength(1);
      expect(observerInstances[0].options?.rootMargin).toBe(
        "0px 0px -64px 0px",
      );
      shortRender.unmount();

      // Móvil 360x640 -> -48px
      observerInstances = [];
      mockViewportAndRect(1100, 640, 0, 60, 360, 3000);
      const mobileRender = render(
        <ScrollReveal variant="card">
          <div>Bloque móvil</div>
        </ScrollReveal>,
      );
      expect(observerInstances).toHaveLength(1);
      expect(observerInstances[0].options?.rootMargin).toBe(
        "0px 0px -48px 0px",
      );
      mobileRender.unmount();
    });

    it("en carga inicial scrollY=0 mantiene oculto un bloque de scroll dentro de la franja inferior (-135px) hasta desplazarse (RF-6)", () => {
      // Viewport 1440x900 -> cutoffY = 765; bloque en rectTop = 810 queda esperando scroll
      mockViewportAndRect(810, 900, 0, 80, 1440, 3200);

      const { container } = render(
        <ScrollReveal variant="card">
          <div>Tarjeta en borde inferior</div>
        </ScrollReveal>,
      );

      const wrapper = container.firstElementChild as HTMLElement;
      expect(wrapper).toHaveAttribute("data-reveal-state", "hidden");
      expect(observerInstances).toHaveLength(1);
    });

    it("muestra visible-static sin animar titulares sobrepasados o visibles tras recarga desplazada / #hash (CL-5)", () => {
      mockViewportAndRect(-240, 800, 1200, 60, 1440, 3000);

      render(<RevealText as="h2" text="Servicio de postventa" />);

      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveAttribute("data-reveal-state", "visible");
      expect(heading).not.toHaveClass("sw-reveal-text--hidden");
      expect(heading).not.toHaveClass("sw-reveal-text--immediate-active");
      expect(observerInstances).toHaveLength(0);
    });

    it("presenta de inmediato en estado final nítido bajo prefers-reduced-motion inicial y sin observer (RF-12, CL-2)", () => {
      mockMatchMedia(true);
      mockViewportAndRect(120, 800, 0, 60, 1440, 2600);

      render(
        <>
          <RevealText as="h1" immediate text="Portada principal" />
          <RevealText as="h2" text="Sección inferior" />
        </>,
      );

      const h1 = screen.getByRole("heading", { level: 1 });
      const h2 = screen.getByRole("heading", { level: 2 });

      expect(h1).toHaveAttribute("data-reveal-state", "visible");
      expect(h1).not.toHaveClass("sw-reveal-text--immediate-active");
      expect(h2).toHaveAttribute("data-reveal-state", "visible");
      expect(h2).not.toHaveClass("sw-reveal-text--hidden");
      expect(observerInstances).toHaveLength(0);
    });
  });

  describe("reveal-runtime — despachador compartido, salvaguarda 160 px y prefers-reduced-motion en vivo (RF-6, RF-12, CL-2, CL-3, CL-5)", () => {
    it("comparte un único listener pasivo scroll/resize + un matchMedia y revela elementos ocultos al llegar a 160 px del fondo limpiando al vaciarse", () => {
      const addWindowSpy = vi.spyOn(window, "addEventListener");
      const removeWindowSpy = vi.spyOn(window, "removeEventListener");

      // Ambos elementos están ocultos bajo el pliegue al montar (scrollY = 0, doc = 2200)
      mockViewportAndRect(1400, 900, 0, 120, 1440, 2200);

      const { container } = render(
        <div>
          <RevealText as="h2" text="Cierre panorámico" />
          <ScrollReveal variant="pill">
            <span>Comienza tu proyecto</span>
          </ScrollReveal>
        </div>,
      );

      const heading = screen.getByRole("heading", { level: 2 });
      const pill = container.querySelector(
        '[data-reveal-variant="pill"]',
      ) as HTMLElement;

      expect(heading).toHaveAttribute("data-reveal-state", "hidden");
      expect(pill).toHaveAttribute("data-reveal-state", "hidden");

      const scrollAddCalls = addWindowSpy.mock.calls.filter(
        ([event]) => event === "scroll",
      );
      const resizeAddCalls = addWindowSpy.mock.calls.filter(
        ([event]) => event === "resize",
      );
      expect(scrollAddCalls).toHaveLength(1);
      expect(scrollAddCalls[0][2]).toEqual({ passive: true });
      expect(resizeAddCalls).toHaveLength(1);
      expect(resizeAddCalls[0][2]).toEqual({ passive: true });
      expect(mediaController.listenerCount()).toBe(1);

      // El usuario se desplaza hasta 150px del final del documento (1150 + 900 = 2050 >= 2200 - 160 = 2040)
      mockViewportAndRect(780, 900, 1150, 120, 1440, 2200);
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });

      expect(heading).toHaveAttribute("data-reveal-state", "visible");
      expect(heading).not.toHaveClass("sw-reveal-text--hidden");
      expect(pill).toHaveAttribute("data-reveal-state", "visible");
      expect(pill).not.toHaveClass("sw-scroll-reveal--hidden");
      expect(observerInstances[0].disconnect).toHaveBeenCalledTimes(1);
      expect(observerInstances[1].disconnect).toHaveBeenCalledTimes(1);

      // Al quedar 0 objetivos pendientes, los listeners globales se desconectan (0 fugas)
      const scrollRemoveCalls = removeWindowSpy.mock.calls.filter(
        ([event]) => event === "scroll",
      );
      const resizeRemoveCalls = removeWindowSpy.mock.calls.filter(
        ([event]) => event === "resize",
      );
      expect(scrollRemoveCalls).toHaveLength(1);
      expect(resizeRemoveCalls).toHaveLength(1);
      expect(mediaController.listenerCount()).toBe(0);
    });

    it("reacciona en vivo cuando prefers-reduced-motion: reduce cambia a true revelando al instante elementos aún en hidden (RF-12, CL-2)", () => {
      mockViewportAndRect(1500, 900, 0, 100, 1440, 3000);

      const { container } = render(
        <div>
          <RevealText as="h2" text="Titular aún oculto" />
          <ScrollReveal variant="card">
            <div>Tarjeta aún oculta</div>
          </ScrollReveal>
        </div>,
      );

      const heading = screen.getByRole("heading", { level: 2 });
      const card = container.querySelector(
        '[data-reveal-variant="card"]',
      ) as HTMLElement;

      expect(heading).toHaveAttribute("data-reveal-state", "hidden");
      expect(card).toHaveAttribute("data-reveal-state", "hidden");
      expect(mediaController.listenerCount()).toBe(1);

      // Activación en vivo de prefers-reduced-motion: reduce
      act(() => {
        mediaController.setMatches(true);
      });

      expect(heading).toHaveAttribute("data-reveal-state", "visible");
      expect(heading).not.toHaveClass("sw-reveal-text--hidden");
      expect(heading).not.toHaveClass("sw-reveal-text--immediate-active");
      expect(card).toHaveAttribute("data-reveal-state", "visible");
      expect(card).not.toHaveClass("sw-scroll-reveal--hidden");
      expect(card).not.toHaveClass("sw-scroll-reveal--immediate-active");
      expect(observerInstances[0].disconnect).toHaveBeenCalledTimes(1);
      expect(observerInstances[1].disconnect).toHaveBeenCalledTimes(1);
      expect(mediaController.listenerCount()).toBe(0);
    });

    it("limpia todos los listeners compartidos al desmontar componentes aún pendientes sin revelar", () => {
      const removeWindowSpy = vi.spyOn(window, "removeEventListener");
      mockViewportAndRect(1600, 900, 0, 100, 1440, 3000);

      const { unmount } = render(
        <div>
          <RevealText as="h2" text="Pendiente 1" />
          <ScrollReveal variant="text">
            <p>Pendiente 2</p>
          </ScrollReveal>
        </div>,
      );

      expect(mediaController.listenerCount()).toBe(1);
      unmount();

      expect(mediaController.listenerCount()).toBe(0);
      expect(
        removeWindowSpy.mock.calls.filter(([event]) => event === "scroll"),
      ).toHaveLength(1);
      expect(
        removeWindowSpy.mock.calls.filter(([event]) => event === "resize"),
      ).toHaveLength(1);
    });
  });

  describe("ScrollReveal — variantes (eyebrow, pill, text, cta, card), as='aside', móvil 360px y accesibilidad", () => {
    it("renderiza SSR en estado idle sin opacity: 0 con variant='card' por defecto y stagger de 140 ms (RF-6, RNF-2)", () => {
      const html = renderToStaticMarkup(
        <ScrollReveal staggerIndex={2}>
          <p>Tarjeta editorial</p>
        </ScrollReveal>,
      );

      expect(REVEAL_BLOCK_STAGGER_MS).toBe(140);
      expect(html).toContain('data-reveal-state="idle"');
      expect(html).toContain('data-reveal-variant="card"');
      expect(html).not.toContain("sw-scroll-reveal--hidden");
      expect(html).not.toContain("sw-scroll-reveal--immediate-active");
      expect(html).not.toContain("opacity:0");
      expect(html).not.toContain("opacity: 0");
      expect(html).toContain("--sw-reveal-delay:280ms");
    });

    it("soporta todas las variantes (eyebrow, pill, text, cta, card) y etiqueta as='aside' en cascada inmediata (RF-3, RF-5, RF-6)", () => {
      mockViewportAndRect(220, 900, 0, 60, 1440, 2600);

      const { container } = render(
        <div>
          <ScrollReveal variant="eyebrow" immediate delayMs={0}>
            <span>Propósito</span>
          </ScrollReveal>
          <ScrollReveal variant="pill" immediate delayMs={400}>
            <span>Insignia traslúcida</span>
          </ScrollReveal>
          <ScrollReveal variant="text" immediate delayMs={1200}>
            <p>Subtítulo</p>
          </ScrollReveal>
          <ScrollReveal variant="cta" immediate delayMs={1340}>
            <button type="button">Cotizar</button>
          </ScrollReveal>
          <ScrollReveal
            as="aside"
            variant="card"
            immediate
            delayMs={480}
            staggerIndex={1}
          >
            <div>Columna producto</div>
          </ScrollReveal>
        </div>,
      );

      const reveals = container.querySelectorAll<HTMLElement>(".sw-scroll-reveal");
      expect(reveals).toHaveLength(5);

      expect(reveals[0]).toHaveAttribute("data-reveal-variant", "eyebrow");
      expect(reveals[1]).toHaveAttribute("data-reveal-variant", "pill");
      expect(reveals[2]).toHaveAttribute("data-reveal-variant", "text");
      expect(reveals[3]).toHaveAttribute("data-reveal-variant", "cta");
      expect(reveals[4]).toHaveAttribute("data-reveal-variant", "card");
      expect(reveals[4].tagName).toBe("ASIDE");

      for (const el of reveals) {
        expect(el).toHaveAttribute("data-reveal-state", "visible");
        expect(el).toHaveClass("sw-scroll-reveal--immediate-active");
      }

      expect(reveals[1].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "400ms",
      );
      expect(reveals[2].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "1200ms",
      );
      expect(reveals[3].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "1340ms",
      );
      // 480 + 1 * 140 = 620ms
      expect(reveals[4].style.getPropertyValue("--sw-reveal-delay")).toBe(
        "620ms",
      );
      expect(observerInstances).toHaveLength(0);
    });

    it("cambia automáticamente a scroll con scrollDelayMs y stagger 140 ms cuando una tarjeta immediate cae bajo el pliegue en móvil 360px (RF-6, CL-3)", () => {
      mockViewportAndRect(760, 640, 0, 220, 360, 2400);

      const { container } = render(
        <ScrollReveal
          variant="card"
          immediate
          delayMs={750}
          scrollDelayMs={0}
          staggerIndex={1}
        >
          <div>Tarjeta móvil</div>
        </ScrollReveal>,
      );

      const wrapper = container.firstElementChild as HTMLElement;
      expect(wrapper).toHaveAttribute("data-reveal-state", "hidden");
      expect(wrapper).toHaveClass("sw-scroll-reveal--hidden");
      expect(wrapper).not.toHaveClass("sw-scroll-reveal--immediate-active");
      // Usa scrollDelayMs (0) + staggerIndex (1) * 140 = 140ms
      expect(wrapper.style.getPropertyValue("--sw-reveal-delay")).toBe("140ms");
      expect(observerInstances).toHaveLength(1);
      expect(observerInstances[0].options?.threshold).toBe(
        REVEAL_OBSERVER_THRESHOLD,
      );
      expect(observerInstances[0].options?.rootMargin).toBe(
        "0px 0px -48px 0px",
      );

      act(() => {
        observerInstances[0].trigger(true);
      });

      expect(wrapper).toHaveAttribute("data-reveal-state", "visible");
      expect(wrapper).toHaveClass("sw-scroll-reveal--visible");
      expect(observerInstances[0].disconnect).toHaveBeenCalledTimes(1);
    });

    it("permite clics y foco por teclado en controles interactivos durante los retardos iniciales de cascada (RNF-3, CL-7)", () => {
      mockViewportAndRect(220, 900, 0, 60, 1440, 2600);
      const onClick = vi.fn();

      render(
        <ScrollReveal variant="cta" immediate delayMs={1340}>
          <button type="button" onClick={onClick}>
            Cotiza tu proyecto
          </button>
        </ScrollReveal>,
      );

      const button = screen.getByRole("button", { name: "Cotiza tu proyecto" });
      button.focus();
      expect(document.activeElement).toBe(button);
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("soporta delay heredado en segundos y muestra visible-static en recarga desplazada / #hash (CL-5)", () => {
      mockViewportAndRect(300, 800, 900, 60, 1440, 2600);

      const { container } = render(
        <ScrollReveal delay={0.18}>
          <p>Ya visible tras recarga desplazada</p>
        </ScrollReveal>,
      );

      const wrapper = container.firstElementChild as HTMLElement;
      expect(wrapper).toHaveAttribute("data-reveal-state", "visible");
      expect(wrapper).not.toHaveClass("sw-scroll-reveal--hidden");
      expect(wrapper).not.toHaveClass("sw-scroll-reveal--immediate-active");
      expect(wrapper.style.getPropertyValue("--sw-reveal-delay")).toBe("180ms");
      expect(observerInstances).toHaveLength(0);
    });

    it("mantiene visibilidad inmediata sin animación bajo prefers-reduced-motion y sin IntersectionObserver (RF-12)", () => {
      mockMatchMedia(true);
      mockViewportAndRect(1500, 800, 0, 60, 1440, 2600);

      const { container, rerender } = render(
        <ScrollReveal variant="card" immediate delayMs={480}>
          <p>Movimiento reducido</p>
        </ScrollReveal>,
      );

      expect(container.firstElementChild).toHaveAttribute(
        "data-reveal-state",
        "visible",
      );
      expect(container.firstElementChild).not.toHaveClass(
        "sw-scroll-reveal--immediate-active",
      );
      expect(observerInstances).toHaveLength(0);

      mockMatchMedia(false);
      Object.defineProperty(globalThis, "IntersectionObserver", {
        writable: true,
        configurable: true,
        value: undefined,
      });

      rerender(
        <ScrollReveal key="no-io">
          <p>Sin observer</p>
        </ScrollReveal>,
      );

      expect(container.firstElementChild).toHaveAttribute(
        "data-reveal-state",
        "visible",
      );
    });
  });

  describe("Auditoría de src/components/reveal.css (RF-1, RF-3, RF-5, RF-6, RF-12, RNF-1, RNF-3, RNF-4)", () => {
    it("cumple paleta oficial (0 colores retirados), 0 uppercase, 0 pointer-events: none y jerarquía Openbrief exacta", () => {
      const css = readFileSync(
        resolve(process.cwd(), "src/components/reveal.css"),
        "utf-8",
      );

      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(css).not.toMatch(/background-clip:\s*text/i);
      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
      expect(css).not.toMatch(/pointer-events:\s*none/i);
      expect(css).not.toMatch(
        /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\*\s*[,{]/,
      );

      // Curva maestra única
      expect(css).toContain("cubic-bezier(0.16, 1, 0.3, 1)");

      // Jerarquía H1 (850ms, blur 14px en carga inicial, y 38px) y H2 (850ms, GPU composite-only sin blur en scroll, y 28px)
      expect(css).toContain('[data-reveal-level="h1"]');
      expect(css).toContain("blur(14px)");
      expect(css).toContain("translate3d(0, 38px, 0)");
      expect(css).not.toContain("blur(12px)");
      expect(css).toContain("translate3d(0, 28px, 0)");
      expect(css).toContain("850ms");

      // Nivel 3: text / eyebrow (850ms, GPU composite-only sin blur en scroll, y 14px, sin scale)
      expect(css).toContain('data-reveal-variant="text"');
      expect(css).toContain('data-reveal-variant="eyebrow"');
      expect(css).not.toContain("blur(8px)");
      expect(css).toContain("translate3d(0, 14px, 0)");

      // Nivel 4: pill (850ms, y 12px, scale 0.90, sin blur)
      expect(css).toContain('data-reveal-variant="pill"');
      expect(css).toContain("translate3d(0, 12px, 0) scale(0.90)");

      // CTA (850ms, y 24px, scale 0.95, sin blur)
      expect(css).toContain('data-reveal-variant="cta"');
      expect(css).toContain("translate3d(0, 24px, 0) scale(0.95)");

      // Tarjetas / bloques (1200ms, y 46px, scale 0.965, sin blur)
      expect(css).toContain("1200ms");
      expect(css).toContain("translate3d(0, 46px, 0) scale(0.965)");
      expect(css).toContain("sw-scroll-reveal--immediate-active");

      // Sin valores heredados retirados de Spec 011 (blur 11px en titulares, blur 4px en tarjetas, 1050ms, 900ms, 700ms)
      expect(css).not.toContain("blur(11px)");
      expect(css).not.toContain("blur(4px)");
      expect(css).not.toContain("1050ms");
      expect(css).not.toContain("900ms");
      expect(css).not.toContain("700ms");

      // Verificar que los bloques de card, pill y cta NO contienen filter: blur
      const cardKeyframeMatch = css.match(
        /@keyframes\s+swScrollRevealCardIn\s*\{[\s\S]*?\n\}/,
      );
      expect(cardKeyframeMatch).not.toBeNull();
      expect(cardKeyframeMatch?.[0]).not.toMatch(/blur\(/i);

      const pillKeyframeMatch = css.match(
        /@keyframes\s+swScrollRevealPillIn\s*\{[\s\S]*?\n\}/,
      );
      expect(pillKeyframeMatch).not.toBeNull();
      expect(pillKeyframeMatch?.[0]).not.toMatch(/blur\(/i);

      const ctaKeyframeMatch = css.match(
        /@keyframes\s+swScrollRevealCtaIn\s*\{[\s\S]*?\n\}/,
      );
      expect(ctaKeyframeMatch).not.toBeNull();
      expect(ctaKeyframeMatch?.[0]).not.toMatch(/blur\(/i);

      // Verificar que el keyframe de text/eyebrow NO contiene scale() ni filter: blur en scroll
      const textKeyframeMatch = css.match(
        /@keyframes\s+swScrollRevealTextIn\s*\{[\s\S]*?\n\}/,
      );
      expect(textKeyframeMatch).not.toBeNull();
      expect(textKeyframeMatch?.[0]).not.toMatch(/blur\(/i);
      expect(textKeyframeMatch?.[0]).not.toMatch(/scale\(/i);

      expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    });
  });
});
