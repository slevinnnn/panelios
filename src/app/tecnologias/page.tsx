import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { TecnologiasHero } from "@/components/TecnologiasHero";
import { TecnologiasLab } from "@/components/TecnologiasLab";
import { buildPageMetadata } from "@/lib/seo";
import { TECNOLOGIAS_METADATA } from "@/lib/tecnologias-data";

export const metadata: Metadata = buildPageMetadata({
  title: TECNOLOGIAS_METADATA.title,
  description: TECNOLOGIAS_METADATA.description,
  path: "/tecnologias",
  ogImagePath: "/assets/tecnologias/hero.jpg",
  ogImageAlt: "Tecnología fotovoltaica y almacenamiento Huawei de Panelios",
});

export default function TecnologiasPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <Navbar />

      <main className="sw-tech-main">
        <TecnologiasHero />
        <TecnologiasLab />
      </main>

      <Footer />
    </div>
  );
}
