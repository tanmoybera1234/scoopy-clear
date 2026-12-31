import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { BriefSectionPatchSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; sectionKey: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, sectionKey } = await params;
  if (!UuidSchema.safeParse(id).success || !sectionKey.trim()) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid identifier", message: "Invalid project ID or section key." } },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_JSON", title: "Invalid payload", message: "Could not parse JSON body." } },
      { status: 400 }
    );
  }

  const parsed = BriefSectionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid section update", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.content !== undefined) patch.content = parsed.data.content;

  const { data, error } = await auth.supabase
    .from("project_brief_sections")
    .update(patch)
    .eq("project_id", id)
    .eq("section_key", sectionKey)
    .select("section_key, title, content, updated_at")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Section not found", message: "Brief section not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data }, { status: 200 });
}
