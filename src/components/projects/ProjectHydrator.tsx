"use client";

import { useEffect } from "react";
import { useAnalysis } from "@/context/AnalysisContext";
import type { HydratedProject } from "@/lib/schemas/project";

/**
 * Hydrates the shared AnalysisContext with a server-loaded Supabase project
 * so all existing Stitch screen components work identically for cloud projects.
 */
export function ProjectHydrator({
  project,
  children,
}: {
  project: HydratedProject;
  children: React.ReactNode;
}) {
  const { loadHydratedProject, activeProjectId } = useAnalysis();

  useEffect(() => {
    if (activeProjectId !== project.id) {
      loadHydratedProject(project);
    }
  }, [project, activeProjectId, loadHydratedProject]);

  return <>{children}</>;
}
