import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { metadata as solucionesMetadata } from "@/app/soluciones/layout";
import { FINANCIAMIENTO_FAQS } from "@/lib/financiamiento-data";
import { POSTVENTA_FAQS } from "@/lib/postventa-data";
import { SANTIAGO_COMMUNE_COUNT } from "@/lib/santiago-map-data";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SITE_URL,
  DISALLOWED_ROBOTS_PATHS,
  PUBLIC_SITEMAP_ROUTES,
  SEISMIC_SOLAR_KEYWORDS,
  SITE_KEYWORDS,
  buildAbsoluteUrl,
  buildFaqJsonLd,
  buildOrganizationAndLocalBusinessJsonLd,
  buildPageMetadata,
  buildSolutionServiceJsonLd,
  buildTecnologiasSeismicJsonLd,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (ORIGINAL_SITE_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
  }
});

describe("SEO técnico de Panelios (sitemap.xml, robots.txt, canonicals, Open Graph y JSON-LD)", () => {
  it("resuelve getSiteUrl hacia https://panelios.cl por defecto y acepta NEXT_PUBLIC_SITE_URL válido", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("https://staging.panelios.cl/ruta-extra/")).toBe(
      "https://staging.panelios.cl",
    );
    expect(getSiteUrl("not-a-url")).toBe(DEFAULT_SITE_URL);
    expect(getSiteUrl("javascript:alert(1)")).toBe(DEFAULT_SITE_URL);
    expect(buildAbsoluteUrl("/", DEFAULT_SITE_URL)).toBe(DEFAULT_SITE_URL);
    expect(buildAbsoluteUrl("/cotizador", DEFAULT_SITE_URL)).toBe(
      "https://panelios.cl/cotizador",
    );
  });

  it("genera sitemap.xml con todas las rutas públicas clave y cero rutas privadas o API", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    const entries = sitemap();

    expect(entries).toHaveLength(PUBLIC_SITEMAP_ROUTES.length);

    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("https://panelios.cl");
    expect(urls).toContain("https://panelios.cl/cotizador");
    expect(urls).toContain("https://panelios.cl/soluciones");
    expect(urls).toContain("https://panelios.cl/soluciones/on-grid");
    expect(urls).toContain("https://panelios.cl/soluciones/hibrido");
    expect(urls).toContain("https://panelios.cl/soluciones/off-grid");
    expect(urls).toContain("https://panelios.cl/financiamiento");
    expect(urls).toContain("https://panelios.cl/tecnologias");
    expect(urls).toContain("https://panelios.cl/nosotros");
    expect(urls).toContain("https://panelios.cl/postventa");

    for (const url of urls) {
      expect(url).not.toMatch(/\/(administrador|admin|ingresar|api|mi-sistema)/i);
    }
  });

  it("genera robots.txt permitiendo rutas públicas, bloqueando CRM/auth/API y declarando sitemap.xml", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    const result = robots();

    expect(result.sitemap).toBe("https://panelios.cl/sitemap.xml");
    expect(result.host).toBe("https://panelios.cl");

    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    expect(rules).toHaveLength(1);
    expect(rules[0].userAgent).toBe("*");
    expect(rules[0].allow).toBe("/");
    expect(rules[0].disallow).toEqual([...DISALLOWED_ROBOTS_PATHS]);
  });

  it("construye metadata con título/descripción literales, canonical, Open Graph es_CL y Twitter Card", () => {
    const meta = buildPageMetadata({
      title: "PANELIOS — Cotizador Solar Interactivo",
      description: "Cotiza tu sistema solar en CLP.",
      path: "/cotizador",
    });

    expect(meta.title).toBe("PANELIOS — Cotizador Solar Interactivo");
    expect(meta.description).toBe("Cotiza tu sistema solar en CLP.");
    expect(meta.alternates?.canonical).toBe("/cotizador");
    expect(meta.openGraph?.locale).toBe("es_CL");
    expect(meta.openGraph?.siteName).toBe("Panelios");
    expect(meta.openGraph?.url).toBe("/cotizador");
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      images: [DEFAULT_OG_IMAGE],
    });

    // Verifica que /soluciones tiene su metadata propia completa
    expect(solucionesMetadata.title).toContain("Panelios");
    expect(solucionesMetadata.alternates?.canonical).toBe("/soluciones");
  });

  it("genera JSON-LD de Organization (knowsAbout sísmico), HomeAndConstructionBusiness (37 comunas + hasOfferCatalog antisísmico) y WebSite", () => {
    const graphDoc = buildOrganizationAndLocalBusinessJsonLd(DEFAULT_SITE_URL);
    const graph = graphDoc["@graph"] as Array<Record<string, unknown>>;

    expect(graphDoc["@context"]).toBe("https://schema.org");
    expect(graph).toHaveLength(3);

    const org = graph.find((item) => item["@type"] === "Organization");
    expect(org?.email).toBe("cotizaciones@panelios.cl");
    const knowsAbout = org?.knowsAbout as string[];
    expect(knowsAbout.some((topic) => /terremotos/i.test(topic))).toBe(true);
    expect(knowsAbout.some((topic) => /antisísmic/i.test(topic))).toBe(true);

    const localBusiness = graph.find(
      (item) => item["@type"] === "HomeAndConstructionBusiness",
    );
    expect(localBusiness).toBeDefined();
    expect(localBusiness?.name).toBe("Panelios");
    expect(String(localBusiness?.description)).toMatch(/sismos y terremotos/i);

    const catalog = localBusiness?.hasOfferCatalog as {
      itemListElement: Array<{ itemOffered: { name: string } }>;
    };
    expect(catalog.itemListElement.length).toBeGreaterThanOrEqual(5);
    expect(
      catalog.itemListElement.some((offer) =>
        /antisísmico resistente a sismos y terremotos/i.test(offer.itemOffered.name),
      ),
    ).toBe(true);

    const areaServed = localBusiness?.areaServed as Array<Record<string, unknown>>;
    // Región Metropolitana + las 37 comunas del mapa
    expect(areaServed).toHaveLength(1 + SANTIAGO_COMMUNE_COUNT);

    for (const kw of SEISMIC_SOLAR_KEYWORDS) {
      expect(SITE_KEYWORDS).toContain(kw);
    }

    const techSeismic = buildTecnologiasSeismicJsonLd(DEFAULT_SITE_URL);
    expect(techSeismic["@type"]).toBe("Service");
    expect(String(techSeismic.description)).toMatch(/sismos y terremotos/i);
  });

  it("genera JSON-LD válido de FAQPage y Service + BreadcrumbList y escapa < al serializar", () => {
    const finFaq = buildFaqJsonLd(FINANCIAMIENTO_FAQS);
    const pvFaq = buildFaqJsonLd(POSTVENTA_FAQS);

    expect(finFaq["@type"]).toBe("FAQPage");
    expect((finFaq.mainEntity as unknown[]).length).toBe(FINANCIAMIENTO_FAQS.length);
    expect((pvFaq.mainEntity as unknown[]).length).toBe(POSTVENTA_FAQS.length);

    const serviceDoc = buildSolutionServiceJsonLd({
      name: "Sistema Híbrido",
      description: "Ahorro diario más respaldo automático con baterías.",
      path: "/soluciones/hibrido",
      imagePath: "/assets/solutions/hibrido-1.jpg",
    });
    const graph = serviceDoc["@graph"] as Array<Record<string, unknown>>;
    expect(graph.map((node) => node["@type"])).toEqual([
      "Service",
      "BreadcrumbList",
    ]);

    const serialized = serializeJsonLd({ note: "</script><script>alert(1)</script>" });
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });

  it("verifica que todas las imágenes Open Graph usadas en SEO existen en public/", () => {
    const ogPaths = [
      DEFAULT_OG_IMAGE,
      "/assets/plates/pillar-1-ahorro.jpg",
      "/assets/postventa/hero-postventa.jpg",
      "/assets/tecnologias/hero.jpg",
      "/assets/tecnologias/anclaje-panelios.jpg",
      "/assets/solutions/on-grid-1.jpg",
      "/assets/solutions/hibrido-1.jpg",
      "/assets/solutions/off-grid-1.jpg",
    ];

    for (const relPath of ogPaths) {
      const absPath = path.resolve(process.cwd(), `public${relPath}`);
      expect(fs.existsSync(absPath), `Falta imagen OG: ${relPath}`).toBe(true);
    }
  });
});
