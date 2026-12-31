/**
 * Typed Supabase schema matching migrations 20261230000001–0003.
 * Replace anytime with: npx supabase gen types typescript --local > src/lib/supabase/types.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface PlanRow {
  id: string;
  name: string;
  monthly_analysis_quota: number;
  per_minute_limit: number;
  max_attachments_per_project: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  preferred_theme: "light" | "dark";
  plan_id: string;
  monthly_quota_override: number | null;
  per_minute_limit_override: number | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  is_personal: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectRow {
  id: string;
  workspace_id: string;
  owner_id: string;
  title: string;
  raw_request: string;
  status: "draft" | "ready" | "archived";
  sufficiency: "sufficient" | "insufficient" | null;
  insufficiency_reason: string;
  model_used: string | null;
  baseline_snapshot: Json | null;
  verification_stats: Json | null;
  analyzed_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectRequirementRow {
  id: string;
  project_id: string;
  kind: "confirmed" | "unclear" | "missing";
  category: "Feature" | "Deliverable" | "Constraint" | "Requirement" | null;
  title: string;
  description: string | null;
  why_unclear: string | null;
  clarification_needed: string | null;
  why_it_matters: string | null;
  status_label: string;
  source_quote: string | null;
  start_index: number | null;
  end_index: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectBriefSectionRow {
  id: string;
  project_id: string;
  section_key: string;
  title: string;
  content: string;
  badge: "none" | "unclear" | "error";
  badge_label: string | null;
  rows: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectDeliverableRow {
  id: string;
  project_id: string;
  name: string;
  description: string;
  status: "confirmed" | "needs_clarification" | "unspecified";
  evidence: string | null;
  checked: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectQuestionRow {
  id: string;
  project_id: string;
  priority: "high" | "medium" | "low";
  question: string;
  why_it_matters: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AnalysisUsageLogRow {
  id: string;
  user_id: string;
  project_id: string | null;
  model_used: string | null;
  http_status: number;
  error_code: string | null;
  counted_for_monthly_quota: boolean;
  counted_for_rate_limit: boolean;
  input_char_count: number;
  duration_ms: number | null;
  created_at: string;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason: "ok" | "rate_limit_minute" | "quota_monthly_exceeded";
  plan_id: string;
  monthly_limit: number;
  monthly_used: number;
  per_minute_limit: number;
  minute_used: number;
  retry_after_seconds: number;
}
