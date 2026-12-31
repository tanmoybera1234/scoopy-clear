"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

let cachedClient: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Browser-side Supabase client (anon key only; protected by RLS).
 * Returns null when Supabase environment variables are not configured yet.
 */
export function getSupabaseBrowserClient() {
  const env = getPublicSupabaseEnv();
  if (!env) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(env.url, env.anonKey);
  }
  return cachedClient;
}
