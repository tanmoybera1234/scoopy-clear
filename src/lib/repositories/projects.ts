import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AnalysisResultSchema,
  type AnalysisResult,
  type BriefSection,
  type ClientQuestion,
  type ConfirmedRequirement,
  type DeliverableItem,
  type MissingDecision,
  type UnclearRequirement,
} from "@/lib/schemas/analysis";
import type { HydratedProject, ProjectSummary } from "@/lib/schemas/project";
import type {
  ProjectBriefSectionRow,
  ProjectDeliverableRow,
  ProjectQuestionRow,
  ProjectRequirementRow,
  ProjectRow,
} from "@/lib/supabase/types";

/**
 * Generates a concise human-readable title from the raw client request or analysis.
 */
export function deriveProjectTitle(
  rawRequest: string,
  analysis?: AnalysisResult | null
): string {
  const overview = analysis?.briefSections?.find((s) => s.id === "overview")?.content?.trim();
  if (overview && overview.length > 0 && overview.toLowerCase() !== "to be confirmed.") {
    const firstSentence = overview.split(/[.!?\n]/)[0]?.trim() ?? "";
    if (firstSentence.length >= 6 && firstSentence.length <= 72) {
      return firstSentence;
    }
    if (firstSentence.length > 72) {
      return `${firstSentence.slice(0, 69).trimEnd()}...`;
    }
  }

  const firstConfirmed = analysis?.confirmed?.[0]?.title?.trim();
  if (firstConfirmed) {
    return firstConfirmed.slice(0, 80);
  }

  const cleaned = rawRequest.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Untitled Project";
  return cleaned.length <= 64 ? cleaned : `${cleaned.slice(0, 61).trimEnd()}...`;
}

