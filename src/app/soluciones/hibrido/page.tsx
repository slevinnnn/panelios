import type { Metadata } from "next";
import { JsonLdScript } from "@/components/JsonLdScript";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import {
  buildPageMetadata,
  buildSolutionServiceJsonLd,
} from "@/lib/seo";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

const solution = SOLUTIONS_CATALOG.hibrido;

export const metadata: Metadata = buildPageMetadata({
  title: solution.metadata.title,
  description: solution.metadata.description,
  path: "/soluciones/hibrido",
  ogImagePath: "/assets/solutions/hibrido-1.jpg",
  ogImageAlt: "Sistema solar híbrido con baterías de respaldo Panelios en Chile",
});

export default function HibridoSolutionPage() {
  return (
    <>
      <JsonLdScript
        id="jsonld-solution-hibrido"
        data={buildSolutionServiceJsonLd({
          name: solution.title,
          description: solution.metadata.description,
          path: "/soluciones/hibrido",
          imagePath: "/assets/solutions/hibrido-1.jpg",
        })}
      />
      <SolutionDetailPage solutionKey="hibrido" />
    </>
  );
}
