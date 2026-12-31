"use client";

import { useRef, useState } from "react";
import { useAnalysis } from "@/context/AnalysisContext";
import type { QuestionPriority } from "@/lib/schemas/analysis";
import {
  formatQuestionsAsMarkdown,
  formatQuestionsAsPlainText,
} from "@/lib/analysis/export";
import { copyTextToClipboard } from "@/lib/clipboard";

const PRIORITY_GROUPS: Array<{
  priority: QuestionPriority;
  badge: string;
  icon: string;
  description: string;
  badgeClass: string;
}> = [
  {
    priority: "high",
    badge: "HIGH PRIORITY",
    icon: "priority_high",
    description: "Scope, budget, deadlines, or essential functionality",
    badgeClass:
      "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container",
  },
  {
    priority: "medium",
    badge: "MEDIUM PRIORITY",
    icon: "tune",
    description: "Content, responsibilities, design, and technical choices",
    badgeClass:
      "bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container",
  },
  {
    priority: "low",
    badge: "LOW PRIORITY",
    icon: "info",
    description: "Additional preferences and optional details",
    badgeClass:
      "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container",
  },
];

export function QuestionsBoard() {
  const {
    workspace,
    addClientQuestion,
    updateClientQuestion,
    removeClientQuestion,
  } = useAnalysis();

  const [newQuestion, setNewQuestion] = useState("");
  const [newWhy, setNewWhy] = useState("");
  const [newPriority, setNewPriority] = useState<QuestionPriority>("high");
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const questions = workspace.clientQuestions;

  function showToast(msg: string) {
    setToast(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast(null), 2400);
  }

  async function handleCopySingle(text: string) {
    const ok = await copyTextToClipboard(text);
    showToast(
      ok
        ? "Question copied to clipboard."
        : "Could not access clipboard. Please copy manually."
    );
  }

  async function handleCopyAllMarkdown() {
    const ok = await copyTextToClipboard(formatQuestionsAsMarkdown(questions));
    showToast(
      ok
        ? "All client questions copied as Markdown."
        : "Could not access clipboard. Please copy manually."
    );
  }

  async function handleCopyAllPlainText() {
    const ok = await copyTextToClipboard(formatQuestionsAsPlainText(questions));
    showToast(
      ok
        ? "All client questions copied as plain text."
        : "Could not access clipboard. Please copy manually."
    );
  }

  function handleAddSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    addClientQuestion({
      priority: newPriority,
      question: trimmed,
      whyItMatters:
        newWhy.trim() || "Clarifying this reduces scope risk before kickoff.",
    });
    setNewQuestion("");
    setNewWhy("");
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Questions to Ask Your Client
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Resolve these questions before committing to the project.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyAllMarkdown()}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              content_copy
            </span>
            <span className="font-label text-label-lg">Copy All Questions</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyAllPlainText()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change cursor-pointer"
          >
            <span className="font-label text-label-lg">Plain Text</span>
          </button>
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

      {/* Priority Sections */}
      {PRIORITY_GROUPS.map((group) => {
        const items = questions.filter((q) => q.priority === group.priority);
        return (
          <section key={group.priority} className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm ${group.badgeClass}`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {group.icon}
                </span>
                {group.badge}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {group.description}
              </span>
            </div>

            {items.length === 0 ? (
              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-md text-center font-body text-body-sm text-light-outline dark:text-dark-outline">
                No {group.priority}-priority questions yet.
              </div>
            ) : (
              items.map((item) => (
                <article
                  key={item.id}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm"
                >
                  <textarea
                    rows={2}
                    value={item.question}
                    onChange={(e) =>
                      updateClientQuestion(item.id, { question: e.target.value })
                    }
                    aria-label="Edit question"
                    className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-3 font-title text-title-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary resize-y"
                  />
                  {item.whyItMatters && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <strong className="text-light-on-surface dark:text-dark-on-surface">
                        Why this matters:
                      </strong>{" "}
                      {item.whyItMatters}
                    </p>
                  )}
                  <footer className="pt-gutter-xs flex items-center justify-between gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => removeClientQuestion(item.id)}
                      aria-label="Delete question"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-light-outline hover:text-light-error dark:text-dark-outline dark:hover:text-dark-error font-label text-label-md cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      <span>Remove</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopySingle(item.question)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-light-secondary dark:text-dark-secondary hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container font-label text-label-md cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        content_copy
                      </span>
                      <span>Copy Question</span>
                    </button>
                  </footer>
                </article>
              ))
            )}
          </section>
        );
      })}

      {/* Add Custom Question Form */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Add a Client Question
        </h2>
        <form onSubmit={handleAddSubmit} className="flex flex-col gap-gutter-sm">
          <textarea
            rows={2}
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Write a clarification question to ask your client..."
            aria-label="New client question"
            className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-3 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary resize-y"
          />
          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <input
              type="text"
              value={newWhy}
              onChange={(e) => setNewWhy(e.target.value)}
              placeholder="Why this matters (optional)..."
              aria-label="Why this question matters"
              className="flex-1 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
            <select
              value={newPriority}
              onChange={(e) =>
                setNewPriority(e.target.value as QuestionPriority)
              }
              aria-label="Question priority"
              className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <button
              type="submit"
              disabled={!newQuestion.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 disabled:opacity-50 font-label text-label-lg cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span>Add Question</span>
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
