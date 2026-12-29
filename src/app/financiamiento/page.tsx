import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { Navbar } from "@/components/Navbar";
import { FinanciamientoPageClient } from "@/components/FinanciamientoPageClient";
import {
  FINANCIAMIENTO_FAQS,
  FINANCIAMIENTO_HERO,
  FINANCIAMIENTO_METADATA,
} from "@/lib/financiamiento-data";
import { buildFaqJsonLd, buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: FINANCIAMIENTO_METADATA.title,
  description: FINANCIAMIENTO_METADATA.description,
  path: "/financiamiento",
  ogImagePath: FINANCIAMIENTO_HERO.imageSrc,
  ogImageAlt: FINANCIAMIENTO_HERO.imageAlt,
});

export default function FinanciamientoPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <JsonLdScript
        id="jsonld-financiamiento-faq"
        data={buildFaqJsonLd(FINANCIAMIENTO_FAQS)}
      />
      <Navbar variant="subpage" />

      <main className="sw-fin-main">
        <FinanciamientoPageClient />
      </main>

      <Footer />
    </div>
  );
}
