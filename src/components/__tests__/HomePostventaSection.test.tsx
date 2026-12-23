import fs from "node:fs";
import path from "node:path";
import React from "react";
import {
  act,
  fireEvent,
  render,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomePostventaSection } from "@/components/HomePostventaSection";
import { HOME_POSTVENTA, findForbiddenHomeTerms } from "@/lib/home-data";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  PHOTO_ACCORDION_AUTO_MS,
  resolveNextAccordionIndex,
  shouldAutoAdvanceAccordion,
} from "@/lib/photo-accordion-logic";

const VERIFIED_HOME_NUMBERS = new Set(["5", "100", "37", "24", "7"]);

type IntersectionCallback = (entries: IntersectionObserverEntry[]) => void;

let latestIntersectionCallback: IntersectionCallback | null = null;

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function mockIntersectionObserver() {
  latestIntersectionCallback = null;
  Object.defineProperty(window, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: class MockIntersectionObserver {
      constructor(callback: IntersectionCallback) {
        latestIntersectionCallback = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
}

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
  fireEvent(document, new Event("visibilitychange"));
}

describe("photo-accordion-logic (Spec 010: RF-21, RNF-4)", () => {
  it("define PHOTO_ACCORDION_AUTO_MS en 10 000 ms", () => {
    expect(PHOTO_ACCORDION_AUTO_MS).toBe(10_000);
  });

  it("resuelve correctamente ArrowDown, ArrowRight, ArrowUp, ArrowLeft, Home y End con envolvimiento circular", () => {
    expect(resolveNextAccordionIndex(0, "ArrowDown", 3)).toBe(1);
    expect(resolveNextAccordionIndex(2, "ArrowDown", 3)).toBe(0);
    expect(resolveNextAccordionIndex(1, "ArrowRight", 3)).toBe(2);
    expect(resolveNextAccordionIndex(0, "ArrowUp", 3)).toBe(2);
    expect(resolveNextAccordionIndex(2, "ArrowLeft", 3)).toBe(1);
    expect(resolveNextAccordionIndex(2, "Home", 3)).toBe(0);
    expect(resolveNextAccordionIndex(0, "End", 3)).toBe(2);
    expect(resolveNextAccordionIndex(0, "Enter", 3)).toBeNull();
    expect(resolveNextAccordionIndex(0, "Tab", 3)).toBeNull();
    expect(resolveNextAccordionIndex(0, "ArrowDown", 0)).toBeNull();
  });

  it("permite auto-avance solo cuando no está pausado, sin reduced-motion, visible en pestaña y dentro del viewport", () => {
    expect(
      shouldAutoAdvanceAccordion({
        isPaused: false,
        prefersReducedMotion: false,
        documentHidden: false,
        isInViewport: true,
      }),
    ).toBe(true);

    expect(
      shouldAutoAdvanceAccordion({
        isPaused: true,
        prefersReducedMotion: false,
        documentHidden: false,
        isInViewport: true,
      }),
    ).toBe(false);

    expect(
      shouldAutoAdvanceAccordion({
        isPaused: false,
        prefersReducedMotion: true,
        documentHidden: false,
        isInViewport: true,
      }),
    ).toBe(false);

    expect(
      shouldAutoAdvanceAccordion({
        isPaused: false,
        prefersReducedMotion: false,
        documentHidden: true,
        isInViewport: true,
      }),
    ).toBe(false);

    expect(
      shouldAutoAdvanceAccordion({
        isPaused: false,
        prefersReducedMotion: false,
        documentHidden: false,
        isInViewport: false,
      }),
    ).toBe(false);
  });
});

describe("HomePostventaSection (#postventa — Spec 010: RF-20, RF-21, RNF-1..RNF-4, CL-3, CL-5)", () => {
  beforeEach(() => {
    mockReducedMotion(false);
    mockIntersectionObserver();
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renderiza el copy exacto de RF-21, 3 pilares sin números ni íconos, 3 fotografías limpias aprobadas y 0 CTAs duplicados", () => {
    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa");

    expect(section).not.toBeNull();
    expect(section).toHaveAttribute("data-home-section", "postventa");
    expect(section).not.toHaveAttribute("data-navbar-dark-section");

    const heading = within(section!).getByRole("heading", {
      level: 2,
      name: "Tu inversión solar respaldada por nuestra postventa",
    });
    expect(heading).toBeInTheDocument();

    expect(section!.querySelector("p.home-postventa-intro")).toBeNull();

    // Botón principal invitando a conocer la sección /postventa debajo de las 3 tarjetas
    const postventaLinks = within(section!).getAllByRole("link");
    expect(postventaLinks).toHaveLength(1);
    expect(postventaLinks[0]).toHaveAttribute("href", "/postventa");
    expect(postventaLinks[0]).toHaveTextContent(/Conocer nuestra postventa/i);

    // Sin kickers/eyebrows ni insignias sobre la fotografía
    expect(
      section!.querySelector("[class*='kicker'], [class*='eyebrow'], [class*='pill'], [class*='badge']"),
    ).toBeNull();

    const mediaBox = section!.querySelector<HTMLElement>(".home-postventa-media");
    expect(mediaBox).not.toBeNull();
    expect(mediaBox!.textContent?.trim()).toBe("");
    expect(mediaBox).toHaveAttribute("data-active-pillar", "soporte-dudas");

    const photos = mediaBox!.querySelectorAll<HTMLImageElement>(
      "img.home-postventa-photo",
    );
    expect(photos).toHaveLength(3);
    expect(Array.from(photos).map((img) => img.getAttribute("src"))).toEqual([
      "/assets/postventa/soporte-dudas.jpg",
      "/assets/postventa/monitoreo-uso.jpg",
      "/assets/postventa/respaldo-continuo.jpg",
    ]);

    expect(photos[0]).toHaveAttribute("data-active-photo", "true");
    expect(photos[0].getAttribute("alt")?.length ?? 0).toBeGreaterThan(10);
    expect(photos[1]).toHaveAttribute("data-active-photo", "false");
    expect(photos[1]).toHaveAttribute("alt", "");
    expect(photos[2]).toHaveAttribute("data-active-photo", "false");
    expect(photos[2]).toHaveAttribute("alt", "");

    // Verifica que las 3 fotografías aprobadas existen físicamente en public/assets/postventa/
    for (const item of HOME_POSTVENTA.items) {
      const assetPath = path.resolve(process.cwd(), `public${item.imageSrc}`);
      expect(fs.existsSync(assetPath)).toBe(true);
      expect(fs.statSync(assetPath).size).toBeGreaterThan(0);
    }

    // 3 filas desplegables minimalistas (sin números ni íconos decorativos en los títulos)
    const tablist = within(section!).getByRole("tablist");
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      "Soporte cercano ante cualquier duda",
      "Guía de monitoreo y uso diario",
      "Respaldo continuo de nuestro equipo",
    ]);

    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-expanded", "true");
    expect(tabs[0]).toHaveAttribute("tabindex", "0");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    expect(tabs[1]).toHaveAttribute("aria-expanded", "false");
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");
    expect(tabs[2]).toHaveAttribute("aria-selected", "false");
    expect(tabs[2]).toHaveAttribute("aria-expanded", "false");
    expect(tabs[2]).toHaveAttribute("tabindex", "-1");

    // Solo el primer pilar muestra su descripción expandida inicialmente
    expect(
      within(section!).getByText(
        "Orientación directa después de la puesta en marcha para que uses tu sistema con total tranquilidad.",
      ),
    ).toBeInTheDocument();
  });

  it("cambia de pilar y fotografía al hacer clic y al navegar por teclado (ArrowDown, ArrowUp, Home, End)", () => {
    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa")!;
    const tabs = within(section).getAllByRole("tab");

    const getActivePhotoSrc = () =>
      section
        .querySelector<HTMLImageElement>(
          'img.home-postventa-photo[data-active-photo="true"]',
        )
        ?.getAttribute("src");

    expect(getActivePhotoSrc()).toBe("/assets/postventa/soporte-dudas.jpg");

    // Clic en el segundo pilar
    fireEvent.click(tabs[1]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-expanded", "true");
    expect(getActivePhotoSrc()).toBe("/assets/postventa/monitoreo-uso.jpg");
    expect(
      within(section).getByText(
        "Te ayudamos a interpretar tu generación solar, tus excedentes y el estado de respaldo de tu hogar.",
      ),
    ).toBeInTheDocument();

    // Teclado ArrowDown -> tercer pilar y foco trasladado
    fireEvent.keyDown(tabs[1], { key: "ArrowDown" });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[2]).toHaveFocus();
    expect(getActivePhotoSrc()).toBe("/assets/postventa/respaldo-continuo.jpg");
    expect(
      within(section).getByText(
        "Seguimiento técnico residencial en las 37 comunas de Santiago para cuidar el rendimiento de tu inversión en el tiempo.",
      ),
    ).toBeInTheDocument();

    // ArrowDown desde el último vuelve al primero
    fireEvent.keyDown(tabs[2], { key: "ArrowDown" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveFocus();
    expect(getActivePhotoSrc()).toBe("/assets/postventa/soporte-dudas.jpg");

    // ArrowUp desde el primero salta al último
    fireEvent.keyDown(tabs[0], { key: "ArrowUp" });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[2]).toHaveFocus();

    // Home vuelve al primero
    fireEvent.keyDown(tabs[2], { key: "Home" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveFocus();

    // End salta al último
    fireEvent.keyDown(tabs[0], { key: "End" });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[2]).toHaveFocus();
  });

  it("rota automáticamente cada 10 s y se pausa ante hover, foco, document.hidden y fuera de viewport", () => {
    vi.useFakeTimers();
    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa")!;
    const tabs = within(section).getAllByRole("tab");

    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // Avanza a pilar 2 tras 10 s
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS);
    });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    // Pausa al entrar el puntero (hover)
    fireEvent.mouseEnter(section);
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS * 2);
    });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    // Reanuda al salir el puntero
    fireEvent.mouseLeave(section);
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS);
    });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");

    // Pausa al enfocar un botón de la sección
    fireEvent.focus(tabs[2]);
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS * 2);
    });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");

    // Reanuda al salir el foco de la sección
    fireEvent.blur(tabs[2], { relatedTarget: document.body });
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS);
    });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // Pausa cuando document.hidden es true
    act(() => {
      setDocumentHidden(true);
    });
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS * 2);
    });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // Reanuda cuando la pestaña vuelve a ser visible
    act(() => {
      setDocumentHidden(false);
    });
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS);
    });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    // Pausa cuando sale del viewport (IntersectionObserver)
    expect(latestIntersectionCallback).not.toBeNull();
    act(() => {
      latestIntersectionCallback!([
        { isIntersecting: false } as IntersectionObserverEntry,
      ]);
    });
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS * 2);
    });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");

    // Reanuda al volver a entrar al viewport
    act(() => {
      latestIntersectionCallback!([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS);
    });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
  });

  it("desactiva la rotación automática bajo prefers-reduced-motion: reduce y pausa la barra de progreso", () => {
    vi.useFakeTimers();
    mockReducedMotion(true);

    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa")!;
    const tabs = within(section).getAllByRole("tab");

    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    const progressFill = section.querySelector<HTMLElement>(
      ".home-postventa-progress-fill",
    );
    expect(progressFill).not.toBeNull();
    expect(progressFill).toHaveClass("is-paused");

    act(() => {
      vi.advanceTimersByTime(PHOTO_ACCORDION_AUTO_MS * 3);
    });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    // Sigue permitiendo selección manual
    act(() => {
      fireEvent.click(tabs[2]);
      vi.runOnlyPendingTimers();
    });
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
  });

  it("activa respaldo limpio onError sin ícono roto si una fotografía falla al cargar (CL-3)", () => {
    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa")!;
    const mediaBox = section.querySelector<HTMLElement>(".home-postventa-media")!;

    const activeImg = mediaBox.querySelector<HTMLImageElement>(
      'img.home-postventa-photo[data-active-photo="true"]',
    );
    expect(activeImg).not.toBeNull();

    fireEvent.error(activeImg!);

    // El pilar fallido ya no renderiza <img> roto y muestra el respaldo carbono #0c1317/#142026
    expect(
      mediaBox.querySelector('img[src="/assets/postventa/soporte-dudas.jpg"]'),
    ).toBeNull();
    const fallback = mediaBox.querySelector<HTMLElement>(
      '[data-image-fallback="true"]',
    );
    expect(fallback).not.toBeNull();
    expect(fallback).toHaveClass("home-postventa-photo-fallback");

    // Al cambiar a otro pilar cuya imagen no falló, su fotografía sigue visible
    const tabs = within(section).getAllByRole("tab");
    fireEvent.click(tabs[1]);
    const secondImg = mediaBox.querySelector<HTMLImageElement>(
      'img.home-postventa-photo[data-active-photo="true"]',
    );
    expect(secondImg).not.toBeNull();
    expect(secondImg).toHaveAttribute("src", "/assets/postventa/monitoreo-uso.jpg");
  });

  it("cumple integridad editorial (0 términos prohibidos, %, emojis ni cifras inventadas) y contrato CSS Platino & Aqua Splash", () => {
    const { container } = render(<HomePostventaSection />);
    const tabs = within(container).getAllByRole("tab");

    const allTexts: string[] = [
      HOME_POSTVENTA.heading,
      HOME_POSTVENTA.intro,
      ...HOME_POSTVENTA.items.flatMap((item) => [
        item.title,
        item.description,
        item.imageAlt,
      ]),
    ];

    expect(findForbiddenHomeTerms(allTexts)).toEqual([]);
    const joined = allTexts.join(" ");
    expect(joined).not.toContain("%");
    expect(joined).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(joined).not.toMatch(/solar\s*wave/i);

    const foundNumbers = joined.match(/\d+/g) ?? [];
    expect(foundNumbers).toEqual(["37"]);
    for (const num of foundNumbers) {
      expect(VERIFIED_HOME_NUMBERS.has(num)).toBe(true);
    }

    // Verifica que también el DOM visible en los 3 estados cumple editorialmente
    for (const tab of tabs) {
      fireEvent.click(tab);
      const visibleText = container.textContent ?? "";
      expect(findForbiddenHomeTerms([visibleText])).toEqual([]);
      expect(visibleText).not.toContain("%");
    }

    // Auditoría CSS de src/components/home-postventa-section.css
    const cssPath = path.resolve(
      process.cwd(),
      "src/components/home-postventa-section.css",
    );
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, "utf-8");

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(css).not.toMatch(/#2dd4bf/i);
    expect(css).not.toMatch(/#0e7490/i);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
    expect(css).not.toMatch(/background-clip:\s*text/i);
    expect(css).not.toMatch(/Platypi/i);
    expect(css).not.toMatch(/border-(?:left|right):\s*[2-9]\d*px/i);
    expect(css).not.toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\*\s*[,{]/,
    );

    // Paleta oficial presente: fondo claro, acentos Aqua Splash y respaldo onError carbono
    expect(css).toMatch(/#ffffff/i);
    expect(css).toMatch(/#2a7d81/i);
    expect(css).toMatch(/#85ced1/i);
    expect(css).toMatch(/#0c1317/i);
    expect(css).toMatch(/#142026/i);
    expect(css).toMatch(/@media\s*\(max-width:\s*900px\)/);
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  });

  it("orquesta la cascada descendente Openbrief: H2 (0ms) -> split (480ms, card) sin interferir con el acordeón (Spec 015: RF-5, RF-6)", () => {
    const { container } = render(<HomePostventaSection />);
    const section = container.querySelector<HTMLElement>("section#postventa")!;

    const heading = section.querySelector<HTMLElement>("#home-postventa-heading");
    expect(heading).toHaveAttribute("data-reveal-level", "h2");
    const firstHeadingWord = heading!.querySelector<HTMLElement>(
      '[data-reveal-word-index="0"]',
    );
    expect(firstHeadingWord).not.toBeNull();
    expect(firstHeadingWord!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "0ms",
    );

    expect(section.querySelector("p.home-postventa-intro")).toBeNull();

    const split = section.querySelector<HTMLElement>(".home-postventa-split");
    expect(split).not.toBeNull();
    const splitReveal = split!.closest<HTMLElement>(".sw-scroll-reveal");
    expect(splitReveal).not.toBeNull();
    expect(splitReveal).toHaveAttribute("data-reveal-variant", "card");
    expect(splitReveal!.style.getPropertyValue("--sw-reveal-delay")).toBe(
      "480ms",
    );
  });
});
