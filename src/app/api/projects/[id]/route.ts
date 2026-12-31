import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { getHydratedProject } from "@/lib/repositories/projects";
import { ProjectPatchSchema, UuidSchema } from "@/lib/schemas/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid project ID", message: "Project ID must be a valid UUID." } },
      { status: 400 }
    );
  }

  const project = await getHydratedProject(auth.supabase, id);
  if (!project) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Project not found", message: "This project does not exist or you do not have access." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: project }, { status: 200 });
}

export async function PATCH(request: Request, { params }: RouteParams) {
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

  const parsed = ProjectPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_INPUT", title: "Invalid update", message: parsed.error.issues[0]?.message ?? "Invalid project update." } },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.status !== undefined) {
    patch.status = parsed.data.status;
    patch.archived_at =
      parsed.data.status === "archived" ? new Date().toISOString() : null;
  }

  const { data, error } = await auth.supabase
    .from("projects")
    .update(patch)
    .eq("id", id)
    .select("id, title, status, updated_at")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Project not found", message: "Project could not be updated." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data }, { status: 200 });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid project ID", message: "Project ID must be a valid UUID." } },
      { status: 400 }
    );
  }

  // Clean up any private Storage attachment files before deleting project rows
  const { data: attachments } = await auth.supabase
    .from("project_attachments")
    .select("storage_path")
    .eq("project_id", id);

  if (attachments && attachments.length > 0) {
    const paths = attachments.map((a) => a.storage_path as string);
    await auth.supabase.storage.from("client-attachments").remove(paths);
  }

  const { data, error } = await auth.supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Project not found", message: "Project does not exist or could not be deleted." } },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: { deleted: true, id } }, { status: 200 });
}
