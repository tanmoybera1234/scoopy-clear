import type { Metadata } from "next";
import { AnalysisWorkspace } from "@/components/analysis/AnalysisWorkspace";

export const metadata: Metadata = {
  title: "Project Brief Analysis — Scoopy Clear",
};

export default function ProjectAnalysisPage() {
  return <AnalysisWorkspace />;
}
