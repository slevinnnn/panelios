import type { Metadata } from "next";
import { JsonLdScript } from "@/components/JsonLdScript";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import {
  SEISMIC_SOLAR_KEYWORDS,
  buildPageMetadata,
  buildSolutionServiceJsonLd,
} from "@/lib/seo";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

const solution = SOLUTIONS_CATALOG["off-grid"];

export const metadata: Metadata = buildPageMetadata({
  title: solution.metadata.title,
  description: solution.metadata.description,
  path: "/soluciones/off-grid",
  ogImagePath: "/assets/solutions/off-grid-1.jpg",
  ogImageAlt: "Sistema solar autónomo Off-Grid con anclaje antisísmico Panelios en Chile",
  keywords: [
    "sistema solar off-grid Chile",
    "paneles solares autónomos con baterías",
    ...SEISMIC_SOLAR_KEYWORDS,
  ],
});

export default function OffGridSolutionPage() {
  return (
    <>
      <JsonLdScript
        id="jsonld-solution-off-grid"
        data={buildSolutionServiceJsonLd({
          name: solution.title,
          description: solution.metadata.description,
          path: "/soluciones/off-grid",
          imagePath: "/assets/solutions/off-grid-1.jpg",
        })}
      />
      <SolutionDetailPage solutionKey="off-grid" />
    </>
  );
}
