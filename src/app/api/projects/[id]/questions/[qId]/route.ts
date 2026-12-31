import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { QuestionPatchSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; qId: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, qId } = await params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(qId).success) {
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

  const parsed = QuestionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid update", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.priority !== undefined) patch.priority = parsed.data.priority;
  if (parsed.data.question !== undefined) patch.question = parsed.data.question;
  if (parsed.data.whyItMatters !== undefined)
    patch.why_it_matters = parsed.data.whyItMatters;

  const { data, error } = await auth.supabase
    .from("project_questions")
    .update(patch)
    .eq("id", qId)
    .eq("project_id", id)
    .select("id, priority, question, why_it_matters")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Question not found", message: "Question not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      data: {
        id: data.id,
        priority: data.priority,
        question: data.question,
        whyItMatters: data.why_it_matters,
      },
    },
    { status: 200 }
  );
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id, qId } = await params;
  if (!UuidSchema.safeParse(id).success || !UuidSchema.safeParse(qId).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid identifier", message: "IDs must be valid UUIDs." } },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("project_questions")
    .delete()
    .eq("id", qId)
    .eq("project_id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Question not found", message: "Question not found or access denied." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: { deleted: true, id: qId } }, { status: 200 });
}
