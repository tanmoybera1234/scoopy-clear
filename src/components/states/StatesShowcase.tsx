"use client";

import { useRouter } from "next/navigation";
import { useAnalysis } from "@/context/AnalysisContext";
import { EmptyInputStateCard } from "./EmptyInputStateCard";
import { AnalysingStateCard } from "./AnalysingStateCard";
import { SuccessStateCard } from "./SuccessStateCard";
import { ErrorStateCard } from "./ErrorStateCard";
import { InsufficientInfoStateCard } from "./InsufficientInfoStateCard";
import { NoResultsStateCard } from "./NoResultsStateCard";

export function StatesShowcase() {
  const router = useRouter();
  const { workspace, hasAnalysis, submitAnalysis } = useAnalysis();

  function handleRetryClick() {
    if (workspace.draftInput.trim()) {
      void submitAnalysis(workspace.draftInput);
      router.push("/");
      return;
    }
    router.push("/");
  }

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Analysis Interaction States
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Transparent system feedback across every stage of request
          analysis—never showing fabricated results when an error occurs.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
        <EmptyInputStateCard />
        <AnalysingStateCard />
        <SuccessStateCard
          isPreview={!hasAnalysis}
          confirmedCount={workspace.confirmed.length}
          unclearCount={workspace.unclear.length}
          missingCount={workspace.missing.length}
        />
        <ErrorStateCard onRetry={handleRetryClick} />
        <InsufficientInfoStateCard />
        <NoResultsStateCard />
      </section>
    </main>
  );
}
