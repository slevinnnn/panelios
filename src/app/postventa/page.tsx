import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { Navbar } from "@/components/Navbar";
import { PostventaPageClient } from "@/components/PostventaPageClient";
import {
  POSTVENTA_FAQS,
  POSTVENTA_HERO,
  POSTVENTA_METADATA,
} from "@/lib/postventa-data";
import { buildFaqJsonLd, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: POSTVENTA_METADATA.title,
  description: POSTVENTA_METADATA.description,
  path: "/postventa",
  ogImagePath: POSTVENTA_HERO.imageSrc,
  ogImageAlt: POSTVENTA_HERO.imageAlt,
});

export default function PostventaPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <JsonLdScript
        id="jsonld-postventa-faq"
        data={buildFaqJsonLd(POSTVENTA_FAQS)}
      />
      <Navbar variant="subpage" />

      <main className="sw-pv-main">
        <PostventaPageClient />
      </main>

      <Footer />
    </div>
  );
}
