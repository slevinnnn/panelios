import type { NavRouteKey } from "@/lib/navbar-logic";

export interface FooterNavLink {
  readonly key: NavRouteKey;
  readonly label: string;
  readonly href: string;
}

export interface FooterSolutionLink {
  readonly key: "on-grid" | "off-grid" | "hibrido";
  readonly label: string;
  readonly href: string;
}

export interface FooterContactInfo {
  readonly email: string;
  readonly emailHref: string;
  readonly phoneDisplay: string;
  readonly phoneHref: string;
  readonly whatsappHref: string;
  readonly schedule: string;
}

export interface FooterSocialItem {
  readonly id: "instagram" | "linkedin" | "facebook";
  readonly name: string;
  readonly ariaLabel: string;
  readonly disabled: true;
}

export interface FooterCtaConfig {
  readonly badge: string;
  readonly heading: string;
  readonly headingLines: readonly [string, string];
  readonly subtitle: string;
  readonly primaryCta: {
    readonly label: string;
    readonly href: string;
  };
  readonly backgroundImageSrc: string;
  readonly backgroundImageAlt: string;
}

export interface FooterCopyrightParts {
  readonly left: string;
  readonly right: string;
}

/**
 * Construye el enlace tel: normalizando espacios y manteniendo el prefijo +56.
 * Ej: "+569 65919089" -> "tel:+56965919089"
 */
export function buildTelHref(displayPhone: string): string {
  const trimmed = displayPhone.trim();
  const hasLeadingPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return `tel:${hasLeadingPlus ? "+" : ""}${digits}`;
}

/**
 * Construye el enlace de WhatsApp (wa.me) con dígitos internacionales limpios.
 * Ej: "+569 65919089" -> "https://wa.me/56965919089"
 */
export function buildWhatsappHref(displayPhone: string): string {
  const digits = displayPhone.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}

/**
 * Construye el enlace mailto: limpio.
 * Ej: "cotizaciones@panelios.cl" -> "mailto:cotizaciones@panelios.cl"
 */
export function buildMailtoHref(email: string): string {
  return `mailto:${email.trim()}`;
}

/**
 * Genera las partes izquierda y derecha del copyright dividido estilo Openbrief
 * usando "hoy" (Date UTC) como parámetro explícito para determinismo en tests (RF-23, CL-6).
 */
export function getFooterCopyrightParts(hoy: Date): FooterCopyrightParts {
  const year = hoy.getUTCFullYear();
  return {
    left: `© ${year} Panelios`,
    right: "Todos los derechos reservados",
  };
}

export const formatCopyrightParts = getFooterCopyrightParts;

/**
 * Genera el aviso legal en una sola cadena basado en getFooterCopyrightParts.
 */
export function formatCopyrightNotice(hoy: Date): string {
  const { left, right } = getFooterCopyrightParts(hoy);
  return `${left}. ${right}.`;
}

export const FOOTER_CONTACT: FooterContactInfo = {
  email: "cotizaciones@panelios.cl",
  emailHref: buildMailtoHref("cotizaciones@panelios.cl"),
  phoneDisplay: "+569 65919089",
  phoneHref: buildTelHref("+569 65919089"),
  whatsappHref: buildWhatsappHref("+569 65919089"),
  schedule: "Lunes a Viernes de 9:00 a 18:00 hrs",
};

export const FOOTER_CTA: FooterCtaConfig = {
  badge: "Energía solar residencial en Santiago",
  heading: "Convierte tu casa en un oasis de luz",
  headingLines: ["Convierte tu casa en un", "oasis de luz"],
  subtitle:
    "Ingresa tu consumo eléctrico y la ubicación de tu vivienda para conocer una proyección clara antes de coordinar con nuestro equipo técnico.",
  primaryCta: {
    label: "Cotizar mi casa",
    href: "/cotizador",
  },
  backgroundImageSrc: "/assets/seismic/seismic-twilight-cta.jpg",
  backgroundImageAlt: "",
};

export const FOOTER_BRAND = {
  name: "Panelios",
  wordmark: "PANELIOS",
} as const;

export const FOOTER_NAV_LINKS: readonly FooterNavLink[] = [
  { key: "financiamiento", label: "Financiamiento", href: "/financiamiento" },
  { key: "nosotros", label: "Nosotros", href: "/nosotros" },
  { key: "postventa", label: "Postventa", href: "/postventa" },
  { key: "cotizador", label: "Cotizador", href: "/cotizador" },
];

export const FOOTER_SOLUTION_LINKS: readonly FooterSolutionLink[] = [
  { key: "on-grid", label: "On-Grid", href: "/soluciones/on-grid" },
  { key: "off-grid", label: "Off-Grid", href: "/soluciones/off-grid" },
  { key: "hibrido", label: "Híbrido", href: "/soluciones/hibrido" },
];

export const FOOTER_SOCIAL_ITEMS: readonly FooterSocialItem[] = [
  {
    id: "instagram",
    name: "Instagram",
    ariaLabel: "Instagram de Panelios (inactivo por el momento)",
    disabled: true,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    ariaLabel: "LinkedIn de Panelios (inactivo por el momento)",
    disabled: true,
  },
  {
    id: "facebook",
    name: "Facebook",
    ariaLabel: "Facebook de Panelios (inactivo por el momento)",
    disabled: true,
  },
];
