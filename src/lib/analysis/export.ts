import type {
  BriefSection,
  ClientQuestion,
  DeliverableItem,
  QuestionPriority,
} from "@/lib/schemas/analysis";

/**
 * Formats the editable project brief as structured Markdown ("Copy Full Brief").
 */
export function formatBriefAsMarkdown(sections: BriefSection[]): string {
  const header = "# Draft Project Brief\n\n_Status: DRAFT — Unresolved items are marked \"To be confirmed\"._\n";
  const body = sections
    .map((section) => {
      const statusSuffix =
        section.badge !== "none" && section.badgeLabel
          ? ` _(${section.badgeLabel})_`
          : "";
      const content = section.content.trim() || "To be confirmed.";
      return `## ${section.title}${statusSuffix}\n\n${content}`;
    })
    .join("\n\n---\n\n");

  return `${header}\n${body}`;
}

/**
 * Formats the editable project brief as clean plain text ("Copy as Plain Text"),
 * distinct from Markdown with no formatting symbols.
 */
export function formatBriefAsPlainText(sections: BriefSection[]): string {
  const header = "DRAFT PROJECT BRIEF\nStatus: DRAFT — Unresolved items are marked \"To be confirmed\".\n";
  const divider = "=".repeat(40);
  const body = sections
    .map((section) => {
      const statusSuffix =
        section.badge !== "none" && section.badgeLabel
          ? ` [${section.badgeLabel}]`
          : "";
      const content = section.content.trim() || "To be confirmed.";
      return `${section.title.toUpperCase()}${statusSuffix}\n${content}`;
    })
    .join("\n\n");

  return `${header}${divider}\n\n${body}`;
}

/**
 * Formats the deliverables checklist as Markdown task list items.
 */
export function formatChecklistAsMarkdown(items: DeliverableItem[]): string {
  const confirmed = items.filter((i) => i.status === "confirmed");
  const pending = items.filter((i) => i.status !== "confirmed");

  const renderGroup = (heading: string, group: DeliverableItem[]) => {
    if (group.length === 0) return `## ${heading}\n\n_No items yet._`;
    const lines = group.map((item) => {
      const mark = item.checked ? "x" : " ";
      const desc = item.description.trim() ? ` — ${item.description.trim()}` : "";
      const evidence = item.evidence?.trim() ? `\n  - Evidence: "${item.evidence.trim()}"` : "";
      return `- [${mark}] **${item.name}**${desc}${evidence}`;
    });
    return `## ${heading}\n\n${lines.join("\n")}`;
  };

  return [
    "# Deliverables Checklist",
    "",
    renderGroup("Explicitly Mentioned Deliverables (CONFIRMED)", confirmed),
    "",
    renderGroup("Deliverables Requiring Clarification (TO BE CONFIRMED)", pending),
  ].join("\n");
}

/**
 * Formats the deliverables checklist as clean plain text.
 */
export function formatChecklistAsPlainText(items: DeliverableItem[]): string {
  if (items.length === 0) return "Deliverables Checklist\n\nNo deliverables added yet.";
  const lines = items.map((item) => {
    const mark = item.checked ? "[x]" : "[ ]";
    const statusLabel =
      item.status === "confirmed"
        ? "Confirmed"
        : item.status === "needs_clarification"
          ? "Needs Clarification"
          : "Unspecified";
    return `${mark} ${item.name} (${statusLabel})`;
  });
  return `DELIVERABLES CHECKLIST\n\n${lines.join("\n")}`;
}

const PRIORITY_LABELS: Record<QuestionPriority, string> = {
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
};

/**
 * Formats client questions as grouped Markdown ("Copy All Questions" rich format).
 */
export function formatQuestionsAsMarkdown(questions: ClientQuestion[]): string {
  const order: QuestionPriority[] = ["high", "medium", "low"];
  const groups = order
    .map((priority) => {
      const items = questions.filter((q) => q.priority === priority);
      if (items.length === 0) return null;
      const lines = items.map((q, idx) => {
        const why = q.whyItMatters.trim()
          ? `\n   _Why this matters:_ ${q.whyItMatters.trim()}`
          : "";
        return `${idx + 1}. **${q.question.trim()}**${why}`;
      });
      return `## ${PRIORITY_LABELS[priority]}\n\n${lines.join("\n\n")}`;
    })
    .filter((block): block is string => block !== null);

  if (groups.length === 0) return "# Questions to Ask Your Client\n\n_No questions yet._";
  return `# Questions to Ask Your Client\n\n${groups.join("\n\n")}`;
}

/**
 * Formats client questions as numbered plain text ready to paste into email/WhatsApp.
 */
export function formatQuestionsAsPlainText(questions: ClientQuestion[]): string {
  if (questions.length === 0) return "No client questions added yet.";
  return questions
    .map((q, idx) => `${idx + 1}. ${q.question.trim()}`)
    .join("\n\n");
}
