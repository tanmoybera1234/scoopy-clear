"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useAnalysis } from "@/context/AnalysisContext";
import { SAMPLE_CLIENT_REQUEST } from "@/lib/constants/sample-request";
import { MAX_REQUEST_LENGTH } from "@/lib/schemas/analysis";
import { AnalysingStateCard } from "@/components/states/AnalysingStateCard";
import { SuccessStateCard } from "@/components/states/SuccessStateCard";
import { ErrorStateCard } from "@/components/states/ErrorStateCard";
import { InsufficientInfoStateCard } from "@/components/states/InsufficientInfoStateCard";
import { ImportLocalDraftBanner } from "@/components/projects/ImportLocalDraftBanner";

export function HomeWorkspace() {
  const router = useRouter();
  const { user, supabaseConfigured } = useAuth();
  const {
    workspace,
    phase,
    progressPercent,
    progressLabel,
    analysisError,
    setDraftInput,
    submitAnalysis,
    dismissFeedback,
  } = useAnalysis();

  const text = workspace.draftInput;
  const charCount = text.length;
  const isEmpty = text.trim().length === 0;
  const isAnalysing = phase === "analysing";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isEmpty || isAnalysing) return;

    // Guest visitors keep their draft locally and sign in before invoking Gemini
    if (!user) {
      router.push("/login?next=/");
      return;
    }

    const outcome = await submitAnalysis(text);
    if (outcome.ok && outcome.sufficiency === "sufficient") {
      router.push(
        outcome.projectId
          ? `/projects/${outcome.projectId}/analysis`
          : "/analysis"
      );
    }
  }

  function handleLoadSample() {
    setDraftInput(SAMPLE_CLIENT_REQUEST);
    if (phase === "error" || phase === "insufficient") {
      dismissFeedback();
    }
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl sm:py-section flex flex-col gap-gutter-xl">
      {/* Hero Section */}
      <section className="text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance max-w-2xl">
          Turn vague requests into clear project briefs.
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-2xl">
          Understand what&apos;s agreed, identify what&apos;s missing, and ask the
          right questions before you start building.
        </p>
      </section>

      <ImportLocalDraftBanner />

      {/* Prominent Input Card */}
      <section aria-labelledby="request-input-label">
        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <label
              id="request-input-label"
              htmlFor="client-request-input"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Paste your client&apos;s project request
            </label>
            <span
              id="char-counter"
              className="font-mono text-mono-sm text-light-outline dark:text-dark-outline tabular-nums"
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()}{" "}
              characters
            </span>
          </div>

          <textarea
            id="client-request-input"
            rows={7}
            maxLength={MAX_REQUEST_LENGTH}
            value={text}
            onChange={(e) => setDraftInput(e.target.value)}
            placeholder="Example: Build a modern e-commerce website quickly with payment integration and an admin panel..."
            className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-secondary dark:focus:border-dark-secondary focus:ring-1 focus:ring-light-secondary dark:focus:ring-dark-secondary resize-y"
          />

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="submit"
                disabled={isEmpty || isAnalysing}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:bg-light-surface-container dark:disabled:bg-dark-surface-container disabled:text-light-outline dark:disabled:text-dark-outline disabled:cursor-not-allowed transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-lg">
                  {isAnalysing
                    ? "Analysing..."
                    : user
                      ? "Analyse Request"
                      : "Sign in to Analyse"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isAnalysing}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-hidden="true"
                >
                  description
                </span>
                <span className="font-label text-label-lg">Load Sample Request</span>
              </button>
            </div>

            <Link
              href="/states"
              className="font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline"
            >
              View analysis states
            </Link>
          </div>

          {/* Inline Privacy & Auth Notice */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                lock
              </span>
              <p className="font-body text-body-sm">
                Your request is processed securely. Avoid including personal or
                confidential information.
              </p>
            </div>
            {!user && (
              <span className="font-label text-label-md text-light-outline dark:text-dark-outline">
                {supabaseConfigured
                  ? "Drafts are saved locally until you sign in."
                  : "Drafts are saved locally while Supabase setup is pending."}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Live Analysis Status Feedback */}
      {phase === "analysing" && (
        <AnalysingStateCard
          badgeLabel="ANALYSING"
          stepLabel={progressLabel || "Step 1 of 3: Preparing request"}
          percent={progressPercent}
        />
      )}

      {phase === "success" && (
        <SuccessStateCard
          badgeLabel="ANALYSIS COMPLETE"
          confirmedCount={workspace.confirmed.length}
          unclearCount={workspace.unclear.length}
          missingCount={workspace.missing.length}
        />
      )}

      {phase === "error" && analysisError && (
        <ErrorStateCard
          badgeLabel="ANALYSIS ERROR"
          title={analysisError.title}
          message={analysisError.message}
          errorCode={analysisError.code}
          onRetry={async () => {
            if (!user) {
              router.push("/login?next=/");
              return;
            }
            const outcome = await submitAnalysis(text);
            if (outcome.ok && outcome.sufficiency === "sufficient") {
              router.push(
                outcome.projectId
                  ? `/projects/${outcome.projectId}/analysis`
                  : "/analysis"
              );
            }
          }}
          onDismiss={dismissFeedback}
        />
      )}

      {phase === "insufficient" && (
        <InsufficientInfoStateCard
          badgeLabel="INSUFFICIENT INFORMATION"
          description={
            workspace.baselineAnalysis?.insufficiencyReason ||
            "There are no confirmed features or deliverables yet—we recommend asking starter discovery questions first."
          }
        />
      )}

      {/* Compact Three-Category Explanation */}
      <section
        aria-label="How Scoopy Clear classifies requirements"
        className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                check_circle
              </span>
              <span className="font-label text-label-sm">CONFIRMED</span>
            </span>
          </div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Explicitly stated
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Requirements directly backed by an exact quotation from the client&apos;s
            original message.
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                help
              </span>
              <span className="font-label text-label-sm">UNCLEAR</span>
            </span>
          </div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Needs clarification
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Mentioned vaguely—such as &quot;quickly&quot; or &quot;modern&quot;—without
            measurable scope or criteria.
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                error
              </span>
              <span className="font-label text-label-sm">MISSING</span>
            </span>
          </div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Not provided yet
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Critical project decisions like budget, deadline, or ownership that were
            left out entirely.
          </p>
        </article>
      </section>
    </main>
  );
}
