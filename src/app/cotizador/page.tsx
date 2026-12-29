import type { Metadata } from "next";
import { CotizadorInteractivo } from "@/components/CotizadorInteractivo";
import { buildPageMetadata } from "@/lib/seo";
import { readPlatformConfig } from "@/lib/server/admin-storage";
import "./cotizador.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "PANELIOS — Cotizador Solar Interactivo",
  description:
    "Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP.",
  path: "/cotizador",
});

export default async function CotizadorPage() {
  const config = await readPlatformConfig();
  return <CotizadorInteractivo initialConfig={config} />;
}
