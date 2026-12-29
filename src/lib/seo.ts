import type { Metadata } from "next";
import { FOOTER_CONTACT } from "@/lib/footer-data";
import { SANTIAGO_COMMUNES } from "@/lib/santiago-map-data";

export const DEFAULT_SITE_URL = "https://panelios.cl";
export const SITE_NAME = "Panelios";
export const SITE_LOCALE = "es_CL";
export const DEFAULT_OG_IMAGE = "/assets/aesthetic/split-cover.jpg";
export const DEFAULT_OG_IMAGE_ALT =
  "Casa residencial con paneles solares Panelios integrados en el techo con vista a la cordillera en Chile";

export interface PublicSitemapRoute {
  readonly path: string;
  readonly changeFrequency:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  readonly priority: number;
}

export const PUBLIC_SITEMAP_ROUTES: readonly PublicSitemapRoute[] = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/cotizador", changeFrequency: "weekly", priority: 0.95 },
  { path: "/soluciones/hibrido", changeFrequency: "monthly", priority: 0.9 },
  { path: "/soluciones/on-grid", changeFrequency: "monthly", priority: 0.9 },
  { path: "/financiamiento", changeFrequency: "monthly", priority: 0.9 },
  { path: "/soluciones/off-grid", changeFrequency: "monthly", priority: 0.85 },
  { path: "/soluciones", changeFrequency: "monthly", priority: 0.85 },
  { path: "/tecnologias", changeFrequency: "monthly", priority: 0.8 },
  { path: "/nosotros", changeFrequency: "monthly", priority: 0.75 },
  { path: "/postventa", changeFrequency: "monthly", priority: 0.75 },
] as const;

export const DISALLOWED_ROBOTS_PATHS: readonly string[] = [
  "/administrador",
  "/administrador/",
  "/admin",
  "/admin/",
  "/ingresar",
  "/postventa/mi-sistema",
  "/api/",
] as const;

export const SEISMIC_SOLAR_KEYWORDS: readonly string[] = [
  "paneles solares resistentes a sismos",
  "paneles solares resistentes a terremotos Chile",
  "paneles solares antisísmicos",
  "anclaje antisísmico paneles solares",
  "estructura antisísmica paneles solares techo",
  "instalación paneles solares antisísmicos Santiago",
] as const;

export const SITE_KEYWORDS: readonly string[] = [
  "paneles solares Chile",
  "paneles solares Santiago",
  "instalación paneles solares residenciales",
  ...SEISMIC_SOLAR_KEYWORDS,
  "sistema solar híbrido con baterías",
  "paneles solares on-grid netbilling",
  "paneles solares off-grid",
  "cotizador paneles solares Chile",
  "financiamiento paneles solares cuotas sin interés",
  "Panelios",
] as const;

/**
 * Resuelve la URL base canónica del sitio.
 * Permite sobrescribir vía NEXT_PUBLIC_SITE_URL (por ejemplo en staging) y cae
 * siempre al dominio oficial https://panelios.cl sin barra final.
 */
