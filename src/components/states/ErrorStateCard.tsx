interface ErrorStateCardProps {
  badgeLabel?: string;
  title?: string;
  message?: string;
  errorCode?: string;
  onRetry?: () => void;
  retrying?: boolean;
  onDismiss?: () => void;
}

export function ErrorStateCard({
  badgeLabel = "4. API FAILURE STATE",
  title = "Could not complete analysis",
  message = "The analysis service timed out or returned an error. Your pasted request is preserved—no partial or fake results are shown.",
  errorCode = "ERR_ANALYSIS_TIMEOUT",
  onRetry,
  retrying = false,
  onDismiss,
}: ErrorStateCardProps) {
  return (
    <article
      role="alert"
      className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-error dark:border-dark-error rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
    >
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="self-start px-2.5 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
            {badgeLabel}
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss error"
              className="text-light-outline hover:text-light-on-surface dark:text-dark-outline dark:hover:text-dark-on-surface p-1 rounded cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          {title}
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {message}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
        <span className="font-mono text-mono-sm text-light-error dark:text-dark-error">
          {errorCode}
        </span>
        <button
          type="button"
          onClick={onRetry}
          disabled={!onRetry || retrying}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change font-label text-label-lg cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            refresh
          </span>
          <span>{retrying ? "Retrying..." : "Retry Analysis"}</span>
        </button>
      </div>
    </article>
  );
}
