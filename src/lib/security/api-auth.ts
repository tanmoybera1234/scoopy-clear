import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AuthSuccess = {
  ok: true;
  supabase: SupabaseClient;
  user: User;
};

type AuthFailure = {
  ok: false;
  response: NextResponse;
};

/**
 * Verifies Supabase configuration and authenticates the request using
 * server-verified `auth.getUser()`. Never uses mock users or `getSession()`.
 */
export async function requireAuthenticatedUser(): Promise<AuthSuccess | AuthFailure> {
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "ERR_SUPABASE_NOT_CONFIGURED",
            title: "Authentication service not configured",
            message:
              "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and run the SQL migrations to enable accounts and cloud workspaces.",
          },
        },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "ERR_UNAUTHENTICATED",
            title: "Sign in required",
            message:
              "Please sign in to run Gemini analysis or access your saved projects.",
          },
        },
        { status: 401 }
      ),
    };
  }

  return { ok: true, supabase, user };
}
