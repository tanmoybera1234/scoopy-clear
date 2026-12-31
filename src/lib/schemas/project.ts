import { z } from "zod";
import {
  AnalysisResultSchema,
  DeliverableStatusSchema,
  MAX_REQUEST_LENGTH,
  QuestionPrioritySchema,
} from "@/lib/schemas/analysis";

export const UuidSchema = z.string().uuid("Invalid identifier.");

export const ProjectStatusSchema = z.enum(["draft", "ready", "archived"]);

export const ProjectPatchSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Project title cannot be empty.")
      .max(160, "Project title must be 160 characters or fewer.")
      .optional(),
    status: ProjectStatusSchema.optional(),
  })
  .refine((v) => v.title !== undefined || v.status !== undefined, {
    message: "Provide at least one field to update.",
  });

export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  rawRequest: z.string().trim().min(1).max(MAX_REQUEST_LENGTH),
  analysis: AnalysisResultSchema.optional(),
});

export const RequirementPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(4000).optional(),
    whyUnclear: z.string().max(2000).optional(),
    clarificationNeeded: z.string().max(2000).optional(),
    whyItMatters: z.string().max(2000).optional(),
  })
  .refine(
    (v) =>
      v.title !== undefined ||
      v.description !== undefined ||
      v.whyUnclear !== undefined ||
      v.clarificationNeeded !== undefined ||
      v.whyItMatters !== undefined,
    { message: "Provide at least one field to update." }
  );

export const BriefSectionPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    content: z.string().max(10000).optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Provide title or content to update.",
  });

export const CreateDeliverableSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional().default(""),
  status: DeliverableStatusSchema.optional().default("needs_clarification"),
  evidence: z.string().max(1000).optional(),
});

export const DeliverablePatchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    status: DeliverableStatusSchema.optional(),
    checked: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.description !== undefined ||
      v.status !== undefined ||
      v.checked !== undefined,
    { message: "Provide at least one field to update." }
  );

export const CreateQuestionSchema = z.object({
  priority: QuestionPrioritySchema.optional().default("medium"),
  question: z.string().trim().min(1).max(2000),
  whyItMatters: z.string().max(2000).optional().default(""),
});

export const QuestionPatchSchema = z
  .object({
    priority: QuestionPrioritySchema.optional(),
    question: z.string().trim().min(1).max(2000).optional(),
    whyItMatters: z.string().max(2000).optional(),
  })
  .refine(
    (v) =>
      v.priority !== undefined ||
      v.question !== undefined ||
      v.whyItMatters !== undefined,
    { message: "Provide at least one field to update." }
  );

export interface ProjectSummary {
  id: string;
  title: string;
  rawRequestPreview: string;
  status: "draft" | "ready" | "archived";
  sufficiency: "sufficient" | "insufficient" | null;
  modelUsed: string | null;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  deliverablesCount: number;
  deliverablesChecked: number;
  questionsCount: number;
  analyzedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HydratedProject {
  id: string;
  workspaceId: string;
  title: string;
  rawRequest: string;
  status: "draft" | "ready" | "archived";
  sufficiency: "sufficient" | "insufficient" | null;
  insufficiencyReason: string;
  modelUsed: string | null;
  analyzedAt: string | null;
  createdAt: string;
  updatedAt: string;
  baselineAnalysis: z.infer<typeof AnalysisResultSchema> | null;
  confirmed: z.infer<typeof AnalysisResultSchema>["confirmed"];
  unclear: z.infer<typeof AnalysisResultSchema>["unclear"];
  missing: z.infer<typeof AnalysisResultSchema>["missing"];
  briefSections: z.infer<typeof AnalysisResultSchema>["briefSections"];
  deliverables: z.infer<typeof AnalysisResultSchema>["deliverables"];
  clientQuestions: z.infer<typeof AnalysisResultSchema>["clientQuestions"];
}
