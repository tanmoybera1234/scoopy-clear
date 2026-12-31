"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProjectSummary } from "@/lib/schemas/project";
import { ImportLocalDraftBanner } from "./ImportLocalDraftBanner";

interface ProjectsDashboardProps {
  initialProjects: ProjectSummary[];
  initialError?: string | null;
}

function formatRelativeDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function ProjectsDashboard({
  initialProjects,
  initialError = null,
}: ProjectsDashboardProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "ready" | "archived">("all");
  const [error, setError] = useState<string | null>(initialError);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.rawRequestPreview.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  async function handleSaveRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error?.message ?? "Could not rename project.");
        return;
      }
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, title: trimmed } : p))
      );
      setEditingId(null);
    } catch {
      setError("Network error while renaming project.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error?.message ?? "Could not delete project.");
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setDeletingId(null);
    } catch {
      setError("Network error while deleting project.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Your Projects
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Saved client request analyses, editable briefs, deliverables, and
            discovery questions.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change font-label text-label-lg shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>New Analysis</span>
        </Link>
      </section>

      <ImportLocalDraftBanner />

      {error && (
        <div
          role="alert"
          className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-4 py-3 font-body text-body-sm"
        >
          {error}
        </div>
      )}

      {/* Search & Status Filter */}
      <section className="flex flex-col sm:flex-row gap-gutter-sm">
        <div className="flex-1 relative">
          <span
            className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title or request text..."
            aria-label="Search projects"
            className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "draft" | "ready" | "archived")
          }
          aria-label="Filter projects by status"
          className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="ready">Ready</option>
          <option value="archived">Archived</option>
        </select>
      </section>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <section className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[32px] text-light-outline dark:text-dark-outline"
            aria-hidden="true"
          >
            folder_open
          </span>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {projects.length === 0 ? "No saved projects yet" : "No matching projects"}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {projects.length === 0
              ? "Paste a client request on New Analysis and run Gemini analysis to save your first project workspace."
              : "Try clearing your search or switching the status filter."}
          </p>
          {projects.length === 0 && (
            <Link
              href="/"
              className="mt-2 inline-flex items-center gap-1.5 px-gutter-md py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
            >
              <span>Start First Analysis</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
          {filtered.map((project) => {
            const isEditing = editingId === project.id;
            const isDeleting = deletingId === project.id;
            const isBusy = busyId === project.id;
            const readinessPct =
              project.deliverablesCount > 0
                ? Math.round(
                    (project.deliverablesChecked / project.deliverablesCount) * 100
                  )
                : 0;

            return (
              <article
                key={project.id}
                className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm uppercase">
                        {project.status}
                      </span>
                      {project.sufficiency === "insufficient" && (
                        <span className="px-2 py-0.5 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container font-label text-label-sm">
                          INSUFFICIENT
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
                      {formatRelativeDate(project.updatedAt)}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        aria-label="Project title"
                        className="flex-1 rounded bg-light-surface dark:bg-dark-surface border border-light-secondary px-2.5 py-1 font-title text-title-md text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-secondary"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveRename(project.id)}
                        className="px-2.5 py-1 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2 py-1 rounded text-light-on-surface-variant font-label text-label-md cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <Link
                      href={`/projects/${project.id}/analysis`}
                      className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:text-light-secondary dark:hover:text-dark-secondary transition-colors"
                    >
                      {project.title}
                    </Link>
                  )}

                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                    {project.rawRequestPreview}
                  </p>

                  {/* Compact Metrics */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="px-2 py-0.5 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-sm tabular-nums">
                      {project.confirmedCount} Confirmed
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container font-label text-label-sm tabular-nums">
                      {project.unclearCount} Unclear
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm tabular-nums">
                      {project.missingCount} Missing
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm tabular-nums">
                      {readinessPct}% Ready
                    </span>
                  </div>
                </div>

                {/* Actions */}
                {isDeleting ? (
                  <div className="flex items-center justify-between gap-2 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                      Delete permanently?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-md cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(project.id)}
                        className="px-2.5 py-1 rounded bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-md cursor-pointer"
                      >
                        {isBusy ? "Deleting..." : "Confirm Delete"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <footer className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(project.id);
                          setEditingTitle(project.title);
                        }}
                        aria-label={`Rename ${project.title}`}
                        className="p-1.5 rounded text-light-outline hover:text-light-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          edit
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(project.id)}
                        aria-label={`Delete ${project.title}`}
                        className="p-1.5 rounded text-light-outline hover:text-light-error hover:bg-light-error-container dark:hover:bg-dark-error-container cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/projects/${project.id}/brief`}
                        className="px-2.5 py-1.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low font-label text-label-md"
                      >
                        Brief
                      </Link>
                      <Link
                        href={`/projects/${project.id}/analysis`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md hover:opacity-90"
                      >
                        <span>Open</span>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </footer>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
