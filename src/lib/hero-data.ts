export const SLIDE_DURATION_MS = 5200;
export const MAX_FRAME_DT_MS = 100;

export interface HeroSlideItem {
  readonly id: string;
  readonly src: string;
  readonly alt: string;
  readonly label: string;
}

export interface HeroCopyContent {
  readonly titlePrefix: string;
  readonly titleAccent: string;
  readonly titleSuffix: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly cta: {
    readonly label: string;
    readonly href: string;
  };
}

export interface HeroSlideshowState {
  readonly currentIndex: number;
  readonly elapsedMs: number;
}

export const HERO_SLIDES: readonly HeroSlideItem[] = [
  {
    id: "slide-1",
    src: "/assets/hero/slide-1.webp",
    alt: "Casa moderna con paneles solares y la Cordillera de los Andes al atardecer",
    label: "Foto 1",
  },
  {
    id: "slide-2",
    src: "/assets/hero/slide-2.webp",
    alt: "Barrio residencial urbano con paneles solares y la Cordillera de los Andes de día",
    label: "Foto 2",
  },
  {
    id: "slide-3",
    src: "/assets/hero/slide-3.webp",
    alt: "Casa contemporánea luminosa con paneles solares de día",
    label: "Foto 3",
  },
  {
    id: "slide-4",
    src: "/assets/hero/slide-4.webp",
    alt: "Casa familiar urbana con paneles solares en hora dorada",
    label: "Foto 4",
  },
  {
    id: "slide-5",
    src: "/assets/hero/slide-5.webp",
    alt: "Casa de vidrio y hormigón con paneles solares al atardecer",
    label: "Foto 5",
  },
  {
    id: "slide-6",
    src: "/assets/hero/slide-6.webp",
    alt: "Casa moderna en ladera con paneles solares y la Cordillera de los Andes",
    label: "Foto 6",
  },
] as const;

export const HERO_COPY: HeroCopyContent = {
  titlePrefix: "Tu hogar, un ",
  titleAccent: "oasis",
  titleSuffix: " de luz.",
  headline: "Tu hogar, un oasis de luz.",
  subtitle:
    "Instalación de paneles solares diseñados para reducir tu cuenta de electricidad, adaptarse a tu techo con anclaje antisísmico y sumar batería inteligente para tener independencia eléctrica.",
  cta: {
    label: "Cotizar",
    href: "/cotizador",
  },
};

export function resolveInitialHeroPaused(prefersReducedMotion: boolean): boolean {
  return prefersReducedMotion;
}

export function shouldRunHeroSlideshow({
  isPaused,
  documentHidden,
}: {
  isPaused: boolean;
  documentHidden: boolean;
}): boolean {
  return !isPaused && !documentHidden;
}

export function advanceHeroSlideshow(
  state: HeroSlideshowState,
  deltaMs: number,
  slideCount: number,
  durationMs: number = SLIDE_DURATION_MS,
  maxDeltaMs: number = MAX_FRAME_DT_MS,
): HeroSlideshowState {
  if (slideCount <= 0 || durationMs <= 0) {
    return { currentIndex: 0, elapsedMs: 0 };
  }

  const clampedDt = Number.isFinite(deltaMs)
    ? Math.min(Math.max(deltaMs, 0), Math.max(maxDeltaMs, 0))
    : 0;
  const nextElapsed = state.elapsedMs + clampedDt;

  if (nextElapsed >= durationMs) {
    return {
      currentIndex: (state.currentIndex + 1) % slideCount,
      elapsedMs: 0,
    };
  }

  return {
    currentIndex: state.currentIndex,
    elapsedMs: nextElapsed,
  };
}

export function goToHeroSlide(
  index: number,
  slideCount: number,
): HeroSlideshowState {
  if (slideCount <= 0) {
    return { currentIndex: 0, elapsedMs: 0 };
  }

  const normalized = ((index % slideCount) + slideCount) % slideCount;
  return { currentIndex: normalized, elapsedMs: 0 };
}

export function computeSlideProgressPercent(
  slideIndex: number,
  currentIndex: number,
  elapsedMs: number,
  durationMs: number = SLIDE_DURATION_MS,
): number {
  if (slideIndex < currentIndex) {
    return 100;
  }
  if (slideIndex > currentIndex) {
    return 0;
  }
  if (durationMs <= 0 || !Number.isFinite(elapsedMs)) {
    return 0;
  }

  return Math.min(100, Math.max(0, (elapsedMs / durationMs) * 100));
}
