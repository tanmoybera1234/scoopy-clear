import type { GeminiRawOutput } from "@/lib/gemini/schema";
import type {
  AnalysisResult,
  BriefSection,
  ClientQuestion,
  ConfirmedRequirement,
  DeliverableItem,
  MissingDecision,
  UnclearRequirement,
} from "@/lib/schemas/analysis";

interface MatchRange {
  quote: string;
  startIndex: number;
  endIndex: number;
}

/**
 * Deterministically locates an exact quote inside originalRequest.
 * 1. Exact contiguous substring (preferring an unused occurrence when possible).
 * 2. Case-insensitive contiguous substring (mapped back to exact original text).
 * 3. Whitespace-normalized match (mapped back to exact original text).
 *
 * Returns null if the quote cannot be verified verbatim — never invents text.
 */
function findVerifiedQuote(
  originalRequest: string,
  candidateQuote: string,
  usedRanges: Array<{ start: number; end: number }>
): MatchRange | null {
  const cleaned = candidateQuote.trim().replace(/^["“”']+|[""”']+$/g, "").trim();
  if (!cleaned || cleaned.length < 2) return null;

  const isRangeUsed = (start: number, end: number) =>
    usedRanges.some((r) => r.start === start && r.end === end);

  // 1. Exact match
  let searchFrom = 0;
  let firstExact: MatchRange | null = null;
  while (searchFrom < originalRequest.length) {
    const idx = originalRequest.indexOf(cleaned, searchFrom);
    if (idx === -1) break;
    const end = idx + cleaned.length;
    const match: MatchRange = {
      quote: originalRequest.slice(idx, end),
      startIndex: idx,
      endIndex: end,
    };
    if (!firstExact) firstExact = match;
    if (!isRangeUsed(idx, end)) return match;
    searchFrom = idx + 1;
  }
  if (firstExact) return firstExact;

  // 2. Case-insensitive match
  const lowerOriginal = originalRequest.toLowerCase();
  const lowerCleaned = cleaned.toLowerCase();
  searchFrom = 0;
  let firstCaseInsensitive: MatchRange | null = null;
  while (searchFrom < originalRequest.length) {
    const idx = lowerOriginal.indexOf(lowerCleaned, searchFrom);
    if (idx === -1) break;
    const end = idx + cleaned.length;
    const match: MatchRange = {
      quote: originalRequest.slice(idx, end),
      startIndex: idx,
      endIndex: end,
    };
    if (!firstCaseInsensitive) firstCaseInsensitive = match;
    if (!isRangeUsed(idx, end)) return match;
    searchFrom = idx + 1;
  }
  if (firstCaseInsensitive) return firstCaseInsensitive;

  // 3. Whitespace-tolerant regex match (still returns exact original substring)
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = new RegExp(escaped.join("\\s+"), "i");
    const m = pattern.exec(originalRequest);
    if (m && m[0]) {
      return {
        quote: m[0],
        startIndex: m.index,
        endIndex: m.index + m[0].length,
      };
    }
  }

  return null;
}

function buildBriefSections(raw: GeminiRawOutput["draftBrief"]): BriefSection[] {
  const safe = (value: string, fallback = "To be confirmed.") =>
    value.trim().length > 0 ? value.trim() : fallback;
  const estimateRows = (text: string, minRows: number) => {
    const lines = text.split(/\r?\n/).reduce((acc, line) => {
      return acc + Math.max(1, Math.ceil(line.length / 82));
    }, 0);
    return Math.max(minRows, Math.min(10, lines));
  };

  return [
    {
      id: "overview",
      title: "1. Project Overview",
      content: safe(raw.projectOverview),
      badge: "none",
      rows: estimateRows(safe(raw.projectOverview), 2),
    },
    {
      id: "objectives",
      title: "2. Project Objectives",
      content: safe(raw.projectObjectives),
      badge: "none",
      rows: estimateRows(safe(raw.projectObjectives), 2),
    },
    {
      id: "scope",
      title: "3. Scope of Work",
      content: safe(raw.scopeOfWork),
      badge: "none",
      rows: estimateRows(safe(raw.scopeOfWork), 2),
    },
    {
      id: "functional-requirements",
      title: "4. Functional Requirements",
      content: safe(raw.functionalRequirements),
      badge: "none",
      rows: estimateRows(safe(raw.functionalRequirements), 3),
    },
    {
      id: "deliverables",
      title: "5. Deliverables",
      content: safe(raw.deliverables),
      badge: "none",
      rows: estimateRows(safe(raw.deliverables), 3),
    },
    {
      id: "technical-requirements",
      title: "6. Technical Requirements",
      content: safe(raw.technicalRequirements),
      badge: "none",
      rows: estimateRows(safe(raw.technicalRequirements), 2),
    },
    {
      id: "timeline",
      title: "7. Timeline and Deadline",
      content: safe(raw.timelineAndDeadline),
      badge: "unclear",
      badgeLabel: "To be confirmed",
      rows: estimateRows(safe(raw.timelineAndDeadline), 2),
    },
    {
      id: "client-responsibilities",
      title: "8. Client Responsibilities",
      content: safe(raw.clientResponsibilities),
      badge: "error",
      badgeLabel: "To be confirmed",
      rows: estimateRows(safe(raw.clientResponsibilities), 2),
    },
    {
      id: "acceptance-criteria",
      title: "9. Acceptance Criteria",
      content: safe(raw.acceptanceCriteria),
      badge: "error",
      badgeLabel: "To be confirmed",
      rows: estimateRows(safe(raw.acceptanceCriteria), 2),
    },
    {
      id: "pending-decisions",
      title: "10. Pending Decisions",
      content: safe(raw.pendingDecisions),
      badge: "none",
      rows: estimateRows(safe(raw.pendingDecisions), 3),
    },
  ];
}

/**
 * Verifies every quotation against the exact original client message.
 * Any ungrounded quote on a Confirmed or Unclear item prevents it from being
 * presented as a verified quotation — instead it is honestly moved to Missing
 * ("To be confirmed"). Deliverable evidence quotes are likewise verified.
 */
export function verifyAndNormalizeAnalysis(
  originalRequest: string,
  raw: GeminiRawOutput
): {
  result: AnalysisResult;
  verificationStats: {
    confirmedVerified: number;
    unclearVerified: number;
    downgradedToMissing: number;
    strippedDeliverableEvidence: number;
  };
} {
  const usedRanges: Array<{ start: number; end: number }> = [];
  const confirmed: ConfirmedRequirement[] = [];
  const unclear: UnclearRequirement[] = [];
  const missing: MissingDecision[] = [];

  let downgradedToMissing = 0;
  let strippedDeliverableEvidence = 0;

  // Verify Confirmed requirements
  raw.confirmed.forEach((item, idx) => {
    const match = findVerifiedQuote(originalRequest, item.sourceQuote, usedRanges);
    if (match) {
      usedRanges.push({ start: match.startIndex, end: match.endIndex });
      confirmed.push({
        id: `confirmed-${idx + 1}`,
        title: item.title.trim(),
        description: item.description.trim(),
        category: item.category,
        sourceQuote: match.quote,
        startIndex: match.startIndex,
        endIndex: match.endIndex,
      });
    } else {
      downgradedToMissing += 1;
      missing.push({
        id: `missing-downgraded-${downgradedToMissing}`,
        title: item.title.trim(),
        whyItMatters: `${item.description.trim()} (Needs confirmation: no exact matching quote was found in the original client request.)`,
        statusLabel: "To be confirmed",
      });
    }
  });

  // Verify Unclear requirements
  raw.unclear.forEach((item, idx) => {
    const match = findVerifiedQuote(originalRequest, item.sourceQuote, usedRanges);
    if (match) {
      usedRanges.push({ start: match.startIndex, end: match.endIndex });
      unclear.push({
        id: `unclear-${idx + 1}`,
        title: item.title.trim(),
        sourceQuote: match.quote,
        whyUnclear: item.whyUnclear.trim(),
        clarificationNeeded: item.clarificationNeeded.trim(),
        startIndex: match.startIndex,
        endIndex: match.endIndex,
      });
    } else {
      downgradedToMissing += 1;
      missing.push({
        id: `missing-downgraded-${downgradedToMissing}`,
        title: item.title.trim(),
        whyItMatters: `${item.whyUnclear.trim()} ${item.clarificationNeeded.trim()} (Needs confirmation: no exact matching quote was found in the original client request.)`,
        statusLabel: "To be confirmed",
      });
    }
  });

  // Append genuine Missing decisions
  raw.missing.forEach((item, idx) => {
    missing.push({
      id: `missing-${idx + 1}`,
      title: item.title.trim(),
      whyItMatters: item.whyItMatters.trim(),
      statusLabel: "To be confirmed",
    });
  });

  // Verify Deliverables & evidence quotes
  const deliverables: DeliverableItem[] = raw.deliverables.map((item, idx) => {
    const rawEvidence = (item.evidence ?? "").trim();
    let verifiedEvidence: string | undefined;
    let status = item.status;

    if (rawEvidence) {
      const match = findVerifiedQuote(originalRequest, rawEvidence, []);
      if (match) {
        verifiedEvidence = match.quote;
      } else {
        strippedDeliverableEvidence += 1;
        if (status === "confirmed") {
          status = "needs_clarification";
        }
      }
    } else if (status === "confirmed") {
      // Never mark a deliverable confirmed without quote backing
      status = "needs_clarification";
    }

    return {
      id: `deliv-${idx + 1}`,
      name: item.name.trim(),
      description: item.description.trim(),
      status,
      evidence: verifiedEvidence,
      checked: false,
    };
  });

  const clientQuestions: ClientQuestion[] = raw.clientQuestions.map(
    (item, idx) => ({
      id: `q-${idx + 1}`,
      priority: item.priority,
      question: item.question.trim(),
      whyItMatters: item.whyItMatters.trim(),
    })
  );

  // If zero verified confirmed requirements were extracted, treat honestly as insufficient
  const sufficiency =
    raw.sufficiency === "insufficient" ||
    (confirmed.length === 0 && unclear.length === 0)
      ? "insufficient"
      : "sufficient";

  return {
    result: {
      sufficiency,
      insufficiencyReason:
        sufficiency === "insufficient"
          ? raw.insufficiencyReason.trim() ||
            "The client message does not contain enough concrete scope details to extract confirmed requirements yet."
          : "",
      originalRequest,
      confirmed,
      unclear,
      missing,
      deliverables,
      clientQuestions,
      briefSections: buildBriefSections(raw.draftBrief),
      analyzedAt: new Date().toISOString(),
    },
    verificationStats: {
      confirmedVerified: confirmed.length,
      unclearVerified: unclear.length,
      downgradedToMissing,
      strippedDeliverableEvidence,
    },
  };
}
