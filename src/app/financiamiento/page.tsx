import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { FinanciamientoPageClient } from "@/components/FinanciamientoPageClient";
import { FINANCIAMIENTO_METADATA } from "@/lib/financiamiento-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: FINANCIAMIENTO_METADATA.title,
  description: FINANCIAMIENTO_METADATA.description,
};

export default function FinanciamientoPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <Navbar variant="subpage" />

      <main className="sw-fin-main">
        <FinanciamientoPageClient />
      </main>

      <Footer />
    </div>
  );
}
