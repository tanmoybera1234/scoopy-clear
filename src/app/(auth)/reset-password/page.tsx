import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password — Scoopy Clear",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm supabaseConfigured={isSupabaseConfigured()} />;
}
