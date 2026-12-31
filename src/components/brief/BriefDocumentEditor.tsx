"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useAnalysis } from "@/context/AnalysisContext";
import {
  formatBriefAsMarkdown,
  formatBriefAsPlainText,
} from "@/lib/analysis/export";
import { copyTextToClipboard } from "@/lib/clipboard";

export function BriefDocumentEditor() {
  const { workspace, activeProjectId, saveStatus, saveError, updateBriefSection, resetBriefChanges } =
    useAnalysis();
  const analysisHref = activeProjectId ? `/projects/${activeProjectId}/analysis` : "/analysis";
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast(null), 2400);
  }

  async function handleCopyMarkdown() {
    const ok = await copyTextToClipboard(
      formatBriefAsMarkdown(workspace.briefSections)
    );
    showToast(
      ok
        ? "Full project brief copied as Markdown."
        : "Could not access clipboard. Please copy manually."
    );
  }

  async function handleCopyPlainText() {
    const ok = await copyTextToClipboard(
      formatBriefAsPlainText(workspace.briefSections)
    );
    showToast(
      ok
        ? "Plain text brief copied to clipboard."
        : "Could not access clipboard. Please copy manually."
    );
  }

  function handleReset() {
    resetBriefChanges();
    showToast(
      workspace.baselineAnalysis
        ? "Draft brief reset to extracted baseline."
        : "Draft brief reset to blank template."
    );
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
      {/* Header & Action Bar */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Your Draft Project Brief
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
            <span className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary" />
            DRAFT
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
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Review and edit the extracted information before sharing it with your
          client. Unresolved items are marked &quot;To be confirmed&quot;. Edits
          are saved automatically in your browser.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-lg">Copy Full Brief</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyPlainText()}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Copy as Plain Text</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Reset Changes</span>
            </button>
          </div>

          <Link
            href={analysisHref}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-secondary dark:text-dark-secondary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Analysis</span>
          </Link>
        </div>

        {toast && (
          <div
            role="status"
            className="px-3 py-2 rounded bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-md"
          >
            {toast}
          </div>
        )}
      </section>

      {/* Document Container */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
        {workspace.briefSections.map((section, idx) => {
          const isLast = idx === workspace.briefSections.length - 1;
          const badgeClasses =
            section.badge === "unclear"
              ? "bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container"
              : "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container";

          return (
            <section
              key={section.id}
              className={`flex flex-col gap-gutter-sm ${
                isLast
                  ? ""
                  : "pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <input
                  type="text"
                  value={section.title}
                  onChange={(e) =>
                    updateBriefSection(section.id, { title: e.target.value })
                  }
                  aria-label="Section title"
                  className="min-w-0 flex-1 font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface bg-transparent border-0 border-b border-transparent focus:border-light-secondary focus:ring-0 px-0 py-0.5"
                />
                {section.badge !== "none" && section.badgeLabel && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full font-label text-label-sm ${badgeClasses}`}
                  >
                    {section.badgeLabel}
                  </span>
                )}
              </div>

              <textarea
                rows={section.rows}
                value={section.content}
                placeholder={section.placeholder}
                onChange={(e) =>
                  updateBriefSection(section.id, { content: e.target.value })
                }
                aria-label={`${section.title} content`}
                className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-3 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary resize-y"
              />
            </section>
          );
        })}
      </article>
    </main>
  );
}
