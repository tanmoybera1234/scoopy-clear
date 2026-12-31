"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { LoginSchema } from "@/lib/schemas/auth";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { AuthCardShell } from "./AuthCardShell";

interface LoginFormProps {
  supabaseConfigured: boolean;
  nextPath?: string;
  initialError?: string;
}

export function LoginForm({
  supabaseConfigured,
  nextPath,
  initialError,
}: LoginFormProps) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath, "/projects");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your credentials.");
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
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Could not sign in right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardShell
      title="Sign in to Scoopy Clear"
      subtitle="Access your saved client project briefs, deliverables, and questions."
      supabaseConfigured={supabaseConfigured}
      footer={
        <>
          New to Scoopy Clear?{" "}
          <Link
            href={safeNext !== "/projects" ? `/signup?next=${encodeURIComponent(safeNext)}` : "/signup"}
            className="text-light-secondary dark:text-dark-secondary font-label hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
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
            htmlFor="login-email"
            className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Email address
          </label>
          <input
            id="login-email"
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
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !supabaseConfigured}
          className="w-full inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:bg-light-primary dark:hover:bg-dark-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change font-label text-label-lg cursor-pointer"
        >
          <span>{submitting ? "Signing in..." : "Sign In"}</span>
        </button>
      </form>
    </AuthCardShell>
  );
}
