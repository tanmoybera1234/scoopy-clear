import { z } from "zod";
import { Type, type Schema } from "@google/genai";
import {
  DeliverableStatusSchema,
  QuestionPrioritySchema,
  RequirementCategorySchema,
} from "@/lib/schemas/analysis";

/**
 * Strict Zod schema for validating the raw JSON returned by Google Gemini.
 * Notice `missing` intentionally has NO sourceQuote field so missing items
 * can never carry invented quotations.
 */
export const GeminiRawOutputSchema = z.object({
  sufficiency: z.enum(["sufficient", "insufficient"]),
  insufficiencyReason: z.string().default(""),
  confirmed: z.array(
    z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      category: RequirementCategorySchema,
      sourceQuote: z.string().min(1),
    })
  ),
  unclear: z.array(
    z.object({
      title: z.string().min(1),
      sourceQuote: z.string().min(1),
      whyUnclear: z.string().min(1),
      clarificationNeeded: z.string().min(1),
    })
  ),
  missing: z.array(
    z.object({
      title: z.string().min(1),
      whyItMatters: z.string().min(1),
    })
  ),
  deliverables: z.array(
    z.object({
      name: z.string().min(1),
      description: z.string().min(1),
      status: DeliverableStatusSchema,
      evidence: z.string().optional().default(""),
    })
  ),
  clientQuestions: z.array(
    z.object({
      priority: QuestionPrioritySchema,
      question: z.string().min(1),
      whyItMatters: z.string().min(1),
    })
  ),
  draftBrief: z.object({
    projectOverview: z.string(),
    projectObjectives: z.string(),
    scopeOfWork: z.string(),
    functionalRequirements: z.string(),
    deliverables: z.string(),
    technicalRequirements: z.string(),
    timelineAndDeadline: z.string(),
    clientResponsibilities: z.string(),
    acceptanceCriteria: z.string(),
    pendingDecisions: z.string(),
  }),
});

export type GeminiRawOutput = z.infer<typeof GeminiRawOutputSchema>;

/**
 * OpenAPI-compatible response schema passed to @google/genai structured output.
 */
export const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: [
    "sufficiency",
    "insufficiencyReason",
    "confirmed",
    "unclear",
    "missing",
    "deliverables",
    "clientQuestions",
    "draftBrief",
  ],
  properties: {
    sufficiency: {
      type: Type.STRING,
      enum: ["sufficient", "insufficient"],
      description:
        "Use 'insufficient' when the client request is too brief or generic to extract meaningful confirmed requirements (e.g. 'Need a website.').",
    },
    insufficiencyReason: {
      type: Type.STRING,
      description:
        "Empty string when sufficient. When insufficient, briefly explain why scope cannot yet be extracted.",
    },
    confirmed: {
      type: Type.ARRAY,
      description:
        "Explicitly stated, concrete requirements backed by an EXACT verbatim quote copied from inside <client_request>.",
      items: {
        type: Type.OBJECT,
        required: ["title", "description", "category", "sourceQuote"],
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ["Feature", "Deliverable", "Constraint", "Requirement"],
          },
          sourceQuote: {
            type: Type.STRING,
            description:
              "Exact contiguous substring copied character-for-character from the client request. Never paraphrase or add ellipses.",
          },
        },
      },
    },
    unclear: {
      type: Type.ARRAY,
      description:
        "Vague, subjective, or ambiguous statements present in the request that need measurable clarification.",
      items: {
        type: Type.OBJECT,
        required: [
          "title",
          "sourceQuote",
          "whyUnclear",
          "clarificationNeeded",
        ],
        properties: {
          title: { type: Type.STRING },
          sourceQuote: {
            type: Type.STRING,
            description:
              "Exact contiguous substring copied character-for-character from the client request. Never paraphrase or add ellipses.",
          },
          whyUnclear: { type: Type.STRING },
          clarificationNeeded: { type: Type.STRING },
        },
      },
    },
    missing: {
      type: Type.ARRAY,
      description:
        "Important project decisions completely absent from the request (e.g. budget, deadline, catalog size, ownership, acceptance criteria). Never include assumptions as confirmed.",
      items: {
        type: Type.OBJECT,
        required: ["title", "whyItMatters"],
        properties: {
          title: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
        },
      },
    },
    deliverables: {
      type: Type.ARRAY,
      description:
        "Deliverables separated by whether they are explicitly confirmed or still need clarification/definition.",
      items: {
        type: Type.OBJECT,
        required: ["name", "description", "status", "evidence"],
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["confirmed", "needs_clarification", "unspecified"],
          },
          evidence: {
            type: Type.STRING,
            description:
              "Exact verbatim quote from the client request if mentioned; empty string if unspecified.",
          },
        },
      },
    },
    clientQuestions: {
      type: Type.ARRAY,
      description:
        "Actionable questions for the client based directly on missing and unclear information, prioritized high/medium/low.",
      items: {
        type: Type.OBJECT,
        required: ["priority", "question", "whyItMatters"],
        properties: {
          priority: {
            type: Type.STRING,
            enum: ["high", "medium", "low"],
          },
          question: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
        },
      },
    },
    draftBrief: {
      type: Type.OBJECT,
      required: [
        "projectOverview",
        "projectObjectives",
        "scopeOfWork",
        "functionalRequirements",
        "deliverables",
        "technicalRequirements",
        "timelineAndDeadline",
        "clientResponsibilities",
        "acceptanceCriteria",
        "pendingDecisions",
      ],
      properties: {
        projectOverview: { type: Type.STRING },
        projectObjectives: { type: Type.STRING },
        scopeOfWork: { type: Type.STRING },
        functionalRequirements: { type: Type.STRING },
        deliverables: { type: Type.STRING },
        technicalRequirements: { type: Type.STRING },
        timelineAndDeadline: { type: Type.STRING },
        clientResponsibilities: { type: Type.STRING },
        acceptanceCriteria: { type: Type.STRING },
        pendingDecisions: { type: Type.STRING },
      },
    },
  },
};
