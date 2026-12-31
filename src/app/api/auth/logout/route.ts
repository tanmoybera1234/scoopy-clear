import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error: {
          code: "ERR_SUPABASE_NOT_CONFIGURED",
          title: "Authentication service not configured",
          message: "Supabase environment variables are not configured yet.",
        },
      },
      { status: 503 }
    );
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true }, { status: 200 });
}
