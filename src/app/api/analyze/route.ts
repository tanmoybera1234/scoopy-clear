import { NextResponse } from "next/server";
import { z } from "zod";
import { AnalyzeRequestSchema } from "@/lib/schemas/analysis";
import {
  AnalysisServiceError,
  analyzeClientRequestWithGemini,
} from "@/lib/gemini/client";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import {
  checkUserAnalysisLimit,
  recordAnalysisUsage,
} from "@/lib/security/rate-limit";
import { saveAnalysisToDatabase } from "@/lib/repositories/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AnalyzeWithProjectSchema = AnalyzeRequestSchema.extend({
  projectId: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160).optional(),
});

export async function POST(request: Request) {
  // 1. Require real Supabase session (verified via auth.getUser())
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { supabase } = auth;

  // 2. Parse & validate payload with Zod
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_INVALID_JSON",
          title: "Invalid request payload",
          message: "Could not parse the submitted request body as JSON.",
        },
      },
      { status: 400 }
    );
  }

  const parsed = AnalyzeWithProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "ERR_INVALID_INPUT",
          title: "Invalid client request",
          message:
            parsed.error.issues[0]?.message ??
            "Please provide a non-empty project request under 5,000 characters.",
        },
      },
      { status: 400 }
    );
  }

  const { rawRequest, projectId, title } = parsed.data;

  // 3. Enforce DB-backed rate limit (5/min) & monthly quota (50/mo) on Free plan
  let quotaState;
  try {
    quotaState = await checkUserAnalysisLimit(supabase);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_QUOTA_CHECK_FAILED",
          title: "Could not verify analysis quota",
          message:
            "Unable to verify your usage limit right now. Please try again in a moment.",
        },
      },
      { status: 503 }
    );
  }

  if (!quotaState.allowed) {
    const isMinuteLimit = quotaState.reason === "rate_limit_minute";
    const headers: Record<string, string> = {};
    if (isMinuteLimit && quotaState.retry_after_seconds > 0) {
      headers["Retry-After"] = String(quotaState.retry_after_seconds);
    }

    return NextResponse.json(
      {
        error: {
          code: isMinuteLimit ? "ERR_RATE_LIMIT_MINUTE" : "ERR_QUOTA_EXCEEDED",
          title: isMinuteLimit
            ? "Too many analysis requests"
            : "Monthly analysis quota reached",
          message: isMinuteLimit
            ? `You have reached the limit of ${quotaState.per_minute_limit} requests per minute. Please wait ${quotaState.retry_after_seconds}s and retry—your request is preserved.`
            : `You have used ${quotaState.monthly_used} of ${quotaState.monthly_limit} analyses included in your ${quotaState.plan_id} plan this month.`,
        },
        quota: quotaState,
      },
      { status: 429, headers }
    );
  }

  // 4. Execute Gemini pipeline + deterministic quote verification
  const startedAt = Date.now();
  try {
    const { result, model, verificationStats } =
      await analyzeClientRequestWithGemini(rawRequest);
    const durationMs = Date.now() - startedAt;

    // 5. Persist atomically to PostgreSQL via RPC (never saves failed analyses)
    let savedProjectId: string | null = null;
    try {
      savedProjectId = await saveAnalysisToDatabase(supabase, {
        projectId,
        title,
        rawRequest,
        modelUsed: model,
        result,
        verificationStats,
      });
    } catch {
      await recordAnalysisUsage(supabase, {
        projectId: projectId ?? null,
        modelUsed: model,
        httpStatus: 500,
        errorCode: "ERR_PROJECT_SAVE_FAILED",
        countedForMonthlyQuota: false,
        countedForRateLimit: true,
        inputCharCount: rawRequest.length,
        durationMs,
      });
      return NextResponse.json(
        {
          error: {
            code: "ERR_PROJECT_SAVE_FAILED",
            title: "Analysis completed, but could not save project",
            message:
              "Your request was analysed, but saving it to your workspace failed. Please retry—your pasted request is preserved.",
          },
        },
        { status: 500 }
      );
    }

    await recordAnalysisUsage(supabase, {
      projectId: savedProjectId,
      modelUsed: model,
      httpStatus: 200,
      errorCode: null,
      countedForMonthlyQuota: true,
      countedForRateLimit: true,
      inputCharCount: rawRequest.length,
      durationMs,
    });

    return NextResponse.json(
      {
        data: result,
        projectId: savedProjectId,
        meta: {
          model,
          verificationStats,
          quota: {
            planId: quotaState.plan_id,
            monthlyLimit: quotaState.monthly_limit,
            monthlyUsed: quotaState.monthly_used + 1,
            perMinuteLimit: quotaState.per_minute_limit,
          },
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    if (err instanceof AnalysisServiceError) {
      // Transient 503/504/429 never burn monthly quota!
      await recordAnalysisUsage(supabase, {
        projectId: projectId ?? null,
        modelUsed: null,
        httpStatus: err.status,
        errorCode: err.code,
        countedForMonthlyQuota: false,
        countedForRateLimit: true,
        inputCharCount: rawRequest.length,
        durationMs,
      });

      return NextResponse.json(
        {
          error: {
            code: err.code,
            title: err.title,
            message: err.message,
          },
        },
        { status: err.status }
      );
    }

    await recordAnalysisUsage(supabase, {
      projectId: projectId ?? null,
      modelUsed: null,
      httpStatus: 500,
      errorCode: "ERR_INTERNAL",
      countedForMonthlyQuota: false,
      countedForRateLimit: true,
      inputCharCount: rawRequest.length,
      durationMs,
    });

    return NextResponse.json(
      {
        error: {
          code: "ERR_INTERNAL",
          title: "Could not complete analysis",
          message:
            "An unexpected server error occurred. Your pasted request is preserved—no partial or fake results are shown.",
        },
      },
      { status: 500 }
    );
  }
}
