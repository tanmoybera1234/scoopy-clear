import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In — Scoopy Clear",
};

const ERROR_MESSAGES: Record<string, string> = {
  supabase_not_configured:
    "Supabase environment variables are not configured yet.",
  missing_auth_code: "Missing verification code. Please sign in or request a new link.",
  auth_callback_failed:
    "Verification link expired or already used. Please sign in or try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const initialError = params.error ? ERROR_MESSAGES[params.error] : undefined;

  return (
    <LoginForm
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={params.next}
      initialError={initialError}
    />
  );
}
