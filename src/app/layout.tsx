import type { Metadata } from "next";
import localFont from "next/font/local";
import { AssistantProvider } from "@/components/AssistantContext";
import { JsonLdScript } from "@/components/JsonLdScript";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { PageTransitionProvider } from "@/components/PageTransitionProvider";
import { PanelWattsProvider } from "@/components/PanelWattsContext";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  SITE_KEYWORDS,
  SITE_LOCALE,
  SITE_NAME,
  buildOrganizationAndLocalBusinessJsonLd,
  getSiteUrl,
} from "@/lib/seo";
import { readPlatformConfig } from "@/lib/server/admin-storage";
import "./globals.css";

export const dynamic = "force-dynamic";

const hostGrotesk = localFont({
  src: "./fonts/host-grotesk-latin.woff2",
  weight: "300 800",
  style: "normal",
  variable: "--font-host-grotesk",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
});

const editorialSerif = localFont({
  src: "./fonts/crimson-text-latin.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-editorial-serif",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const siteUrl = getSiteUrl();
const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente",
  description:
    "Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos.",
  keywords: [...SITE_KEYWORDS],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    url: "/",
    title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente",
    description:
      "Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        alt: DEFAULT_OG_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente",
    description:
      "Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos.",
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(googleSiteVerification
    ? {
        verification: {
          google: googleSiteVerification,
        },
      }
    : {}),
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = await readPlatformConfig();
  const organizationJsonLd = buildOrganizationAndLocalBusinessJsonLd(getSiteUrl());

  return (
    <html
      lang="es-CL"
      className={`${hostGrotesk.variable} ${editorialSerif.variable}`}
    >
      <body>
        <JsonLdScript
          id="jsonld-panelios-organization"
          data={organizationJsonLd}
        />
        <PanelWattsProvider
          initialPanelWatts={config.pricing.panelWatts}
          initialConfig={config}
        >
          <PageTransitionProvider>
            <SmoothScrollProvider />
            <MaintenanceGate
              initialMaintenanceMode={config.switches.maintenanceMode}
            >
              <AssistantProvider>{children}</AssistantProvider>
            </MaintenanceGate>
          </PageTransitionProvider>
        </PanelWattsProvider>
      </body>
    </html>
  );
}
