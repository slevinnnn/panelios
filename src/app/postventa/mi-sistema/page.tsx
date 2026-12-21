import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { PostventaPortalPanel } from "@/components/PostventaPortalPanel";
import { normalizeQuotesList } from "@/lib/admin-quotes-logic";
import {
  buildPublicPostventaPortalRecord,
  normalizeMaintenancesList,
  normalizeSaleId,
} from "@/lib/postventa-logic";
import {
  readRawMaintenances,
  readRawQuotes,
} from "@/lib/server/admin-storage";
import { getCurrentPostventaSaleId } from "@/lib/server/postventa-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mi Sistema Solar | Postventa Panelios",
  description:
    "Panel privado de postventa para consultar tu instalación solar Panelios, historial de mantenciones y agendar visitas técnicas.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PostventaMiSistemaPage() {
  const sessionSaleId = await getCurrentPostventaSaleId();
  if (!sessionSaleId) {
    redirect("/postventa");
  }

  const [rawQuotes, rawMaintenances] = await Promise.all([
    readRawQuotes(),
    readRawMaintenances(),
  ]);

  const quotes = normalizeQuotesList(rawQuotes);
  const matchedQuote = quotes.find(
    (q) => normalizeSaleId(q.id) === sessionSaleId,
  );

  if (!matchedQuote || matchedQuote.status !== "Cerrado") {
    redirect("/postventa");
  }

  const maintenances = normalizeMaintenancesList(rawMaintenances);
  const portal = buildPublicPostventaPortalRecord(matchedQuote, maintenances);

  return (
    <div className="subpage-shell has-site-footer">
      <Navbar variant="subpage" />

      <main className="sw-pv-main">
        <PostventaPortalPanel initialPortal={portal} />
      </main>

      <Footer />
    </div>
  );
}
