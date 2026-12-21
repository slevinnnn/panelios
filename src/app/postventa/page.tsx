import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { PostventaPageClient } from "@/components/PostventaPageClient";
import { POSTVENTA_METADATA } from "@/lib/postventa-data";

export const metadata: Metadata = {
  title: POSTVENTA_METADATA.title,
  description: POSTVENTA_METADATA.description,
};

export default function PostventaPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <Navbar variant="subpage" />

      <main className="sw-pv-main">
        <PostventaPageClient />
      </main>

      <Footer />
    </div>
  );
}
