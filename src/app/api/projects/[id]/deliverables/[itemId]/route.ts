import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { DeliverablePatchSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; itemId: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, itemId } = await params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(itemId).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid identifier", message: "IDs must be valid UUIDs." } },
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

  const parsed = DeliverablePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid update", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("project_deliverables")
    .update(parsed.data)
    .eq("id", itemId)
    .eq("project_id", id)
    .select("id, name, description, status, evidence, checked")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Deliverable not found", message: "Deliverable not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data }, { status: 200 });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, itemId } = await params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(itemId).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid identifier", message: "IDs must be valid UUIDs." } },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("project_deliverables")
    .delete()
    .eq("id", itemId)
    .eq("project_id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Deliverable not found", message: "Deliverable not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: { deleted: true, id: itemId } }, { status: 200 });
}
