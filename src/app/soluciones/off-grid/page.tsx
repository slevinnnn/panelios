import type { Metadata } from "next";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

export const metadata: Metadata = {
  title: SOLUTIONS_CATALOG["off-grid"].metadata.title,
  description: SOLUTIONS_CATALOG["off-grid"].metadata.description,
};

export default function OffGridSolutionPage() {
  return <SolutionDetailPage solutionKey="off-grid" />;
}
