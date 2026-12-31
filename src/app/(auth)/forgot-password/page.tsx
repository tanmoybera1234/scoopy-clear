import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot Password — Scoopy Clear",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm supabaseConfigured={isSupabaseConfigured()} />;
}
