"use client";

import { useRef, useState } from "react";
import { useAnalysis } from "@/context/AnalysisContext";
import type { DeliverableItem, DeliverableStatus } from "@/lib/schemas/analysis";
import {
  formatChecklistAsMarkdown,
  formatChecklistAsPlainText,
} from "@/lib/analysis/export";
import { copyTextToClipboard } from "@/lib/clipboard";

function statusBadgeMeta(status: DeliverableStatus) {
  switch (status) {
    case "confirmed":
      return {
        label: "Confirmed",
        className:
          "bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container",
      };
    case "needs_clarification":
      return {
        label: "Needs Clarification",
        className:
          "bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container",
      };
    case "unspecified":
      return {
        label: "Unspecified",
        className:
          "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container",
      };
  }
}

export function DeliverablesBoard() {
  const {
    workspace,
    addDeliverable,
    toggleDeliverable,
    updateDeliverable,
    removeDeliverable,
  } = useAnalysis();

  const [newName, setNewName] = useState("");
  const [newStatus, setNewStatus] =
    useState<DeliverableStatus>("needs_clarification");
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const items = workspace.deliverables;
  const confirmedItems = items.filter((item) => item.status === "confirmed");
  const pendingItems = items.filter((item) => item.status !== "confirmed");

  const total = items.length;
  const checked = items.filter((item) => item.checked).length;
  const pct = total > 0 ? Math.round((checked / total) * 100) : 0;

  function showToast(msg: string) {
    setToast(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast(null), 2400);
  }

  async function handleCopyMarkdown() {
    const ok = await copyTextToClipboard(formatChecklistAsMarkdown(items));
    showToast(
      ok
        ? "Checklist copied as Markdown."
        : "Could not access clipboard. Please copy manually."
    );
  }

  async function handleCopyPlainText() {
    const ok = await copyTextToClipboard(formatChecklistAsPlainText(items));
    showToast(
      ok
        ? "Checklist copied as plain text."
        : "Could not access clipboard. Please copy manually."
    );
  }

  function handleAddSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    addDeliverable({
      name: trimmed,
      status: newStatus,
      description:
        newStatus === "confirmed"
          ? "Added manually as a confirmed deliverable."
          : newStatus === "unspecified"
            ? "Not specified yet; ownership to be confirmed before build."
            : "Added manually; confirm scope with client before marking confirmed.",
    });
    setNewName("");
  }

  function renderItem(item: DeliverableItem) {
    const badge = statusBadgeMeta(item.status);
    return (
      <article
        key={item.id}
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md"
      >
        <input
          type="checkbox"
          checked={item.checked}
          onChange={() => toggleDeliverable(item.id)}
          aria-label={`Toggle ${item.name}`}
          className="w-4 h-4 rounded border-light-outline-variant text-light-secondary focus:ring-light-secondary cursor-pointer shrink-0"
        />
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <input
              type="text"
              value={item.name}
              onChange={(e) =>
                updateDeliverable(item.id, { name: e.target.value })
              }
              aria-label="Deliverable name"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface bg-transparent border-0 p-0 focus:ring-0 w-full sm:w-auto flex-1 min-w-[180px]"
            />
            <span
              className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${badge.className}`}
            >
              {badge.label}
            </span>
          </div>
          {item.description && (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {item.description}
            </p>
          )}
          {item.evidence && (
            <p className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
              Evidence: &quot;{item.evidence}&quot;
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => removeDeliverable(item.id)}
          aria-label={`Remove ${item.name}`}
          className="text-light-outline hover:text-light-error dark:text-dark-outline dark:hover:text-dark-error p-1 rounded cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            delete
          </span>
        </button>
      </article>
    );
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Deliverables Checklist
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Track agreed deliverables separately from items that still need client
            sign-off.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              content_copy
            </span>
            <span className="font-label text-label-lg">Copy Checklist</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyPlainText()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Plain Text</span>
          </button>
        </div>
      </section>

      {/* Completion Progress Card */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Deliverable Readiness
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {checked} of {total} checked ({pct}%)
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden">
          <div
            className="h-full bg-light-secondary dark:bg-dark-secondary rounded-full transition-all duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="px-3 py-2 rounded bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-md"
        >
          {toast}
        </div>
      )}

      {/* Group 1: Explicitly Mentioned Deliverables */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Explicitly mentioned deliverables
          </h2>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-sm">
            CONFIRMED
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {confirmedItems.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-md text-center font-body text-body-sm text-light-outline dark:text-dark-outline">
              No confirmed deliverables yet. Add one below or run an analysis
              once Gemini API is connected.
            </div>
          ) : (
            confirmedItems.map(renderItem)
          )}
        </div>
      </section>

      {/* Group 2: Deliverables Requiring Clarification */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Deliverables requiring clarification
          </h2>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container font-label text-label-sm">
            TO BE CONFIRMED
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {pendingItems.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-md text-center font-body text-body-sm text-light-outline dark:text-dark-outline">
              No deliverables awaiting clarification.
            </div>
          ) : (
            pendingItems.map(renderItem)
          )}
        </div>

        {/* Add Deliverable Form */}
        <form
          onSubmit={handleAddSubmit}
          className="flex flex-col sm:flex-row gap-gutter-sm pt-gutter-sm"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add a deliverable requiring clarification..."
            aria-label="New deliverable name"
            className="flex-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          />
          <select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as DeliverableStatus)}
            aria-label="Deliverable status"
            className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          >
            <option value="needs_clarification">Needs Clarification</option>
            <option value="confirmed">Confirmed</option>
            <option value="unspecified">Unspecified</option>
          </select>
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low disabled:opacity-50 font-label text-label-lg cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Add Deliverable</span>
          </button>
        </form>
      </section>
    </main>
  );
}
