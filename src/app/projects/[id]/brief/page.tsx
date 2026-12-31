import type { Metadata } from "next";
import { BriefDocumentEditor } from "@/components/brief/BriefDocumentEditor";

export const metadata: Metadata = {
  title: "Your Draft Project Brief — Scoopy Clear",
};

export default function ProjectBriefPage() {
  return <BriefDocumentEditor />;
}
