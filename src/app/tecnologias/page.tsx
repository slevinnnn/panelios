import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { Navbar } from "@/components/Navbar";
import { TecnologiasHero } from "@/components/TecnologiasHero";
import { TecnologiasLab } from "@/components/TecnologiasLab";
import {
  SEISMIC_SOLAR_KEYWORDS,
  buildPageMetadata,
  buildTecnologiasSeismicJsonLd,
} from "@/lib/seo";
import { TECNOLOGIAS_METADATA } from "@/lib/tecnologias-data";

export const metadata: Metadata = buildPageMetadata({
  title: TECNOLOGIAS_METADATA.title,
  description: TECNOLOGIAS_METADATA.description,
  path: "/tecnologias",
  ogImagePath: "/assets/tecnologias/hero.jpg",
  ogImageAlt:
    "Tecnología fotovoltaica, almacenamiento Huawei y anclaje antisísmico Panelios",
  keywords: [
    ...SEISMIC_SOLAR_KEYWORDS,
    "inversores solares Huawei Chile",
    "baterías solares Huawei LUNA",
    "paneles solares monocristalinos bifaciales",
  ],
});

export default function TecnologiasPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <JsonLdScript
        id="jsonld-tecnologias-anclaje-antisismico"
        data={buildTecnologiasSeismicJsonLd()}
      />
      <Navbar />

      <main className="sw-tech-main">
        <TecnologiasHero />
        <TecnologiasLab />
      </main>

      <Footer />
    </div>
  );
}
