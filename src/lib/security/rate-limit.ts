import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { RateLimitCheckResult } from "@/lib/supabase/types";

/**
 * Checks the authenticated user's sliding-window per-minute limit AND monthly quota
 * inside PostgreSQL (`public.check_analysis_rate_limit`).
 */
export async function checkUserAnalysisLimit(
  supabase: SupabaseClient
): Promise<RateLimitCheckResult> {
  const { data, error } = await supabase.rpc("check_analysis_rate_limit");
  if (error || !data) {
    throw new Error("Could not verify analysis quota against database.");
  }
  return data as RateLimitCheckResult;
}

/**
 * Records an analysis telemetry event via `public.log_analysis_usage` RPC.
 * Never logs raw client request text or API keys.
 */
export async function recordAnalysisUsage(
  supabase: SupabaseClient,
  entry: {
    projectId?: string | null;
    modelUsed?: string | null;
    httpStatus: number;
    errorCode?: string | null;
    countedForMonthlyQuota: boolean;
    countedForRateLimit: boolean;
    inputCharCount: number;
    durationMs?: number | null;
  }
): Promise<void> {
  try {
    await supabase.rpc("log_analysis_usage", {
      p_project_id: entry.projectId ?? null,
      p_model_used: entry.modelUsed ?? null,
      p_http_status: entry.httpStatus,
      p_error_code: entry.errorCode ?? null,
      p_counted_for_monthly_quota: entry.countedForMonthlyQuota,
      p_counted_for_rate_limit: entry.countedForRateLimit,
      p_input_char_count: entry.inputCharCount,
      p_duration_ms: entry.durationMs ?? null,
    });
  } catch {
    // Telemetry failure must not mask the real analysis response
  }
}
