import type { Metadata } from "next";
import { JsonLdScript } from "@/components/JsonLdScript";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import {
  SEISMIC_SOLAR_KEYWORDS,
  buildPageMetadata,
  buildSolutionServiceJsonLd,
} from "@/lib/seo";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

const solution = SOLUTIONS_CATALOG["on-grid"];

export const metadata: Metadata = buildPageMetadata({
  title: solution.metadata.title,
  description: solution.metadata.description,
  path: "/soluciones/on-grid",
  ogImagePath: "/assets/solutions/on-grid-1.jpg",
  ogImageAlt: "Sistema solar residencial On-Grid con anclaje antisísmico Panelios en Chile",
  keywords: [
    "sistema solar on-grid Chile",
    "paneles solares netbilling Chile",
    ...SEISMIC_SOLAR_KEYWORDS,
  ],
});

export default function OnGridSolutionPage() {
  return (
    <>
      <JsonLdScript
        id="jsonld-solution-on-grid"
        data={buildSolutionServiceJsonLd({
          name: solution.title,
          description: solution.metadata.description,
          path: "/soluciones/on-grid",
          imagePath: "/assets/solutions/on-grid-1.jpg",
        })}
      />
      <SolutionDetailPage solutionKey="on-grid" />
    </>
  );
}
