import type { Metadata } from "next";
import localFont from "next/font/local";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { PageTransitionProvider } from "@/components/PageTransitionProvider";
import { PanelWattsProvider } from "@/components/PanelWattsContext";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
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

export const metadata: Metadata = {
  title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente",
  description:
    "Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = await readPlatformConfig();

  return (
    <html
      lang="es-CL"
      className={`${hostGrotesk.variable} ${editorialSerif.variable}`}
    >
      <body>
        <PanelWattsProvider
          initialPanelWatts={config.pricing.panelWatts}
          initialConfig={config}
        >
          <PageTransitionProvider>
            <SmoothScrollProvider />
            <MaintenanceGate
              initialMaintenanceMode={config.switches.maintenanceMode}
            >
              {children}
            </MaintenanceGate>
          </PageTransitionProvider>
        </PanelWattsProvider>
      </body>
    </html>
  );
}
