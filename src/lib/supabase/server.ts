import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

/**
 * Request-scoped server Supabase client bound to HTTP-only SSR cookies.
 * Always use `await supabase.auth.getUser()` (never `getSession()`) to verify identity.
 * Returns null when Supabase environment variables are not configured yet.
 */
export async function createSupabaseServerClient() {
  const env = getPublicSupabaseEnv();
  if (!env) return null;

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where cookies are read-only;
          // middleware.ts refreshes session cookies on the response.
        }
      },
    },
  });
}
