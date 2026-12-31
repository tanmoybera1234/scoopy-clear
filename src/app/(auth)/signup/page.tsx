import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create Account — Scoopy Clear",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <SignupForm
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={params.next}
    />
  );
}
