import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import { UuidSchema } from "@/lib/schemas/project";
import { getHydratedProject } from "@/lib/repositories/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: RouteParams) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "ERR_INVALID_ID", title: "Invalid project ID", message: "Project ID must be a valid UUID." } },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc(
    "reset_project_brief_from_baseline",
    { p_project_id: id }
  );

  if (error) {
    return NextResponse.json(
      { error: { code: "ERR_NOT_FOUND", title: "Could not reset brief", message: "Project not found or baseline unavailable." } },
      { status: 404 }
    );
  }

  const project = await getHydratedProject(auth.supabase, id);
  return NextResponse.json(
    { data: { reset: Boolean(data), briefSections: project?.briefSections ?? [] } },
    { status: 200 }
  );
}
