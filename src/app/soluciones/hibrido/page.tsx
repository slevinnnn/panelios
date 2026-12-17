import type { Metadata } from "next";
import { SolutionDetailPage } from "@/components/SolutionDetailPage";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

export const metadata: Metadata = {
  title: SOLUTIONS_CATALOG.hibrido.metadata.title,
  description: SOLUTIONS_CATALOG.hibrido.metadata.description,
};

export default function HibridoSolutionPage() {
  return <SolutionDetailPage solutionKey="hibrido" />;
}
