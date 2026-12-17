import type { Metadata } from "next";
import { Host_Grotesk } from "next/font/google";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { PageTransitionProvider } from "@/components/PageTransitionProvider";
import { readPlatformConfigSync } from "@/lib/server/admin-storage";
import "./globals.css";

export const dynamic = "force-dynamic";

const hostGrotesk = Host_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-host-grotesk",
  display: "swap",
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
