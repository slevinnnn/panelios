import type { Metadata } from "next";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

export const metadata: Metadata = {
  title: SOLUTIONS_CATALOG["on-grid"].metadata.title,
  description: SOLUTIONS_CATALOG["on-grid"].metadata.description,
};

export default function OnGridSolutionPage() {
  return <SolutionDetailPage solutionKey="on-grid" />;
}