export async function listUserProjects(
  supabase: SupabaseClient,
  options: { search?: string; status?: string; limit?: number } = {}
): Promise<ProjectSummary[]> {
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));

  let query = supabase
    .from("projects")
    .select(
      "id, title, raw_request, status, sufficiency, model_used, analyzed_at, created_at, updated_at"
    )
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (
    options.status === "draft" ||
    options.status === "ready" ||
    options.status === "archived"
  ) {
    query = query.eq("status", options.status);
  }

  const trimmedSearch = options.search?.trim();
  if (trimmedSearch) {
    const safe = trimmedSearch.replace(/[%_,]/g, "");
    if (safe) {
      query = query.or(`title.ilike.%${safe}%,raw_request.ilike.%${safe}%`);
    }
  }

  const { data: projects, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  if (!projects || projects.length === 0) return [];

  const projectIds = projects.map((p) => p.id);

  const [reqRes, delivRes, qRes] = await Promise.all([
    supabase
      .from("project_requirements")
      .select("project_id, kind")
      .in("project_id", projectIds),
    supabase
      .from("project_deliverables")
      .select("project_id, checked")
      .in("project_id", projectIds),
    supabase
      .from("project_questions")
      .select("project_id")
      .in("project_id", projectIds),
  ]);

  const countsMap = new Map<
    string,
    {
      confirmed: number;
      unclear: number;
      missing: number;
      deliverables: number;
      checked: number;
      questions: number;
    }
  >();

  for (const id of projectIds) {
    countsMap.set(id, {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      deliverables: 0,
      checked: 0,
      questions: 0,
    });
  }

  for (const row of reqRes.data ?? []) {
    const entry = countsMap.get(row.project_id as string);
    if (!entry) continue;
    if (row.kind === "confirmed") entry.confirmed += 1;
    else if (row.kind === "unclear") entry.unclear += 1;
    else if (row.kind === "missing") entry.missing += 1;
  }

  for (const row of delivRes.data ?? []) {
    const entry = countsMap.get(row.project_id as string);
    if (!entry) continue;
    entry.deliverables += 1;
    if (row.checked) entry.checked += 1;
  }

  for (const row of qRes.data ?? []) {
    const entry = countsMap.get(row.project_id as string);
    if (!entry) continue;
    entry.questions += 1;
  }

  return projects.map((p) => {
    const c = countsMap.get(p.id) ?? {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      deliverables: 0,
      checked: 0,
      questions: 0,
    };
    const preview = p.raw_request.replace(/\s+/g, " ").trim();
    return {
      id: p.id,
      title: p.title,
      rawRequestPreview:
        preview.length <= 160 ? preview : `${preview.slice(0, 157).trimEnd()}...`,
      status: p.status,
      sufficiency: p.sufficiency,
      modelUsed: p.model_used,
      confirmedCount: c.confirmed,
      unclearCount: c.unclear,
      missingCount: c.missing,
      deliverablesCount: c.deliverables,
      deliverablesChecked: c.checked,
      questionsCount: c.questions,
      analyzedAt: p.analyzed_at,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  });
}

export async function getHydratedProject(
  supabase: SupabaseClient,
  projectId: string
): Promise<HydratedProject | null> {
  const { data: project, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    return null;
  }

  const p = project as ProjectRow;

  const [reqRes, briefRes, delivRes, qRes] = await Promise.all([
    supabase
      .from("project_requirements")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_brief_sections")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_deliverables")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_questions")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
  ]);

  const confirmed: ConfirmedRequirement[] = [];
  const unclear: UnclearRequirement[] = [];
  const missing: MissingDecision[] = [];

  for (const row of (reqRes.data ?? []) as ProjectRequirementRow[]) {
    if (row.kind === "confirmed" && row.source_quote) {
      confirmed.push({
        id: row.id,
        title: row.title,
        description: row.description ?? "",
        category: row.category ?? "Requirement",
        sourceQuote: row.source_quote,
        startIndex: row.start_index ?? undefined,
        endIndex: row.end_index ?? undefined,
      });
    } else if (row.kind === "unclear" && row.source_quote) {
      unclear.push({
        id: row.id,
        title: row.title,
        sourceQuote: row.source_quote,
        whyUnclear: row.why_unclear ?? "",
        clarificationNeeded: row.clarification_needed ?? "",
        startIndex: row.start_index ?? undefined,
        endIndex: row.end_index ?? undefined,
      });
    } else if (row.kind === "missing") {
      missing.push({
        id: row.id,
        title: row.title,
        whyItMatters: row.why_it_matters ?? "",
        statusLabel: row.status_label || "To be confirmed",
      });
    }
  }

  const briefSections: BriefSection[] = (
    (briefRes.data ?? []) as ProjectBriefSectionRow[]
  ).map((row) => ({
    id: row.section_key,
    title: row.title,
    content: row.content,
    badge: row.badge,
    badgeLabel: row.badge_label ?? undefined,
    rows: row.rows,
  }));

  const deliverables: DeliverableItem[] = (
    (delivRes.data ?? []) as ProjectDeliverableRow[]
  ).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    evidence: row.evidence ?? undefined,
    checked: row.checked,
  }));

  const clientQuestions: ClientQuestion[] = (
    (qRes.data ?? []) as ProjectQuestionRow[]
  ).map((row) => ({
    id: row.id,
    priority: row.priority,
    question: row.question,
    whyItMatters: row.why_it_matters,
  }));

  const parsedBaseline = AnalysisResultSchema.safeParse(p.baseline_snapshot);

  return {
    id: p.id,
    workspaceId: p.workspace_id,
    title: p.title,
    rawRequest: p.raw_request,
    status: p.status,
    sufficiency: p.sufficiency,
    insufficiencyReason: p.insufficiency_reason,
    modelUsed: p.model_used,
    analyzedAt: p.analyzed_at,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    baselineAnalysis: parsedBaseline.success ? parsedBaseline.data : null,
    confirmed,
    unclear,
    missing,
    briefSections,
    deliverables,
    clientQuestions,
  };
}

export async function saveAnalysisToDatabase(
  supabase: SupabaseClient,
  params: {
    projectId?: string | null;
    title?: string;
    rawRequest: string;
    modelUsed?: string | null;
    result: AnalysisResult;
    verificationStats?: Record<string, number> | null;
  }
): Promise<string> {
  const title =
    params.title?.trim() || deriveProjectTitle(params.rawRequest, params.result);

  const { data, error } = await supabase.rpc("save_analysis_project", {
    p_project_id: params.projectId ?? null,
    p_title: title,
    p_raw_request: params.rawRequest,
    p_sufficiency: params.result.sufficiency,
    p_insufficiency_reason: params.result.insufficiencyReason ?? "",
    p_model_used: params.modelUsed ?? null,
    p_baseline_snapshot: params.result,
    p_verification_stats: params.verificationStats ?? null,
    p_analyzed_at: params.result.analyzedAt,
    p_confirmed: params.result.confirmed,
    p_unclear: params.result.unclear,
    p_missing: params.result.missing,
    p_brief_sections: params.result.briefSections,
    p_deliverables: params.result.deliverables,
    p_questions: params.result.clientQuestions,
  });

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save analysis project.");
  }

  return data as string;
}
