"use client";

import { useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { SignupSchema } from "@/lib/schemas/auth";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { AuthCardShell } from "./AuthCardShell";

interface SignupFormProps {
  supabaseConfigured: boolean;
  nextPath?: string;
}

export function SignupForm({ supabaseConfigured, nextPath }: SignupFormProps) {
  const safeNext = sanitizeNextPath(nextPath, "/projects");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = SignupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Authentication service is not configured yet. Add Supabase credentials to .env.local."
      );
      return;
    }

    setSubmitting(true);
    try {
      const origin = window.location.origin;
      const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      const { error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo,
          data: {
            full_name: parsed.data.fullName,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      setSentEmail(parsed.data.email);
    } catch {
      setError("Could not create account right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardShell
      title="Create your account"
      subtitle="Save analyses, collaborate on drafts, and track every client project."
      supabaseConfigured={supabaseConfigured}
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={safeNext !== "/projects" ? `/login?next=${encodeURIComponent(safeNext)}` : "/login"}
            className="text-light-secondary dark:text-dark-secondary font-label hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      {sentEmail ? (
        <div role="status" className="flex flex-col gap-gutter-sm text-center py-2">
          <div className="w-12 h-12 mx-auto rounded-full bg-light-confirmed-container dark:bg-dark-confirmed-container text-light-on-confirmed-container dark:text-dark-on-confirmed-container flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              mark_email_read
            </span>
          </div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Verify your email address
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            We sent a verification link to <strong>{sentEmail}</strong>. Open the
            link to activate your account and enter your workspace.
          </p>
          <Link
            href="/login"
            className="mt-2 inline-flex items-center justify-center px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
          >
            Back to Sign In
          </Link>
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
              htmlFor="signup-name"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-email"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@studio.com"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-password"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-confirm"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Confirm password
            </label>
            <input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !supabaseConfigured}
            className="w-full inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change font-label text-label-lg cursor-pointer"
          >
            <span>{submitting ? "Creating account..." : "Create Account"}</span>
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
