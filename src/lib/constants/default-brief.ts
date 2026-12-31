import type { BriefSection } from "@/lib/schemas/analysis";

/**
 * Empty baseline template preserving the exact 10-section structure from the
 * Stitch Editable Project Brief screen. Contains zero fabricated AI content.
 */
export const DEFAULT_BRIEF_SECTIONS: BriefSection[] = [
  {
    id: "overview",
    title: "1. Project Overview",
    content: "",
    badge: "none",
    placeholder: "Summarize the project after analysing a client request or type your own overview...",
    rows: 2,
  },
  {
    id: "objectives",
    title: "2. Project Objectives",
    content: "",
    badge: "none",
    placeholder: "List the business or user objectives agreed with the client...",
    rows: 2,
  },
  {
    id: "scope",
    title: "3. Scope of Work",
    content: "",
    badge: "none",
    placeholder: "Describe included work and mark unresolved details as \"To be confirmed\"...",
    rows: 2,
  },
  {
    id: "functional-requirements",
    title: "4. Functional Requirements",
    content: "",
    badge: "none",
    placeholder: "Document confirmed and pending functional requirements...",
    rows: 3,
  },
  {
    id: "deliverables",
    title: "5. Deliverables",
    content: "",
    badge: "none",
    placeholder: "List agreed project deliverables...",
    rows: 3,
  },
  {
    id: "technical-requirements",
    title: "6. Technical Requirements",
    content: "",
    badge: "none",
    placeholder: "Capture stated technical constraints, stack, hosting, or integration needs...",
    rows: 2,
  },
  {
    id: "timeline",
    title: "7. Timeline and Deadline",
    content: "",
    badge: "unclear",
    badgeLabel: "To be confirmed",
    placeholder: "To be confirmed. Add target launch date and milestone schedule once agreed.",
    rows: 2,
  },
  {
    id: "client-responsibilities",
    title: "8. Client Responsibilities",
    content: "",
    badge: "error",
    badgeLabel: "To be confirmed",
    placeholder: "To be confirmed. Note assets, copy, accounts, or approvals the client must supply.",
    rows: 2,
  },
  {
    id: "acceptance-criteria",
    title: "9. Acceptance Criteria",
    content: "",
    badge: "error",
    badgeLabel: "To be confirmed",
    placeholder: "To be confirmed. Define sign-off criteria for delivery and launch.",
    rows: 2,
  },
  {
    id: "pending-decisions",
    title: "10. Pending Decisions",
    content: "",
    badge: "none",
    placeholder: "Track unresolved decisions (budget, scope, integrations, ownership)...",
    rows: 3,
  },
];
