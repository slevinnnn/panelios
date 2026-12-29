import type { Metadata } from "next";
import type React from "react";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Soluciones Solares Residenciales | Panelios — On-Grid, Híbrido y Off-Grid",
  description:
    "Explora las soluciones fotovoltaicas de Panelios en Chile: sistemas On-Grid con Netbilling, Híbrido con baterías de respaldo y Off-Grid autónomo.",
  path: "/soluciones",
  ogImagePath: "/assets/solutions/hibrido-1.jpg",
  ogImageAlt: "Soluciones solares residenciales Panelios en Chile",
});

export default function SolucionesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
