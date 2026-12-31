"use client";

import { useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ForgotPasswordSchema } from "@/lib/schemas/auth";
import { AuthCardShell } from "./AuthCardShell";

export function ForgotPasswordForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = ForgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please enter a valid email.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication service is not configured yet.");
      return;
    }

    setSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        { redirectTo }
      );
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } catch {
      setError("Could not send password reset email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardShell
      title="Reset your password"
      subtitle="We'll email you a secure link to choose a new password."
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
      {sent ? (
        <div role="status" className="flex flex-col gap-gutter-sm text-center py-2">
          <div className="w-12 h-12 mx-auto rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              mail
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            If an account exists for <strong>{email}</strong>, a password reset
            link has been sent.
          </p>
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
              htmlFor="forgot-email"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@studio.com"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !supabaseConfigured}
            className="w-full inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change font-label text-label-lg cursor-pointer"
          >
            {submitting ? "Sending link..." : "Send Reset Link"}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
