import type { Metadata } from "next";
import { StatesShowcase } from "@/components/states/StatesShowcase";

export const metadata: Metadata = {
  title: "Analysis Interaction States — Scoopy Clear",
};

export default function StatesPage() {
  return <StatesShowcase />;
}
