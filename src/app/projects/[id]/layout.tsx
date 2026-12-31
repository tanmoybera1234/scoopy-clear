import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getHydratedProject } from "@/lib/repositories/projects";
import { UuidSchema } from "@/lib/schemas/project";
import { ProjectHydrator } from "@/components/projects/ProjectHydrator";

export const dynamic = "force-dynamic";

export default async function ProjectWorkspaceLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect(`/login?next=/projects/${id}/analysis&error=supabase_not_configured`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/projects/${id}/analysis`);
  }

  const project = await getHydratedProject(supabase, id);
  if (!project) {
    notFound();
  }

  return <ProjectHydrator project={project}>{children}</ProjectHydrator>;
}
