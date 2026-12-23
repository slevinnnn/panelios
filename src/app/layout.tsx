import type { Metadata } from "next";
import localFont from "next/font/local";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { PageTransitionProvider } from "@/components/PageTransitionProvider";
import { readPlatformConfigSync } from "@/lib/server/admin-storage";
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

export const metadata: Metadata = {
  title: "PANELIOS — Energía Solar Residencial y Respaldo Inteligente",
  description:
    "Panelios diseña e instala paneles solares residenciales integrados a la arquitectura de tu casa con respaldo inteligente en Chile. Cotiza en línea en pesos chilenos.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = readPlatformConfigSync();

  return (
    <html lang="es-CL" className={hostGrotesk.variable}>
      <body>
        <PageTransitionProvider>
          <MaintenanceGate
            initialMaintenanceMode={config.switches.maintenanceMode}
          >
            {children}
          </MaintenanceGate>
        </PageTransitionProvider>
      </body>
    </html>
  );
}
