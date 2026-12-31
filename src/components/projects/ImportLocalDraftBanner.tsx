"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useAnalysis } from "@/context/AnalysisContext";

export function ImportLocalDraftBanner() {
  const router = useRouter();
  const { user } = useAuth();
  const { workspace, activeProjectId, hasLocalDraftToImport, clearLocalDraftAfterImport } =
    useAnalysis();
  const [importing, setImporting] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || activeProjectId || !hasLocalDraftToImport || dismissed) {
    return null;
  }

  async function handleImport() {
    setError(null);
    setImporting(true);
    try {
      const rawRequest =
        workspace.lastOriginalRequest || workspace.draftInput || "";
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawRequest,
          analysis: workspace.baselineAnalysis ?? undefined,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data?.id) {
        setError(payload?.error?.message ?? "Could not import local draft.");
        return;
      }
      clearLocalDraftAfterImport();
      router.push(`/projects/${payload.data.id}/analysis`);
      router.refresh();
    } catch {
      setError("Could not reach the server to import your draft.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="rounded-md bg-light-primary-container dark:bg-dark-primary-container border border-light-secondary dark:border-dark-secondary p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
      <div className="flex flex-col gap-1">
        <p className="font-title text-title-md text-light-on-primary-container dark:text-dark-on-primary-container">
          Local draft found on this browser
        </p>
        <p className="font-body text-body-sm text-light-on-primary-container dark:text-dark-on-primary-container opacity-90">
          Save your existing local Scoopy Clear draft to your account workspace
          so it syncs across devices.
        </p>
        {error && (
          <p className="font-body text-body-sm text-light-error dark:text-dark-error">
            {error}
          </p>
        )}
      </div>
      <div className="flex items-center gap-gutter-sm shrink-0">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="px-3 py-1.5 rounded text-light-on-primary-container dark:text-dark-on-primary-container hover:bg-light-surface-container-lowest/60 font-label text-label-md cursor-pointer"
        >
          Dismiss
        </button>
        <button
          type="button"
          disabled={importing}
          onClick={() => void handleImport()}
          className="px-3.5 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:opacity-60 font-label text-label-md cursor-pointer"
        >
          {importing ? "Importing..." : "Save to Workspace"}
        </button>
      </div>
    </div>
  );
}
