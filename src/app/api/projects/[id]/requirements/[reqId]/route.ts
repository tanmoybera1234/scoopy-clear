import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { RequirementPatchSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; reqId: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, reqId } = await params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(reqId).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid identifier", message: "Project and requirement IDs must be valid UUIDs." } },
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

  const parsed = RequirementPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid update", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.description !== undefined) patch.description = parsed.data.description;
  if (parsed.data.whyUnclear !== undefined) patch.why_unclear = parsed.data.whyUnclear;
  if (parsed.data.clarificationNeeded !== undefined)
    patch.clarification_needed = parsed.data.clarificationNeeded;
  if (parsed.data.whyItMatters !== undefined)
    patch.why_it_matters = parsed.data.whyItMatters;

  const { data, error } = await auth.supabase
    .from("project_requirements")
    .update(patch)
    .eq("id", reqId)
    .eq("project_id", id)
    .select("id, updated_at")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Requirement not found", message: "Requirement not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data }, { status: 200 });
}
