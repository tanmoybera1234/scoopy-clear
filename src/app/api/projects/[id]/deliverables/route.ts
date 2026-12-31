import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { CreateDeliverableSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid project ID", message: "Project ID must be a valid UUID." } },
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

  const parsed = CreateDeliverableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid deliverable", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  // Compute next sort order safely under RLS
  const { data: existing } = await auth.supabase
    .from("project_deliverables")
    .select("sort_order")
    .eq("project_id", id)
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextOrder =
    existing && existing.length > 0 ? Number(existing[0].sort_order) + 1 : 0;

  const { data, error } = await auth.supabase
    .from("project_deliverables")
    .insert({
      project_id: id,
      name: parsed.data.name,
      description: parsed.data.description,
      status: parsed.data.status,
      evidence: parsed.data.evidence?.trim() || null,
      checked: false,
      sort_order: nextOrder,
    })
    .select("id, name, description, status, evidence, checked")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_FORBIDDEN", title: "Could not add deliverable", message: "Project not found or access denied." } },
      { status: 403 }
    );
  }

  return NextResponse.json(
    {
      data: {
        id: data.id,
        name: data.name,
        description: data.description,
        status: data.status,
        evidence: data.evidence ?? undefined,
        checked: data.checked,
      },
    },
    { status: 201 }
  );
}
