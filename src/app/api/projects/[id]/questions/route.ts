import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { CreateQuestionSchema, UuidSchema } from "@/lib/schemas/project";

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

  const parsed = CreateQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid question", message: parsed.error.issues[0]?.message ?? "Invalid input." } },
      { status: 400 }
    );
  }

  const { data: existing } = await auth.supabase
    .from("project_questions")
    .select("sort_order")
    .eq("project_id", id)
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextOrder =
    existing && existing.length > 0 ? Number(existing[0].sort_order) + 1 : 0;

  const { data, error } = await auth.supabase
    .from("project_questions")
    .insert({
      project_id: id,
      priority: parsed.data.priority,
      question: parsed.data.question,
      why_it_matters: parsed.data.whyItMatters,
      sort_order: nextOrder,
    })
    .select("id, priority, question, why_it_matters")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_FORBIDDEN", title: "Could not add question", message: "Project not found or access denied." } },
      { status: 403 }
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
    { status: 201 }
  );
}
