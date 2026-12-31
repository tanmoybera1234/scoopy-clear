import Link from "next/link";

interface InsufficientInfoStateCardProps {
  badgeLabel?: string;
  description?: string;
}

export function InsufficientInfoStateCard({
  badgeLabel = "5. INSUFFICIENT INFORMATION STATE",
  description = 'Example input: "Need a website." There are no confirmed features or deliverables yet—we recommend asking starter discovery questions first.',
}: InsufficientInfoStateCardProps) {
  return (
    <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm">
        <span className="self-start px-2.5 py-0.5 rounded-full bg-light-unclear-container dark:bg-dark-unclear-container text-light-on-unclear-container dark:text-dark-on-unclear-container font-label text-label-sm">
          {badgeLabel}
        </span>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Request is too brief to extract scope
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {description}
        </p>
      </div>
      <div className="flex items-center justify-end">
        <Link
          href="/questions"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change font-label text-label-lg"
        >
          <span>Use Discovery Questions</span>
        </Link>
      </div>
    </article>
  );
}
