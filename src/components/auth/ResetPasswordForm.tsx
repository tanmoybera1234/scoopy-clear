"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ResetPasswordSchema } from "@/lib/schemas/auth";
import { AuthCardShell } from "./AuthCardShell";

export function ResetPasswordForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = ResetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your password.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication service is not configured yet.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setDone(true);
      window.setTimeout(() => {
        router.push("/projects");
        router.refresh();
      }, 1200);
    } catch {
      setError("Could not update password. Please request a fresh reset link.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardShell
      title="Choose a new password"
      subtitle="Enter a strong password of at least 8 characters."
      supabaseConfigured={supabaseConfigured}
      footer={
        <Link
          href="/login"
          className="text-light-secondary dark:text-dark-secondary font-label hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      {done ? (
        <div
          role="status"
          className="rounded bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container px-3 py-3 text-center font-body text-body-sm"
        >
          Password updated. Redirecting to your projects...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          {error && (
            <div
              role="alert"
              className="rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-3 py-2 font-body text-body-sm"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-password"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              New password
            </label>
            <input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-confirm"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !supabaseConfigured}
            className="w-full inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change font-label text-label-lg cursor-pointer"
          >
            {submitting ? "Updating..." : "Update Password"}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
