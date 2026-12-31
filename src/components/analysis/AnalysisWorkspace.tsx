"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAnalysis } from "@/context/AnalysisContext";
import {
  buildTextSegments,
  resolveSpan,
  type SourceSpan,
} from "@/lib/analysis/highlight-spans";
import { NoResultsStateCard } from "@/components/states/NoResultsStateCard";
import { ErrorStateCard } from "@/components/states/ErrorStateCard";
import { AnalysingStateCard } from "@/components/states/AnalysingStateCard";

type ActiveTab = "confirmed" | "unclear" | "missing";

export function AnalysisWorkspace() {
  const router = useRouter();
  const {
    workspace,
    activeProjectId,
    saveStatus,
    saveError,
    hasAnalysis,
    phase,
    progressLabel,
    progressPercent,
    analysisError,
    submitAnalysis,
    dismissFeedback,
    startNewAnalysis,
    updateConfirmedRequirement,
    updateUnclearRequirement,
    updateMissingDecision,
  } = useAnalysis();
  const briefHref = activeProjectId ? `/projects/${activeProjectId}/brief` : "/brief";

  const [activeTab, setActiveTab] = useState<ActiveTab>("confirmed");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const markRefs = useRef<Record<string, HTMLElement | null>>({});

  const originalText =
    workspace.lastOriginalRequest || workspace.draftInput || "";

  const spans = useMemo<SourceSpan[]>(() => {
    if (!hasAnalysis || !originalText) return [];
    const list: SourceSpan[] = [];
    for (const item of workspace.confirmed) {
      const span = resolveSpan(
        originalText,
        item.id,
        item.sourceQuote,
        "confirmed",
        item.startIndex,
        item.endIndex
      );
      if (span) list.push(span);
    }
    for (const item of workspace.unclear) {
      const span = resolveSpan(
        originalText,
        item.id,
        item.sourceQuote,
        "unclear",
        item.startIndex,
        item.endIndex
      );
      if (span) list.push(span);
    }
    return list;
  }, [hasAnalysis, originalText, workspace.confirmed, workspace.unclear]);

  const segments = useMemo(
    () => buildTextSegments(originalText, spans, highlightedId),
    [originalText, spans, highlightedId]
  );

  useEffect(() => {
    if (!highlightedId) return;
    const node = markRefs.current[highlightedId];
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [highlightedId]);

  function handleHighlight(id: string) {
    if (editingId === id) return;
    setHighlightedId((prev) => (prev === id ? null : id));
  }

  async function handleReanalyse() {
    const source = workspace.lastOriginalRequest || workspace.draftInput;
    if (!source.trim()) {
      router.push("/");
      return;
    }
    await submitAnalysis(source, activeProjectId ?? undefined);
  }

  function handleStartNew() {
    startNewAnalysis();
    router.push("/");
  }

  const confirmedCount = workspace.confirmed.length;
  const unclearCount = workspace.unclear.length;
  const missingCount = workspace.missing.length;
  const deliverablesCount = workspace.deliverables.length;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      {/* Workspace Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Project Brief Analysis
          </h1>
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container"
          >
            <span className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary" />
            <span className="font-label text-label-sm">DRAFT</span>
          </span>
          {activeProjectId && saveStatus !== "idle" && (
            <span
              role="status"
              className={`font-label text-label-md ${
                saveStatus === "error"
                  ? "text-light-error dark:text-dark-error"
                  : saveStatus === "saved"
                    ? "text-light-confirmed dark:text-dark-confirmed"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              {saveStatus === "saving"
                ? "Saving..."
                : saveStatus === "saved"
                  ? "Saved to cloud"
                  : saveError ?? "Save failed"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => void handleReanalyse()}
            disabled={phase === "analysing"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span className="font-label text-label-lg">
              {phase === "analysing" ? "Reanalysing..." : "Reanalyse"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              restart_alt
            </span>
            <span className="font-label text-label-lg">Start New Analysis</span>
          </button>

          <Link
            href={briefHref}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change"
          >
            <span className="font-label text-label-lg">Open Draft Brief</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* Live Reanalyse Feedback */}
      {phase === "analysing" && (
        <AnalysingStateCard
          badgeLabel="ANALYSING"
          stepLabel={progressLabel || "Step 1 of 3: Preparing request"}
          percent={progressPercent}
        />
      )}

      {phase === "error" && analysisError && (
        <ErrorStateCard
          badgeLabel="ANALYSIS ERROR"
          title={analysisError.title}
          message={analysisError.message}
          errorCode={analysisError.code}
          onRetry={() => void handleReanalyse()}
          onDismiss={dismissFeedback}
        />
      )}

      {/* Overview Statistics (4 Cards) */}
      <section
        aria-label="Analysis overview metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Confirmed requirements
            </span>
            <span className="font-headline text-headline-lg text-light-confirmed dark:text-dark-confirmed tabular-nums">
              {confirmedCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Unclear requirements
            </span>
            <span className="font-headline text-headline-lg text-light-unclear dark:text-dark-unclear tabular-nums">
              {unclearCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              help
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Missing decisions
            </span>
            <span className="font-headline text-headline-lg text-light-error dark:text-dark-error tabular-nums">
              {missingCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              error
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Deliverables identified
            </span>
            <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
              {deliverablesCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              inventory_2
            </span>
          </div>
        </article>
      </section>

      {/* Two-Column Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* LEFT PANEL: Original Client Request */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  chat
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  Original Client Request
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
                Verbatim
              </span>
            </header>

            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {hasAnalysis
                ? "Click any Confirmed or Unclear requirement on the right to highlight its source phrase below."
                : "No analysis has been completed yet. Paste a client request on New Analysis—no fabricated results are shown."}
            </p>

            <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-body text-body-lg leading-relaxed text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap">
              {originalText ? (
                segments.map((segment, index) => {
                  if (!segment.span) {
                    return <span key={index}>{segment.text}</span>;
                  }
                  const isActive = highlightedId === segment.span.id;
                  const toneClass =
                    segment.span.tone === "confirmed"
                      ? "bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container"
                      : "bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container";
                  return (
                    <mark
                      key={`${segment.span.id}-${index}`}
                      ref={(el) => {
                        if (!segment.span) return;
                        if (el) {
                          if (!markRefs.current[segment.span.id]) {
                            markRefs.current[segment.span.id] = el;
                          }
                        } else {
                          delete markRefs.current[segment.span.id];
                        }
                      }}
                      className={`px-1 rounded-sm transition-colors duration-highlight-pulse ${toneClass} ${
                        isActive
                          ? "ring-2 ring-light-secondary dark:ring-dark-secondary font-semibold"
                          : ""
                      }`}
                    >
                      {segment.text}
                    </mark>
                  );
                })
              ) : (
                <span className="text-light-outline dark:text-dark-outline font-body text-body-md">
                  Your client&apos;s verbatim message will appear here once submitted.
                </span>
              )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-gutter-md text-label-md font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-light-confirmed-container dark:bg-dark-confirmed-container border border-light-confirmed dark:border-dark-confirmed" />
                  Confirmed quote
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-light-unclear-container dark:bg-dark-unclear-container border border-light-unclear dark:border-dark-unclear" />
                  Unclear phrase
                </span>
              </div>
              {!hasAnalysis && (
                <Link
                  href="/"
                  className="text-light-secondary dark:text-dark-secondary hover:underline"
                >
                  Go to New Analysis
                </Link>
              )}
            </footer>
          </article>
        </aside>

        {/* RIGHT PANEL: Requirements Analysis */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <div
              role="tablist"
              aria-label="Requirements Analysis Categories"
              className="flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
            >
              {(
                [
                  {
                    id: "confirmed" as const,
                    label: `Confirmed (${confirmedCount})`,
                    icon: "check_circle",
                    iconClass: "text-light-confirmed dark:text-dark-confirmed",
                  },
                  {
                    id: "unclear" as const,
                    label: `Unclear (${unclearCount})`,
                    icon: "help",
                    iconClass: "text-light-unclear dark:text-dark-unclear",
                  },
                  {
                    id: "missing" as const,
                    label: `Missing (${missingCount})`,
                    icon: "error",
                    iconClass: "text-light-error dark:text-dark-error",
                  },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`panel-${tab.id}`}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setEditingId(null);
                    }}
                    className={
                      isSelected
                        ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm cursor-pointer"
                        : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                    }
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${tab.iconClass}`}
                      aria-hidden="true"
                    >
                      {tab.icon}
                    </span>
                    <span className="font-label text-label-lg">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* A. Confirmed Requirements Panel */}
            {activeTab === "confirmed" && (
              <div
                role="tabpanel"
                id="panel-confirmed"
                aria-labelledby="tab-confirmed"
                className="flex flex-col gap-gutter-md"
              >
                {workspace.confirmed.length === 0 ? (
                  <NoResultsStateCard
                    showBadge={false}
                    categoryLabel="Confirmed Requirements"
                    description={
                      hasAnalysis
                        ? "No requirements were explicitly confirmed with exact source quotes in this request."
                        : "Confirmed requirements will appear here once a client request is analysed with Gemini API."
                    }
                  />
                ) : (
                  workspace.confirmed.map((item) => {
                    const isEditing = editingId === item.id;
                    const isSelected = highlightedId === item.id;
                    return (
                      <article
                        key={item.id}
                        onClick={() => handleHighlight(item.id)}
                        className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border rounded-md p-gutter-lg transition-colors duration-state-change cursor-pointer flex flex-col gap-gutter-sm ${
                          isSelected
                            ? "border-light-confirmed dark:border-dark-confirmed ring-1 ring-light-confirmed dark:ring-dark-confirmed"
                            : "border-light-outline-variant dark:border-dark-outline-variant hover:border-light-confirmed dark:hover:border-dark-confirmed"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-sm">
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                check_circle
                              </span>
                              CONFIRMED
                            </span>
                            <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">
                              {item.category}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(isEditing ? null : item.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-light-secondary dark:text-dark-secondary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container font-label text-label-md cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {isEditing ? "check" : "edit"}
                            </span>
                            <span>{isEditing ? "Done" : "Edit"}</span>
                          </button>
                        </div>

                        {isEditing ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-col gap-gutter-sm"
                          >
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                updateConfirmedRequirement(item.id, {
                                  title: e.target.value,
                                })
                              }
                              aria-label="Requirement title"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary px-3 py-1.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                            <textarea
                              rows={2}
                              value={item.description}
                              onChange={(e) =>
                                updateConfirmedRequirement(item.id, {
                                  description: e.target.value,
                                })
                              }
                              aria-label="Requirement description"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary p-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                          </div>
                        ) : (
                          <>
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                              {item.title}
                            </h3>
                            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.description}
                            </p>
                          </>
                        )}

                        <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 flex items-start gap-gutter-sm">
                          <span
                            className="material-symbols-outlined text-[16px] text-light-confirmed dark:text-dark-confirmed mt-0.5 shrink-0"
                            aria-hidden="true"
                          >
                            format_quote
                          </span>
                          <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                            &quot;{item.sourceQuote}&quot;
                          </p>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* B. Unclear Requirements Panel */}
            {activeTab === "unclear" && (
              <div
                role="tabpanel"
                id="panel-unclear"
                aria-labelledby="tab-unclear"
                className="flex flex-col gap-gutter-md"
              >
                {workspace.unclear.length === 0 ? (
                  <NoResultsStateCard
                    showBadge={false}
                    categoryLabel="Unclear Requirements"
                    description={
                      hasAnalysis
                        ? "Every requirement in this request was either confirmed or missing—no unclear items were detected."
                        : "Vague or ambiguous phrases needing clarification will appear here once a client request is analysed."
                    }
                  />
                ) : (
                  workspace.unclear.map((item) => {
                    const isEditing = editingId === item.id;
                    const isSelected = highlightedId === item.id;
                    return (
                      <article
                        key={item.id}
                        onClick={() => handleHighlight(item.id)}
                        className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border rounded-md p-gutter-lg transition-colors duration-state-change cursor-pointer flex flex-col gap-gutter-sm ${
                          isSelected
                            ? "border-light-unclear dark:border-dark-unclear ring-1 ring-light-unclear dark:ring-dark-unclear"
                            : "border-light-outline-variant dark:border-dark-outline-variant hover:border-light-unclear dark:hover:border-dark-unclear"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container font-label text-label-sm">
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              help
                            </span>
                            UNCLEAR
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(isEditing ? null : item.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-light-secondary dark:text-dark-secondary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container font-label text-label-md cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {isEditing ? "check" : "edit"}
                            </span>
                            <span>{isEditing ? "Done" : "Edit"}</span>
                          </button>
                        </div>

                        {isEditing ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-col gap-gutter-sm"
                          >
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                updateUnclearRequirement(item.id, {
                                  title: e.target.value,
                                })
                              }
                              aria-label="Unclear requirement title"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary px-3 py-1.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                            <textarea
                              rows={2}
                              value={item.clarificationNeeded}
                              onChange={(e) =>
                                updateUnclearRequirement(item.id, {
                                  clarificationNeeded: e.target.value,
                                })
                              }
                              aria-label="Clarification needed"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary p-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                          </div>
                        ) : (
                          <>
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                              {item.title}
                            </h3>
                            <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 flex items-start gap-gutter-sm">
                              <span
                                className="material-symbols-outlined text-[16px] text-light-unclear dark:text-dark-unclear mt-0.5 shrink-0"
                                aria-hidden="true"
                              >
                                format_quote
                              </span>
                              <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                                &quot;{item.sourceQuote}&quot;
                              </p>
                            </div>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              <strong className="text-light-on-surface dark:text-dark-on-surface">
                                Why it is unclear:
                              </strong>{" "}
                              {item.whyUnclear}
                            </p>
                            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                              <strong className="text-light-unclear dark:text-dark-unclear">
                                Clarification needed:
                              </strong>{" "}
                              {item.clarificationNeeded}
                            </p>
                          </>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* C. Missing Information Panel (NO invented quotations) */}
            {activeTab === "missing" && (
              <div
                role="tabpanel"
                id="panel-missing"
                aria-labelledby="tab-missing"
                className="flex flex-col gap-gutter-md"
              >
                {workspace.missing.length === 0 ? (
                  <NoResultsStateCard
                    showBadge={false}
                    categoryLabel="Missing Decisions"
                    description={
                      hasAnalysis
                        ? "No critical missing project decisions were detected in this request."
                        : "Missing project decisions (budget, deadline, ownership) will appear here once a client request is analysed."
                    }
                  />
                ) : (
                  workspace.missing.map((item) => {
                    const isEditing = editingId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                error
                              </span>
                              MISSING
                            </span>
                            <span className="font-label text-label-md text-light-outline dark:text-dark-outline">
                              Status: {item.statusLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingId(isEditing ? null : item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-light-secondary dark:text-dark-secondary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container font-label text-label-md cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {isEditing ? "check" : "edit"}
                            </span>
                            <span>{isEditing ? "Done" : "Edit"}</span>
                          </button>
                        </div>

                        {isEditing ? (
                          <div className="flex flex-col gap-gutter-sm">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                updateMissingDecision(item.id, {
                                  title: e.target.value,
                                })
                              }
                              aria-label="Missing decision title"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary px-3 py-1.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                            <textarea
                              rows={2}
                              value={item.whyItMatters}
                              onChange={(e) =>
                                updateMissingDecision(item.id, {
                                  whyItMatters: e.target.value,
                                })
                              }
                              aria-label="Why this decision matters"
                              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-secondary dark:border-dark-secondary p-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                            />
                          </div>
                        ) : (
                          <>
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                              {item.title}
                            </h3>
                            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              <strong className="text-light-on-surface dark:text-dark-on-surface">
                                Why it matters:
                              </strong>{" "}
                              {item.whyItMatters}
                            </p>
                          </>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
