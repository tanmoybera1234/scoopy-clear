interface AnalysingStateCardProps {
  badgeLabel?: string;
  stepLabel?: string;
  percent?: number;
}

export function AnalysingStateCard({
  badgeLabel = "2. ANALYSING / LOADING STATE",
  stepLabel = "Step 2 of 3: Classifying unclear phrases",
  percent = 68,
}: AnalysingStateCardProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <article
      role="status"
      aria-live="polite"
      className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
    >
      <div className="flex flex-col gap-gutter-sm">
        <span className="self-start px-2.5 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
          {badgeLabel}
        </span>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Extracting requirements &amp; source quotes
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Matching confirmed statements against exact client wording and
          identifying missing project decisions.
        </p>
      </div>
      <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-2">
        <div className="flex items-center justify-between gap-gutter-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
          <span>{stepLabel}</span>
          <span className="font-mono text-mono-sm tabular-nums">{clamped}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden">
          <div
            className="h-full bg-light-secondary dark:bg-dark-secondary rounded-full transition-all duration-300 ease-out"
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>
    </article>
  );
}
