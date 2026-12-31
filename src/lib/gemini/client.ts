import "server-only";

import { GoogleGenAI } from "@google/genai";
import {
  GEMINI_RESPONSE_SCHEMA,
  GeminiRawOutputSchema,
} from "@/lib/gemini/schema";
import {
  buildUserPrompt,
  SCOOPY_CLEAR_SYSTEM_INSTRUCTION,
} from "@/lib/gemini/prompt";
import { verifyAndNormalizeAnalysis } from "@/lib/analysis/verify-quotes";
import type { AnalysisResult } from "@/lib/schemas/analysis";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 45_000;

export class AnalysisServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;

  constructor(status: number, code: string, title: string, message: string) {
    super(message);
    this.name = "AnalysisServiceError";
    this.status = status;
    this.code = code;
    this.title = title;
  }
}

function getConfiguredApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    throw new AnalysisServiceError(
      503,
      "ERR_MISSING_API_KEY",
      "Gemini API key is not configured",
      "Add your GEMINI_API_KEY to .env.local on the server and restart the app. Your pasted request is preserved—no partial or fake results are shown."
    );
  }
  return apiKey;
}

function getConfiguredModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_MODEL;
}

function mapGeminiError(error: unknown): AnalysisServiceError {
  if (error instanceof AnalysisServiceError) {
    return error;
  }

  if (error instanceof Error) {
    const msg = error.message || "";
    const lower = msg.toLowerCase();

    if (error.name === "AbortError" || lower.includes("abort") || lower.includes("timeout")) {
      return new AnalysisServiceError(
        504,
        "ERR_ANALYSIS_TIMEOUT",
        "Could not complete analysis",
        "The Gemini API request timed out. Your pasted request is preserved—no partial or fake results are shown."
      );
    }

    if (
      lower.includes("429") ||
      lower.includes("rate limit") ||
      lower.includes("quota") ||
      lower.includes("resource_exhausted")
    ) {
      return new AnalysisServiceError(
        429,
        "ERR_RATE_LIMITED",
        "Analysis rate limit reached",
        "Gemini API quota or rate limit was exceeded. Please wait a moment and retry—your pasted request is preserved."
      );
    }

    if (
      lower.includes("401") ||
      lower.includes("403") ||
      lower.includes("api_key_invalid") ||
      lower.includes("api key not valid") ||
      lower.includes("permission_denied") ||
      lower.includes("unauthenticated")
    ) {
      return new AnalysisServiceError(
        401,
        "ERR_INVALID_API_KEY",
        "Gemini API authentication failed",
        "The server could not authenticate with the Gemini API. Verify GEMINI_API_KEY in .env.local—your pasted request is preserved."
      );
    }

    if (
      lower.includes("503") ||
      lower.includes("unavailable") ||
      lower.includes("high demand") ||
      lower.includes("overloaded")
    ) {
      return new AnalysisServiceError(
        503,
        "ERR_MODEL_OVERLOADED",
        "Gemini service temporarily busy",
        "The Gemini API is temporarily experiencing high demand. Your pasted request is preserved—please retry in a moment. No partial or fake results are shown."
      );
    }

    if (lower.includes("404") || lower.includes("not found")) {
      return new AnalysisServiceError(
        502,
        "ERR_MODEL_NOT_FOUND",
        "Configured Gemini model unavailable",
        "The configured GEMINI_MODEL could not be found or accessed. Check GEMINI_MODEL in .env.local—your pasted request is preserved."
      );
    }
  }

  return new AnalysisServiceError(
    502,
    "ERR_UPSTREAM_FAILURE",
    "Could not complete analysis",
    "The Gemini API returned an unexpected error. Your pasted request is preserved—no partial or fake results are shown."
  );
}

function isTransientUpstreamError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "AbortError") return false;
  const lower = (error.message || "").toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("500") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("internal error")
  );
}

/**
 * Calls Google Gemini strictly server-side, validates JSON output with Zod,
 * and deterministically verifies every quotation against the original message.
 */
export async function analyzeClientRequestWithGemini(
  rawRequest: string
): Promise<{
  result: AnalysisResult;
  model: string;
  verificationStats: {
    confirmedVerified: number;
    unclearVerified: number;
    downgradedToMissing: number;
    strippedDeliverableEvidence: number;
  };
}> {
  const apiKey = getConfiguredApiKey();
  const model = getConfiguredModel();

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const callGemini = () =>
    ai.models.generateContent({
      model,
      contents: buildUserPrompt(rawRequest),
      config: {
        systemInstruction: SCOOPY_CLEAR_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: GEMINI_RESPONSE_SCHEMA,
        temperature: 0.1,
        abortSignal: controller.signal,
      },
    });

  let rawText: string | undefined;
  const retryDelaysMs = [1000, 2500];
  try {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
      try {
        const response = await callGemini();
        rawText = response.text;
        lastError = undefined;
        break;
      } catch (err) {
        lastError = err;
        const canRetry =
          attempt < retryDelaysMs.length &&
          isTransientUpstreamError(err) &&
          !controller.signal.aborted;
        if (!canRetry) break;
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelaysMs[attempt])
        );
      }
    }
    if (lastError !== undefined) {
      throw lastError;
    }
  } catch (err) {
    const mapped = mapGeminiError(err);
    const errStatus =
      err && typeof err === "object" && "status" in err
        ? String((err as { status?: unknown }).status)
        : "unknown";
    console.error(
      `[scoopy-clear] Gemini call failed (code=${mapped.code}, status=${errStatus})`
    );
    throw mapped;
  } finally {
    clearTimeout(timer);
  }

  if (!rawText || rawText.trim().length === 0) {
    throw new AnalysisServiceError(
      502,
      "ERR_EMPTY_MODEL_RESPONSE",
      "Could not complete analysis",
      "Gemini returned an empty response. Your pasted request is preserved—no partial or fake results are shown."
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new AnalysisServiceError(
      502,
      "ERR_INVALID_JSON_RESPONSE",
      "Could not parse analysis output",
      "Gemini returned malformed JSON. Your pasted request is preserved—no partial or fake results are shown."
    );
  }

  const validated = GeminiRawOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AnalysisServiceError(
      502,
      "ERR_SCHEMA_VALIDATION",
      "Invalid analysis structure",
      "The response from Gemini did not match the required project brief schema. Your pasted request is preserved—no partial or fake results are shown."
    );
  }

  const { result, verificationStats } = verifyAndNormalizeAnalysis(
    rawRequest,
    validated.data
  );

  return { result, model, verificationStats };
}
