import { z } from "zod";

export const MAX_REQUEST_LENGTH = 5000;

export const AnalyzeRequestSchema = z.object({
  rawRequest: z
    .string()
    .trim()
    .min(1, "Please paste a client project request before analysing.")
    .max(
      MAX_REQUEST_LENGTH,
      `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`
    ),
});

export const RequirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]);

export const RequirementCategorySchema = z.enum([
  "Feature",
  "Deliverable",
  "Constraint",
  "Requirement",
]);

export const ConfirmedRequirementSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: RequirementCategorySchema,
  sourceQuote: z.string().min(1),
  startIndex: z.number().int().nonnegative().optional(),
  endIndex: z.number().int().nonnegative().optional(),
});

export const UnclearRequirementSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  sourceQuote: z.string().min(1),
  whyUnclear: z.string().min(1),
  clarificationNeeded: z.string().min(1),
  startIndex: z.number().int().nonnegative().optional(),
  endIndex: z.number().int().nonnegative().optional(),
});

export const MissingDecisionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  whyItMatters: z.string().min(1),
  statusLabel: z.string().min(1).default("To be confirmed"),
});

export const BriefSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content: z.string(),
  badge: z.enum(["none", "unclear", "error"]).default("none"),
  badgeLabel: z.string().optional(),
  placeholder: z.string().optional(),
  rows: z.number().int().min(2).max(10).default(2),
});

export const DeliverableStatusSchema = z.enum([
  "confirmed",
  "needs_clarification",
  "unspecified",
]);

export const DeliverableItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  status: DeliverableStatusSchema,
  evidence: z.string().optional(),
  checked: z.boolean().default(false),
});

export const QuestionPrioritySchema = z.enum(["high", "medium", "low"]);

export const ClientQuestionSchema = z.object({
  id: z.string().min(1),
  priority: QuestionPrioritySchema,
  question: z.string().min(1),
  whyItMatters: z.string(),
});

export const AnalysisResultSchema = z.object({
  sufficiency: z.enum(["sufficient", "insufficient"]),
  insufficiencyReason: z.string().optional().default(""),
  originalRequest: z.string(),
  confirmed: z.array(ConfirmedRequirementSchema),
  unclear: z.array(UnclearRequirementSchema),
  missing: z.array(MissingDecisionSchema),
  deliverables: z.array(DeliverableItemSchema),
  clientQuestions: z.array(ClientQuestionSchema),
  briefSections: z.array(BriefSectionSchema),
  analyzedAt: z.string(),
});

export const AnalysisErrorSchema = z.object({
  code: z.string(),
  title: z.string(),
  message: z.string(),
});

export const AnalysisPhaseSchema = z.enum([
  "idle",
  "analysing",
  "success",
  "error",
  "insufficient",
]);

export const PersistedWorkspaceSchema = z.object({
  version: z.literal(1),
  draftInput: z.string(),
  baselineAnalysis: AnalysisResultSchema.nullable(),
  confirmed: z.array(ConfirmedRequirementSchema),
  unclear: z.array(UnclearRequirementSchema),
  missing: z.array(MissingDecisionSchema),
  deliverables: z.array(DeliverableItemSchema),
  clientQuestions: z.array(ClientQuestionSchema),
  briefSections: z.array(BriefSectionSchema),
  lastOriginalRequest: z.string(),
  analyzedAt: z.string().nullable(),
  sufficiency: z.enum(["sufficient", "insufficient"]).nullable(),
});

export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;
export type ConfirmedRequirement = z.infer<typeof ConfirmedRequirementSchema>;
export type UnclearRequirement = z.infer<typeof UnclearRequirementSchema>;
export type MissingDecision = z.infer<typeof MissingDecisionSchema>;
export type BriefSection = z.infer<typeof BriefSectionSchema>;
export type DeliverableStatus = z.infer<typeof DeliverableStatusSchema>;
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
export type AnalysisError = z.infer<typeof AnalysisErrorSchema>;
export type AnalysisPhase = z.infer<typeof AnalysisPhaseSchema>;
export type PersistedWorkspace = z.infer<typeof PersistedWorkspaceSchema>;
