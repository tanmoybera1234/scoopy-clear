interface EmptyInputStateCardProps {
  badgeLabel?: string;
  characterCount?: number;
  maxCharacters?: number;
}

export function EmptyInputStateCard({
  badgeLabel = "1. EMPTY INPUT STATE",
  characterCount = 0,
  maxCharacters = 5000,
}: EmptyInputStateCardProps) {
  return (
    <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm">
        <span className="self-start px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
          {badgeLabel}
        </span>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Ready for a client message
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Paste a WhatsApp message, email, or chat thread to begin. The primary
          Analyse button stays disabled until text is entered.
        </p>
      </div>
      <div className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-light-outline dark:text-dark-outline tabular-nums">
          {characterCount.toLocaleString()} / {maxCharacters.toLocaleString()} characters
        </span>
        <button
          type="button"
          disabled
          className="px-3.5 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container text-light-outline dark:text-dark-outline font-label text-label-md cursor-not-allowed"
        >
          Analyse Request
        </button>
      </div>
    </article>
  );
}
