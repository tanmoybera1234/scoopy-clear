interface NoResultsStateCardProps {
  badgeLabel?: string;
  categoryLabel?: string;
  description?: string;
  showBadge?: boolean;
}

export function NoResultsStateCard({
  badgeLabel = "6. NO RESULTS STATE",
  categoryLabel = "Unclear Requirements",
  description = "Every requirement in this request was either confirmed or missing—no unclear items were detected.",
  showBadge = true,
}: NoResultsStateCardProps) {
  return (
    <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm">
        {showBadge && (
          <span className="self-start px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
            {badgeLabel}
          </span>
        )}
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          No items in this category
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {description}
        </p>
      </div>
      <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md text-center font-body text-body-sm text-light-outline dark:text-dark-outline">
        0 items found in {categoryLabel}
      </div>
    </article>
  );
}
