import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FOOTER_BRAND,
  FOOTER_CONTACT,
  FOOTER_CTA,
  FOOTER_NAV_LINKS,
  FOOTER_SOCIAL_ITEMS,
  FOOTER_SOLUTION_LINKS,
  buildMailtoHref,
  buildTelHref,
  buildWhatsappHref,
  formatCopyrightNotice,
  formatCopyrightParts,
  getFooterCopyrightParts,
} from "@/lib/footer-data";

describe("footer-data (Spec 010 — RF-22, RF-23, CL-6, CL-8)", () => {
  describe("invitación CTA panorámica estilo Openbrief (RF-23)", () => {
    it("define insignia sin mayúsculas forzadas, titular, bajada reducida, botón único de cotización y fotografía crepuscular verificada en disco", () => {
      expect(FOOTER_CTA.badge).toBe("Energía solar residencial en Santiago");
      expect(FOOTER_CTA.heading).toBe("Convierte tu casa en un oasis de luz");
      expect(FOOTER_CTA.headingLines).toEqual([
        "Convierte tu casa en un",
        "oasis de luz",
      ]);
      expect(FOOTER_CTA.subtitle).toBe(
        "Ingresa tu consumo eléctrico y la ubicación de tu vivienda para conocer una proyección clara antes de coordinar con nuestro equipo técnico.",
      );
      expect(FOOTER_CTA.primaryCta).toEqual({
        label: "Cotizar mi casa",
        href: "/cotizador",
      });
      expect("secondaryEmail" in FOOTER_CTA).toBe(false);
      expect(FOOTER_CTA.backgroundImageSrc).toBe(
        "/assets/seismic/seismic-twilight-cta.jpg",
      );
      expect(FOOTER_CTA.backgroundImageAlt).toBe("");

      const assetPath = path.resolve(
        process.cwd(),
        `public${FOOTER_CTA.backgroundImageSrc}`,
      );
      expect(fs.existsSync(assetPath)).toBe(true);
    });
  });

  describe("datos oficiales de marca Panelios, Empresa, Soluciones y Contacto (RF-23)", () => {
    it("incluye únicamente la marca Panelios y wordmark monumental PANELIOS sin descripción ni insignia de cobertura", () => {
      expect(FOOTER_BRAND.name).toBe("Panelios");
      expect(FOOTER_BRAND.wordmark).toBe("PANELIOS");
      expect("description" in FOOTER_BRAND).toBe(false);
      expect("coverageBadge" in FOOTER_BRAND).toBe(false);
    });

    it("expone los cuatro enlaces de la columna Empresa (sin Inicio ni Soluciones)", () => {
      expect(FOOTER_NAV_LINKS.map((item) => item.label)).toEqual([
        "Financiamiento",
        "Nosotros",
        "Postventa",
        "Cotizador",
      ]);
      expect(FOOTER_NAV_LINKS.map((item) => item.href)).toEqual([
        "/financiamiento",
        "/nosotros",
        "/postventa",
        "/cotizador",
      ]);
    });

    it("expone los tres enlaces de la columna Soluciones hacia sus rutas dedicadas", () => {
      expect(FOOTER_SOLUTION_LINKS.map((item) => item.label)).toEqual([
        "On-Grid",
        "Off-Grid",
        "Híbrido",
      ]);
      expect(FOOTER_SOLUTION_LINKS.map((item) => item.href)).toEqual([
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ]);
    });

    it("almacena los datos oficiales de contacto y sus enlaces accionables (WhatsApp y correo)", () => {
      expect(FOOTER_CONTACT.email).toBe("cotizaciones@panelios.cl");
      expect(FOOTER_CONTACT.emailHref).toBe("mailto:cotizaciones@panelios.cl");
      expect(FOOTER_CONTACT.phoneDisplay).toBe("+569 65919089");
      expect(FOOTER_CONTACT.phoneHref).toBe("tel:+56965919089");
      expect(FOOTER_CONTACT.whatsappHref).toBe("https://wa.me/56965919089");
      expect(FOOTER_CONTACT.schedule).toBe("Lunes a Viernes de 9:00 a 18:00 hrs");
    });
  });

  describe("buildMailtoHref, buildTelHref y buildWhatsappHref", () => {
    it("construye enlaces mailto: limpios", () => {
      expect(buildMailtoHref("cotizaciones@panelios.cl")).toBe(
        "mailto:cotizaciones@panelios.cl",
      );
      expect(buildMailtoHref("  cotizaciones@panelios.cl  ")).toBe(
        "mailto:cotizaciones@panelios.cl",
      );
    });

    it("normaliza espacios y separadores en buildTelHref y buildWhatsappHref", () => {
      expect(buildTelHref("+569 65919089")).toBe("tel:+56965919089");
      expect(buildTelHref(" +56 9 6591-9089 ")).toBe("tel:+56965919089");
      expect(buildTelHref("9 6591 9089")).toBe("tel:965919089");
      expect(buildWhatsappHref("+569 65919089")).toBe(
        "https://wa.me/56965919089",
      );
    });
  });

  describe("íconos de redes sociales inactivos (RF-23, CL-8)", () => {
    it("define exactamente tres marcadores sociales inactivos de Panelios con etiquetas descriptivas", () => {
      expect(FOOTER_SOCIAL_ITEMS).toHaveLength(3);
      expect(FOOTER_SOCIAL_ITEMS.map((item) => item.name)).toEqual([
        "Instagram",
        "LinkedIn",
        "Facebook",
      ]);

      for (const social of FOOTER_SOCIAL_ITEMS) {
        expect(social.disabled).toBe(true);
        expect(social.ariaLabel).toBe(
          `${social.name} de Panelios (inactivo por el momento)`,
        );
        expect(social.ariaLabel).not.toMatch(/solar\s*wave/i);
        expect("href" in social).toBe(false);
      }
    });
  });

  describe("getFooterCopyrightParts y formatCopyrightNotice (RF-23, CL-6)", () => {
    it("devuelve las partes izquierda y derecha del copyright dividido de forma determinista según la fecha entregada", () => {
      const fecha = new Date("2026-05-01T12:00:00Z");
      expect(getFooterCopyrightParts(fecha)).toEqual({
        left: "© 2026 Panelios",
        right: "Todos los derechos reservados",
      });
      expect(formatCopyrightParts(fecha)).toEqual({
        left: "© 2026 Panelios",
        right: "Todos los derechos reservados",
      });
    });

    it("usa el año UTC para evitar desfasajes por zona horaria en cambios de año", () => {
      const inicioDeAnio = new Date("2027-01-01T00:00:00Z");
      expect(getFooterCopyrightParts(inicioDeAnio)).toEqual({
        left: "© 2027 Panelios",
        right: "Todos los derechos reservados",
      });
      expect(formatCopyrightNotice(inicioDeAnio)).toBe(
        "© 2027 Panelios. Todos los derechos reservados.",
      );
    });
  });
});
