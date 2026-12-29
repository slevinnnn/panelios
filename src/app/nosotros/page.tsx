import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NosotrosHero } from "@/components/NosotrosHero";
import { NosotrosEditorialSections } from "@/components/NosotrosEditorialSections";
import { NOSOTROS_METADATA } from "@/lib/nosotros-data";
import { buildPageMetadata } from "@/lib/seo";
import "./nosotros.css";

export const metadata: Metadata = buildPageMetadata({
  title: NOSOTROS_METADATA.title,
  description: NOSOTROS_METADATA.description,
  path: "/nosotros",
});

export default function NosotrosPage() {
  return (
    <div className="sw-about-page has-site-footer">
      <Navbar variant="hero" />

      <main className="sw-about-main">
        <NosotrosHero />
        <NosotrosEditorialSections />
      </main>

      <Footer />
    </div>
  );
}
