import type { Metadata } from "next";
import { CotizadorInteractivo } from "@/components/CotizadorInteractivo";
import { readPlatformConfig } from "@/lib/server/admin-storage";
import "./cotizador.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "PANELIOS — Cotizador Solar Interactivo",
  description:
    "Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP.",
};

export default async function CotizadorPage() {
  const config = await readPlatformConfig();
  return <CotizadorInteractivo initialConfig={config} />;
}
