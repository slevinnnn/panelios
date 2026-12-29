import type { Metadata } from "next";
import type React from "react";
import { SEISMIC_SOLAR_KEYWORDS, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Soluciones Solares Residenciales | Panelios — On-Grid, Híbrido y Off-Grid",
  description:
    "Explora las soluciones fotovoltaicas de Panelios en Chile con anclaje antisísmico resistente a sismos y terremotos: sistemas On-Grid con Netbilling, Híbrido con baterías de respaldo y Off-Grid autónomo.",
  path: "/soluciones",
  ogImagePath: "/assets/solutions/hibrido-1.jpg",
  ogImageAlt: "Soluciones solares residenciales Panelios con anclaje antisísmico en Chile",
  keywords: [
    ...SEISMIC_SOLAR_KEYWORDS,
    "soluciones solares residenciales Chile",
    "sistema solar híbrido",
    "sistema solar on-grid",
    "sistema solar off-grid",
  ],
});

export default function SolucionesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
