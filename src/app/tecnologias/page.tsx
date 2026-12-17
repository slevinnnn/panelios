import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { TecnologiasHero } from "@/components/TecnologiasHero";
import { TecnologiasLab } from "@/components/TecnologiasLab";
import { TECNOLOGIAS_METADATA } from "@/lib/tecnologias-data";

export const metadata: Metadata = {
  title: TECNOLOGIAS_METADATA.title,
  description: TECNOLOGIAS_METADATA.description,
};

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
