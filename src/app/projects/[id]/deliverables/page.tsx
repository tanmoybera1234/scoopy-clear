import type { Metadata } from "next";
import { DeliverablesBoard } from "@/components/deliverables/DeliverablesBoard";

export const metadata: Metadata = {
  title: "Deliverables Checklist — Scoopy Clear",
};

export default function ProjectDeliverablesPage() {
  return <DeliverablesBoard />;
}
