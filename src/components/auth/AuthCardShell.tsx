import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface AuthCardShellProps {
  title: string;
  subtitle: string;
  supabaseConfigured: boolean;
  children: React.ReactNode;
  footer: React.ReactNode;
}

export function AuthCardShell({
  title,
  subtitle,
  supabaseConfigured,
  children,
  footer,
}: AuthCardShellProps) {
  return (
    <main className="flex-1 max-w-md w-full mx-auto px-gutter-md py-gutter-xl sm:py-section flex flex-col justify-center gap-gutter-lg">
      <div className="flex flex-col items-center text-center gap-gutter-sm">
        <Link href="/" className="mb-1">
          <BrandLogo />
        </Link>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          {title}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {subtitle}
        </p>
      </div>

      {!supabaseConfigured && (
        <div
          role="alert"
          className="rounded-md bg-light-unclear-container dark:bg-dark-unclear-container border border-light-unclear dark:border-dark-unclear p-gutter-md flex flex-col gap-1"
        >
          <p className="font-label text-label-sm text-light-on-unclear-container dark:text-dark-on-unclear-container">
            SUPABASE NOT CONFIGURED
          </p>
          <p className="font-body text-body-sm text-light-on-unclear-container dark:text-dark-on-unclear-container">
            Add <code className="font-mono text-mono-sm">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
            and <code className="font-mono text-mono-sm">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
            to <code className="font-mono text-mono-sm">.env.local</code> and apply the SQL
            migrations under <code className="font-mono text-mono-sm">supabase/migrations</code>.
          </p>
        </div>
      )}

      <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        {children}
      </div>

      <div className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {footer}
      </div>
    </main>
  );
}