export function getSiteUrl(envValue = process.env.NEXT_PUBLIC_SITE_URL): string {
  const raw = envValue?.trim();
  if (!raw) {
    return DEFAULT_SITE_URL;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return DEFAULT_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function buildAbsoluteUrl(
  path: string,
  siteUrl = getSiteUrl(),
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/" ? siteUrl : `${siteUrl}${normalizedPath}`;
}

export interface PageMetadataInput {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly ogImagePath?: string;
  readonly ogImageAlt?: string;
  readonly keywords?: readonly string[];
}

/**
 * Construye metadata consistente con título y descripción exactos, URL canónica,
 * Open Graph (WhatsApp, LinkedIn, Instagram/Facebook) y Twitter Card.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  ogImagePath = DEFAULT_OG_IMAGE,
  ogImageAlt = DEFAULT_OG_IMAGE_ALT,
  keywords,
}: PageMetadataInput): Metadata {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords: [...keywords] } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      type: "website",
      locale: SITE_LOCALE,
      siteName: SITE_NAME,
      url: normalizedPath,
      title,
      description,
      images: [
        {
          url: ogImagePath,
          alt: ogImageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImagePath],
    },
  };
}

export interface FaqJsonLdItem {
  readonly question: string;
  readonly answer: string;
}

/**
 * Datos estructurados globales (Organization + HomeAndConstructionBusiness + WebSite)
 * para SEO local en Santiago y Chile.
 */
export function buildOrganizationAndLocalBusinessJsonLd(
  siteUrl = getSiteUrl(),
): Record<string, unknown> {
  const phoneNormalized = FOOTER_CONTACT.phoneDisplay.replace(/\s+/g, "");
  const areaServed = [
    {
      "@type": "AdministrativeArea",
      name: "Región Metropolitana de Santiago",
    },
    ...SANTIAGO_COMMUNES.map((commune) => ({
      "@type": "City",
      name: `${commune.name}, Santiago`,
    })),
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: siteUrl,
        logo: buildAbsoluteUrl("/apple-icon", siteUrl),
        email: FOOTER_CONTACT.email,
        telephone: phoneNormalized,
        knowsAbout: [
          "Paneles solares resistentes a sismos y terremotos en Chile",
          "Anclaje antisísmico fotovoltaico para techos de teja, zinc y losa",
          "Energía solar residencial en Santiago y Chile",
          "Sistemas solares híbridos con baterías de respaldo automático",
          "Sistemas solares On-Grid con Ley Netbilling Chile",
          "Sistemas solares Off-Grid autónomos",
        ],
        contactPoint: [
          {
            "@type": "ContactPoint",
            telephone: phoneNormalized,
            email: FOOTER_CONTACT.email,
            contactType: "sales",
            areaServed: "CL",
            availableLanguage: ["es-CL", "es"],
          },
        ],
      },
      {
        "@type": "HomeAndConstructionBusiness",
        "@id": `${siteUrl}/#localbusiness`,
        name: SITE_NAME,
        description:
          "Panelios diseña e instala paneles solares residenciales resistentes a sismos y terremotos en Santiago y Chile, con sistema de anclaje antisísmico para techos de teja, zinc y losa, soluciones On-Grid, Híbrido con baterías y Off-Grid, cuotas sin interés y servicio de postventa.",
        url: siteUrl,
        image: buildAbsoluteUrl(DEFAULT_OG_IMAGE, siteUrl),
        logo: buildAbsoluteUrl("/apple-icon", siteUrl),
        telephone: phoneNormalized,
        email: FOOTER_CONTACT.email,
        priceRange: "$$$",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Santiago",
          addressRegion: "Región Metropolitana",
          addressCountry: "CL",
        },
        areaServed,
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Servicios de Energía Solar Antisísmica Panelios",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Instalación de paneles solares con anclaje antisísmico resistente a sismos y terremotos",
                description:
                  "Estructura y fijación antisísmica diseñada para la realidad sísmica de Chile en techos de teja chilena, teja de cemento, zinc y losa, cuidando la impermeabilidad y estética del techo.",
                url: buildAbsoluteUrl("/tecnologias", siteUrl),
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Sistema solar híbrido con baterías de respaldo",
                description:
                  "Generación solar diaria con baterías de litio para respaldo automático ante cortes de luz y anclaje antisísmico.",
                url: buildAbsoluteUrl("/soluciones/hibrido", siteUrl),
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Sistema solar On-Grid conectado a red (Netbilling)",
                description:
                  "Paneles solares conectados a la red eléctrica chilena con inyección de excedentes bajo Ley Netbilling y anclaje antisísmico.",
                url: buildAbsoluteUrl("/soluciones/on-grid", siteUrl),
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Sistema solar Off-Grid autónomo",
                description:
                  "Independencia energética total con banco de baterías y estructura antisísmica para viviendas sin conexión a la red.",
                url: buildAbsoluteUrl("/soluciones/off-grid", siteUrl),
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Mantención preventiva y postventa de paneles solares",
                description:
                  "Revisión de conexionado, mediciones de potencia, limpieza técnica de paneles e inspección de anclajes en Santiago.",
                url: buildAbsoluteUrl("/postventa", siteUrl),
              },
            },
          ],
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
            ],
            opens: "09:00",
            closes: "18:00",
          },
        ],
        parentOrganization: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_NAME,
        inLanguage: "es-CL",
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
    ],
  };
}

/**
 * Schema.org FAQPage para páginas con preguntas frecuentes visibles.
 */
export function buildFaqJsonLd(
  faqs: readonly FaqJsonLdItem[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export interface SolutionServiceJsonLdInput {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly imagePath: string;
  readonly siteUrl?: string;
}

/**
 * Schema.org Service + BreadcrumbList para cada página de solución solar.
 */
export function buildSolutionServiceJsonLd({
  name,
  description,
  path,
  imagePath,
  siteUrl = getSiteUrl(),
}: SolutionServiceJsonLdInput): Record<string, unknown> {
  const absoluteUrl = buildAbsoluteUrl(path, siteUrl);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name,
        description,
        url: absoluteUrl,
        image: buildAbsoluteUrl(imagePath, siteUrl),
        serviceType:
          "Instalación de paneles solares residenciales con anclaje antisísmico resistente a sismos y terremotos",
        category: "Energía solar fotovoltaica antisísmica",
        areaServed: {
          "@type": "Country",
          name: "Chile",
        },
        provider: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Inicio",
            item: siteUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Soluciones",
            item: buildAbsoluteUrl("/soluciones", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name,
            item: absoluteUrl,
          },
        ],
      },
    ],
  };
}

/**
 * Schema.org Service para destacar el sistema de anclaje antisísmico en /tecnologias.
 */
export function buildTecnologiasSeismicJsonLd(
  siteUrl = getSiteUrl(),
): Record<string, unknown> {
  const url = buildAbsoluteUrl("/tecnologias", siteUrl);

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Sistema de Anclaje Antisísmico Panelios para Paneles Solares",
    description:
      "Ingeniería de fijación antisísmica diseñada para que los paneles solares residenciales resistan sismos y terremotos de gran intensidad en techos de teja, zinc y losa en Chile, junto a paneles bifaciales Tier 1 e inversores y baterías Huawei.",
    url,
    image: buildAbsoluteUrl("/assets/tecnologias/anclaje-panelios.jpg", siteUrl),
    serviceType:
      "Anclaje estructural antisísmico para paneles solares resistentes a sismos y terremotos",
    areaServed: {
      "@type": "Country",
      name: "Chile",
    },
    provider: {
      "@id": `${siteUrl}/#organization`,
    },
  };
}

/**
 * Serializa JSON-LD escapando "<" para prevenir cierre prematuro de </script>.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
