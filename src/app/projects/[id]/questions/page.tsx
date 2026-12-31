import type { Metadata } from "next";
import { QuestionsBoard } from "@/components/questions/QuestionsBoard";

export const metadata: Metadata = {
  title: "Questions to Ask Your Client — Scoopy Clear",
};

export default function ProjectQuestionsPage() {
  return <QuestionsBoard />;
}
