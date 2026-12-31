import Link from "next/link";

interface SuccessStateCardProps {
  badgeLabel?: string;
  confirmedCount?: number;
  unclearCount?: number;
  missingCount?: number;
  isPreview?: boolean;
}

export function SuccessStateCard({
  badgeLabel = "3. SUCCESSFUL ANALYSIS STATE",
  confirmedCount = 0,
  unclearCount = 0,
  missingCount = 0,
  isPreview = false,
}: SuccessStateCardProps) {
  const total = confirmedCount + unclearCount + missingCount;

  return (
    <article
      role="status"
      className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
    >
      <div className="flex flex-col gap-gutter-sm">
        <span className="self-start px-2.5 py-0.5 rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container font-label text-label-sm">
          {badgeLabel}
        </span>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          {isPreview
            ? "Analysis complete — ready for review"
            : `Analysis complete — ${total} items extracted`}
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {isPreview
            ? "When a live Gemini analysis finishes, confirmed requirements, unclear phrases, and missing decisions appear here alongside your Draft Project Brief."
            : `${confirmedCount} Confirmed, ${unclearCount} Unclear, and ${missingCount} Missing decisions are ready for review alongside your Draft Project Brief.`}
        </p>
      </div>
      <div className="flex items-center justify-end">
        <Link
          href="/analysis"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary transition-colors duration-state-change font-label text-label-lg"
        >
          <span>Open Analysis Workspace</span>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>
    </article>
  );
}
