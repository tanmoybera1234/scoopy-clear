import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/security/api-auth";
import {
  deriveProjectTitle,
  listUserProjects,
  saveAnalysisToDatabase,
} from "@/lib/repositories/projects";
import { CreateProjectSchema } from "@/lib/schemas/project";
import { DEFAULT_BRIEF_SECTIONS } from "@/lib/constants/default-brief";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const rawLimit = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(rawLimit) ? rawLimit : 50;

  try {
    const projects = await listUserProjects(auth.supabase, {
      search,
      status,
      limit,
    });
    return NextResponse.json({ data: projects }, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_PROJECTS_FETCH_FAILED",
          title: "Could not load projects",
          message: "Unable to retrieve your saved projects from the database.",
        },
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_INVALID_JSON",
          title: "Invalid request payload",
          message: "Could not parse the request body as JSON.",
        },
      },
      { status: 400 }
    );
  }

  const parsed = CreateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "ERR_INVALID_INPUT",
          title: "Invalid project payload",
          message: parsed.error.issues[0]?.message ?? "Please check the project details.",
        },
      },
      { status: 400 }
    );
  }

  const { rawRequest, title, analysis } = parsed.data;

  try {
    if (analysis) {
      // Re-verify imported quote substrings exist inside rawRequest
      const confirmed = analysis.confirmed.filter((c) =>
        rawRequest.includes(c.sourceQuote)
      );
      const unclear = analysis.unclear.filter((u) =>
        rawRequest.includes(u.sourceQuote)
      );

      const sanitized = {
        ...analysis,
        originalRequest: rawRequest,
        confirmed,
        unclear,
        briefSections:
          analysis.briefSections.length > 0
            ? analysis.briefSections
            : DEFAULT_BRIEF_SECTIONS,
      };

      const id = await saveAnalysisToDatabase(auth.supabase, {
        title: title ?? deriveProjectTitle(rawRequest, sanitized),
        rawRequest,
        modelUsed: "local-import",
        result: sanitized,
      });

      return NextResponse.json({ data: { id } }, { status: 201 });
    }

    const id = await saveAnalysisToDatabase(auth.supabase, {
      title: title ?? deriveProjectTitle(rawRequest),
      rawRequest,
      modelUsed: null,
      result: {
        sufficiency: "insufficient",
        insufficiencyReason: "Draft created manually; run Gemini analysis to extract requirements.",
        originalRequest: rawRequest,
        confirmed: [],
        unclear: [],
        missing: [],
        deliverables: [],
        clientQuestions: [],
        briefSections: DEFAULT_BRIEF_SECTIONS,
        analyzedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ data: { id } }, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "ERR_PROJECT_CREATE_FAILED",
          title: "Could not create project",
          message: "Unable to save this project to your workspace.",
        },
      },
      { status: 500 }
    );
  }
}
