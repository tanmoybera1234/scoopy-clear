import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listUserProjects } from "@/lib/repositories/projects";
import type { ProjectSummary } from "@/lib/schemas/project";
import { ProjectsDashboard } from "@/components/projects/ProjectsDashboard";

export const metadata: Metadata = {
  title: "Projects — Scoopy Clear",
};

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/login?next=/projects&error=supabase_not_configured");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?next=/projects");
  }

  let projects: ProjectSummary[] = [];
  let loadError: string | null = null;
  try {
    projects = await listUserProjects(supabase, { limit: 100 });
  } catch {
    loadError = "Could not load your saved projects from the database.";
  }

  return <ProjectsDashboard initialProjects={projects} initialError={loadError} />;
}
