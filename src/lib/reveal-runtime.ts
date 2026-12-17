import {
  REVEAL_BOTTOM_SAFEGUARD_PX,
  isNearDocumentBottom,
} from "@/lib/reveal-logic";

export const REDUCED_MOTION_MEDIA_QUERY = "(prefers-reduced-motion: reduce)";

export interface HiddenRevealTargetCallbacks {
  readonly onReveal: () => void;
  readonly onReducedMotion: () => void;
}

const pendingTargets = new Map<HTMLElement, HiddenRevealTargetCallbacks>();
let scrollAttached = false;
let mqlAttached = false;
let reducedMotionMql: MediaQueryList | null = null;
let usesLegacyMqlListener = false;

export function readDocumentScrollHeight(): number {
  if (typeof document === "undefined") {
    return 0;
  }
  return Math.max(
    document.documentElement?.scrollHeight ?? 0,
    document.body?.scrollHeight ?? 0,
  );
}

export function matchesReducedMotionPreference(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia(REDUCED_MOTION_MEDIA_QUERY)?.matches);
}

function evaluateSafeguards(): void {
  if (typeof window === "undefined" || pendingTargets.size === 0) {
    return;
  }

  const viewportHeight = window.innerHeight;
  const scrollY = window.scrollY ?? window.pageYOffset ?? 0;
  const documentHeight = readDocumentScrollHeight();
  const nearBottom = isNearDocumentBottom(
    scrollY,
    viewportHeight,
    documentHeight,
    REVEAL_BOTTOM_SAFEGUARD_PX,
  );

  for (const [node, callbacks] of Array.from(pendingTargets.entries())) {
    const rect = node.getBoundingClientRect();
    if (
      rect.bottom <= 0 ||
      (nearBottom && rect.top < viewportHeight + REVEAL_BOTTOM_SAFEGUARD_PX)
    ) {
      callbacks.onReveal();
    }
  }
}

function handleReducedMotionChange(
  event: MediaQueryListEvent | MediaQueryList,
): void {
  if (!event?.matches) {
    return;
  }

  for (const [, callbacks] of Array.from(pendingTargets.entries())) {
    callbacks.onReducedMotion();
  }
}

function attachGlobalListeners(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (!scrollAttached) {
    window.addEventListener("scroll", evaluateSafeguards, { passive: true });
    window.addEventListener("resize", evaluateSafeguards, { passive: true });
    scrollAttached = true;
  }

  if (!mqlAttached && typeof window.matchMedia === "function") {
    const mql = window.matchMedia(REDUCED_MOTION_MEDIA_QUERY);
    if (mql) {
      reducedMotionMql = mql;
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", handleReducedMotionChange);
        usesLegacyMqlListener = false;
      } else if (typeof mql.addListener === "function") {
        mql.addListener(handleReducedMotionChange);
        usesLegacyMqlListener = true;
      }
      mqlAttached = true;
    }
  }
}

function detachGlobalListenersIfEmpty(): void {
  if (pendingTargets.size > 0) {
    return;
  }

  if (scrollAttached && typeof window !== "undefined") {
    window.removeEventListener("scroll", evaluateSafeguards);
    window.removeEventListener("resize", evaluateSafeguards);
    scrollAttached = false;
  }

  if (mqlAttached && reducedMotionMql) {
    if (
      !usesLegacyMqlListener &&
      typeof reducedMotionMql.removeEventListener === "function"
    ) {
      reducedMotionMql.removeEventListener("change", handleReducedMotionChange);
    } else if (typeof reducedMotionMql.removeListener === "function") {
      reducedMotionMql.removeListener(handleReducedMotionChange);
    }
    reducedMotionMql = null;
    mqlAttached = false;
    usesLegacyMqlListener = false;
  }
}

/**
 * Registra un elemento aún oculto en el despachador compartido cliente (1 listener
 * pasivo `scroll`/`resize` + 1 `matchMedia` `"change"` para toda la página).
 * Limpia todos los listeners automáticamente al llegar a 0 suscriptores.
 */
export function registerHiddenRevealTarget(
  node: HTMLElement,
  callbacks: HiddenRevealTargetCallbacks,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  pendingTargets.set(node, callbacks);
  attachGlobalListeners();

  let cleaned = false;
  return () => {
    if (cleaned) {
      return;
    }
    cleaned = true;
    if (pendingTargets.get(node) === callbacks) {
      pendingTargets.delete(node);
    }
    detachGlobalListenersIfEmpty();
  };
}
