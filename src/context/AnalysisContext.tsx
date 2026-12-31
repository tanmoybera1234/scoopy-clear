"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEFAULT_BRIEF_SECTIONS } from "@/lib/constants/default-brief";
import {
  AnalysisResultSchema,
  AnalyzeRequestSchema,
  PersistedWorkspaceSchema,
  type AnalysisError,
  type AnalysisPhase,
  type AnalysisResult,
  type BriefSection,
  type ClientQuestion,
  type ConfirmedRequirement,
  type DeliverableItem,
  type DeliverableStatus,
  type MissingDecision,
  type PersistedWorkspace,
  type QuestionPriority,
  type UnclearRequirement,
} from "@/lib/schemas/analysis";
import type { HydratedProject } from "@/lib/schemas/project";

const STORAGE_KEY = "scoopy-clear:workspace:v1";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneDefaultBrief(): BriefSection[] {
  return DEFAULT_BRIEF_SECTIONS.map((s) => ({ ...s }));
}

function createEmptyWorkspace(): PersistedWorkspace {
  return {
    version: 1,
    draftInput: "",
    baselineAnalysis: null,
    confirmed: [],
    unclear: [],
    missing: [],
    deliverables: [],
    clientQuestions: [],
    briefSections: cloneDefaultBrief(),
    lastOriginalRequest: "",
    analyzedAt: null,
    sufficiency: null,
  };
}

interface SubmitOutcome {
  ok: boolean;
  sufficiency?: "sufficient" | "insufficient";
  projectId?: string;
}

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface AnalysisContextValue {
  hydrated: boolean;
  workspace: PersistedWorkspace;
  activeProjectId: string | null;
  activeProjectTitle: string | null;
  saveStatus: SaveStatus;
  saveError: string | null;
  hasLocalDraftToImport: boolean;
  phase: AnalysisPhase;
  progressPercent: number;
  progressLabel: string;
  analysisError: AnalysisError | null;
  hasAnalysis: boolean;
  lastModel: string | null;

  setDraftInput: (text: string) => void;
  submitAnalysis: (overrideInput?: string, projectId?: string) => Promise<SubmitOutcome>;
  dismissFeedback: () => void;
  startNewAnalysis: () => void;
  detachProject: () => void;
  loadHydratedProject: (project: HydratedProject) => void;
  clearLocalDraftAfterImport: () => void;
  applyAnalysisResult: (result: AnalysisResult, model?: string) => void;

  updateConfirmedRequirement: (
    id: string,
    patch: Partial<Pick<ConfirmedRequirement, "title" | "description">>
  ) => void;
  updateUnclearRequirement: (
    id: string,
    patch: Partial<Pick<UnclearRequirement, "title" | "whyUnclear" | "clarificationNeeded">>
  ) => void;
  updateMissingDecision: (
    id: string,
    patch: Partial<Pick<MissingDecision, "title" | "whyItMatters">>
  ) => void;

  updateBriefSection: (
    id: string,
    patch: Partial<Pick<BriefSection, "title" | "content">>
  ) => void;
  resetBriefChanges: () => void;

  addDeliverable: (input: {
    name: string;
    description?: string;
    status?: DeliverableStatus;
    evidence?: string;
  }) => void;
  toggleDeliverable: (id: string) => void;
  updateDeliverable: (
    id: string,
    patch: Partial<Pick<DeliverableItem, "name" | "description" | "status">>
  ) => void;
  removeDeliverable: (id: string) => void;

  addClientQuestion: (input: {
    priority: QuestionPriority;
    question: string;
    whyItMatters?: string;
  }) => void;
  updateClientQuestion: (
    id: string,
    patch: Partial<Pick<ClientQuestion, "question" | "whyItMatters" | "priority">>
  ) => void;
  removeClientQuestion: (id: string) => void;
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null);

export function AnalysisProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(createEmptyWorkspace);
  const [hydrated, setHydrated] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectTitle, setActiveProjectTitle] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasLocalDraftToImport, setHasLocalDraftToImport] = useState(false);
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [analysisError, setAnalysisError] = useState<AnalysisError | null>(null);
  const [lastModel, setLastModel] = useState<string | null>(null);

  const briefTimersRef = useRef<Record<string, number>>({});
  const reqTimersRef = useRef<Record<string, number>>({});
  const questionTimersRef = useRef<Record<string, number>>({});
  const savedResetTimerRef = useRef<number | null>(null);

  const markSaved = useCallback(() => {
    setSaveStatus("saved");
    setSaveError(null);
    if (savedResetTimerRef.current) window.clearTimeout(savedResetTimerRef.current);
    savedResetTimerRef.current = window.setTimeout(() => {
      setSaveStatus("idle");
    }, 2000);
  }, []);

  const markSaveError = useCallback((message: string) => {
    setSaveStatus("error");
    setSaveError(message);
  }, []);

  // Hydrate persisted local draft workspace from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = PersistedWorkspaceSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          setWorkspace({
            ...parsed.data,
            briefSections:
              parsed.data.briefSections.length > 0
                ? parsed.data.briefSections
                : cloneDefaultBrief(),
          });
          const hasContent =
            parsed.data.baselineAnalysis !== null ||
            parsed.data.draftInput.trim().length > 0 ||
            parsed.data.deliverables.length > 0 ||
            parsed.data.clientQuestions.length > 0;
          setHasLocalDraftToImport(hasContent);
        }
      }
    } catch {
      // Ignore malformed stored state
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist local draft ONLY when not viewing a cloud-backed project
  useEffect(() => {
    if (!hydrated || activeProjectId) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      const hasContent =
        workspace.baselineAnalysis !== null ||
        workspace.draftInput.trim().length > 0 ||
        workspace.deliverables.length > 0 ||
        workspace.clientQuestions.length > 0;
      setHasLocalDraftToImport(hasContent);
    } catch {
      // Ignore storage quota errors
    }
  }, [workspace, hydrated, activeProjectId]);

  // Clear pending debounce timers on unmount
  useEffect(() => {
    const briefTimers = briefTimersRef.current;
    const reqTimers = reqTimersRef.current;
    const qTimers = questionTimersRef.current;
    return () => {
      Object.values(briefTimers).forEach((t) => window.clearTimeout(t));
      Object.values(reqTimers).forEach((t) => window.clearTimeout(t));
      Object.values(qTimers).forEach((t) => window.clearTimeout(t));
      if (savedResetTimerRef.current) window.clearTimeout(savedResetTimerRef.current);
    };
  }, []);

  const setDraftInput = useCallback((text: string) => {
    setWorkspace((prev) => ({ ...prev, draftInput: text }));
  }, []);

  const dismissFeedback = useCallback(() => {
    setPhase("idle");
    setAnalysisError(null);
    setProgressPercent(0);
    setProgressLabel("");
  }, []);

  const loadHydratedProject = useCallback((project: HydratedProject) => {
    setActiveProjectId(project.id);
    setActiveProjectTitle(project.title);
    setLastModel(project.modelUsed);
    setSaveStatus("idle");
    setSaveError(null);
    setPhase("idle");
    setAnalysisError(null);
    setWorkspace({
      version: 1,
      draftInput: project.rawRequest,
      baselineAnalysis: project.baselineAnalysis,
      confirmed: project.confirmed,
      unclear: project.unclear,
      missing: project.missing,
      deliverables: project.deliverables,
      clientQuestions: project.clientQuestions,
      briefSections:
        project.briefSections.length > 0
          ? project.briefSections
          : cloneDefaultBrief(),
      lastOriginalRequest: project.rawRequest,
      analyzedAt: project.analyzedAt,
      sufficiency: project.sufficiency,
    });
  }, []);

  const detachProject = useCallback(() => {
    setActiveProjectId(null);
    setActiveProjectTitle(null);
    setSaveStatus("idle");
    setSaveError(null);
  }, []);

  const clearLocalDraftAfterImport = useCallback(() => {
    setHasLocalDraftToImport(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const applyAnalysisResult = useCallback(
    (result: AnalysisResult, model?: string) => {
      setWorkspace((prev) => ({
        ...prev,
        baselineAnalysis: result,
        confirmed: result.confirmed,
        unclear: result.unclear,
        missing: result.missing,
        deliverables: result.deliverables,
        clientQuestions: result.clientQuestions,
        briefSections:
          result.briefSections.length > 0
            ? result.briefSections
            : cloneDefaultBrief(),
        lastOriginalRequest: result.originalRequest,
        analyzedAt: result.analyzedAt,
        sufficiency: result.sufficiency,
      }));
      if (model) setLastModel(model);
      setPhase(
        result.sufficiency === "insufficient" ? "insufficient" : "success"
      );
      setProgressPercent(100);
      setProgressLabel("Analysis complete");
      setAnalysisError(null);
    },
    []
  );

  const submitAnalysis = useCallback(
    async (
      overrideInput?: string,
      explicitProjectId?: string
    ): Promise<SubmitOutcome> => {
      const candidate =
        typeof overrideInput === "string"
          ? overrideInput
          : workspace.draftInput;

      const validation = AnalyzeRequestSchema.safeParse({
        rawRequest: candidate,
      });
      if (!validation.success) {
        setAnalysisError({
          code: "ERR_INVALID_INPUT",
          title: "Cannot analyse this request",
          message:
            validation.error.issues[0]?.message ??
            "Please paste a valid client project request (1 to 5,000 characters).",
        });
        setPhase("error");
        return { ok: false };
      }

      setPhase("analysing");
      setAnalysisError(null);
      setProgressPercent(25);
      setProgressLabel("Step 1 of 3: Extracting requirements & source quotes");

      const stepTwoTimer = window.setTimeout(() => {
        setProgressPercent(68);
        setProgressLabel("Step 2 of 3: Classifying unclear phrases");
      }, 900);
      const stepThreeTimer = window.setTimeout(() => {
        setProgressPercent(88);
        setProgressLabel("Step 3 of 3: Verifying verbatim quotes & saving");
      }, 2800);

      try {
        const bodyPayload: Record<string, string> = {
          rawRequest: validation.data.rawRequest,
        };
        if (explicitProjectId) {
          bodyPayload.projectId = explicitProjectId;
        }

        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyPayload),
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          setPhase("error");
          setProgressPercent(0);
          setProgressLabel("");
          setAnalysisError({
            code: payload?.error?.code ?? `ERR_HTTP_${response.status}`,
            title: payload?.error?.title ?? "Could not complete analysis",
            message:
              payload?.error?.message ??
              "The analysis service returned an error. Your pasted request is preserved—no partial or fake results are shown.",
          });
          return { ok: false };
        }

        const validatedResult = AnalysisResultSchema.safeParse(payload?.data);
        if (validatedResult.success) {
          const modelName =
            typeof payload?.meta?.model === "string"
              ? payload.meta.model
              : undefined;
          const savedProjectId =
            typeof payload?.projectId === "string"
              ? payload.projectId
              : undefined;

          applyAnalysisResult(validatedResult.data, modelName);
          if (savedProjectId) {
            setActiveProjectId(savedProjectId);
            setHasLocalDraftToImport(false);
          }
          return {
            ok: true,
            sufficiency: validatedResult.data.sufficiency,
            projectId: savedProjectId,
          };
        }

        setPhase("error");
        setProgressPercent(0);
        setProgressLabel("");
        setAnalysisError({
          code: "ERR_SCHEMA_VALIDATION",
          title: "Invalid analysis response",
          message:
            "The response received from the server did not match the expected schema. Your pasted request is preserved—no partial or fake results are shown.",
        });
        return { ok: false };
      } catch {
        setPhase("error");
        setProgressPercent(0);
        setProgressLabel("");
        setAnalysisError({
          code: "ERR_NETWORK_FAILURE",
          title: "Could not complete analysis",
          message:
            "Could not reach the analysis service. Your pasted request is preserved—no partial or fake results are shown.",
        });
        return { ok: false };
      } finally {
        window.clearTimeout(stepTwoTimer);
        window.clearTimeout(stepThreeTimer);
      }
    },
    [workspace.draftInput, applyAnalysisResult]
  );

  const startNewAnalysis = useCallback(() => {
    setActiveProjectId(null);
    setActiveProjectTitle(null);
    setSaveStatus("idle");
    setSaveError(null);
    setWorkspace((prev) => ({
      ...prev,
      draftInput: "",
    }));
    setPhase("idle");
    setAnalysisError(null);
    setProgressPercent(0);
    setProgressLabel("");
  }, []);

  const scheduleRequirementPatch = useCallback(
    (
      id: string,
      patch: {
        title?: string;
        description?: string;
        whyUnclear?: string;
        clarificationNeeded?: string;
        whyItMatters?: string;
      }
    ) => {
      if (!activeProjectId) return;
      if (reqTimersRef.current[id]) {
        window.clearTimeout(reqTimersRef.current[id]);
      }
      setSaveStatus("saving");
      reqTimersRef.current[id] = window.setTimeout(async () => {
        try {
          const res = await fetch(
            `/api/projects/${activeProjectId}/requirements/${id}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            }
          );
          if (!res.ok) {
            markSaveError("Could not save requirement edit.");
            return;
          }
          markSaved();
        } catch {
          markSaveError("Network error while saving requirement edit.");
        }
      }, 600);
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const updateConfirmedRequirement = useCallback(
    (
      id: string,
      patch: Partial<Pick<ConfirmedRequirement, "title" | "description">>
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        confirmed: prev.confirmed.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
      scheduleRequirementPatch(id, patch);
    },
    [scheduleRequirementPatch]
  );

  const updateUnclearRequirement = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<UnclearRequirement, "title" | "whyUnclear" | "clarificationNeeded">
      >
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        unclear: prev.unclear.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
      scheduleRequirementPatch(id, patch);
    },
    [scheduleRequirementPatch]
  );

  const updateMissingDecision = useCallback(
    (
      id: string,
      patch: Partial<Pick<MissingDecision, "title" | "whyItMatters">>
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        missing: prev.missing.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
      scheduleRequirementPatch(id, patch);
    },
    [scheduleRequirementPatch]
  );

  const updateBriefSection = useCallback(
    (id: string, patch: Partial<Pick<BriefSection, "title" | "content">>) => {
      setWorkspace((prev) => ({
        ...prev,
        briefSections: prev.briefSections.map((section) =>
          section.id === id ? { ...section, ...patch } : section
        ),
      }));

      if (!activeProjectId) return;
      if (briefTimersRef.current[id]) {
        window.clearTimeout(briefTimersRef.current[id]);
      }
      setSaveStatus("saving");
      briefTimersRef.current[id] = window.setTimeout(async () => {
        try {
          const res = await fetch(
            `/api/projects/${activeProjectId}/brief/${encodeURIComponent(id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            }
          );
          if (!res.ok) {
            markSaveError("Could not save brief section.");
            return;
          }
          markSaved();
        } catch {
          markSaveError("Network error while saving brief section.");
        }
      }, 600);
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const resetBriefChanges = useCallback(() => {
    if (activeProjectId) {
      setSaveStatus("saving");
      void fetch(`/api/projects/${activeProjectId}/brief/reset`, {
        method: "POST",
      })
        .then(async (res) => {
          const payload = await res.json().catch(() => null);
          if (!res.ok) {
            markSaveError("Could not reset brief from baseline.");
            return;
          }
          if (Array.isArray(payload?.data?.briefSections)) {
            setWorkspace((prev) => ({
              ...prev,
              briefSections: payload.data.briefSections,
            }));
          }
          markSaved();
        })
        .catch(() => {
          markSaveError("Network error while resetting brief.");
        });
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      briefSections:
        prev.baselineAnalysis && prev.baselineAnalysis.briefSections.length > 0
          ? prev.baselineAnalysis.briefSections.map((s) => ({ ...s }))
          : cloneDefaultBrief(),
    }));
  }, [activeProjectId, markSaved, markSaveError]);

  const addDeliverable = useCallback(
    (input: {
      name: string;
      description?: string;
      status?: DeliverableStatus;
      evidence?: string;
    }) => {
      const trimmed = input.name.trim();
      if (!trimmed) return;

      const description =
        input.description?.trim() ??
        "Added manually; confirm scope with client before marking confirmed.";
      const status = input.status ?? "needs_clarification";
      const evidence = input.evidence?.trim() || undefined;

      if (activeProjectId) {
        setSaveStatus("saving");
        void fetch(`/api/projects/${activeProjectId}/deliverables`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed, description, status, evidence }),
        })
          .then(async (res) => {
            const payload = await res.json().catch(() => null);
            if (!res.ok || !payload?.data) {
              markSaveError("Could not add deliverable.");
              return;
            }
            setWorkspace((prev) => ({
              ...prev,
              deliverables: [...prev.deliverables, payload.data as DeliverableItem],
            }));
            markSaved();
          })
          .catch(() => markSaveError("Network error while adding deliverable."));
        return;
      }

      const newItem: DeliverableItem = {
        id: createId("deliv"),
        name: trimmed,
        description,
        status,
        evidence,
        checked: false,
      };
      setWorkspace((prev) => ({
        ...prev,
        deliverables: [...prev.deliverables, newItem],
      }));
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const toggleDeliverable = useCallback(
    (id: string) => {
      let nextChecked = false;
      setWorkspace((prev) => ({
        ...prev,
        deliverables: prev.deliverables.map((item) => {
          if (item.id === id) {
            nextChecked = !item.checked;
            return { ...item, checked: nextChecked };
          }
          return item;
        }),
      }));

      if (!activeProjectId) return;
      setSaveStatus("saving");
      void fetch(`/api/projects/${activeProjectId}/deliverables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked: nextChecked }),
      })
        .then((res) => {
          if (!res.ok) markSaveError("Could not update deliverable.");
          else markSaved();
        })
        .catch(() => markSaveError("Network error while updating deliverable."));
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const updateDeliverable = useCallback(
    (
      id: string,
      patch: Partial<Pick<DeliverableItem, "name" | "description" | "status">>
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        deliverables: prev.deliverables.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));

      if (!activeProjectId) return;
      if (reqTimersRef.current[`deliv-${id}`]) {
        window.clearTimeout(reqTimersRef.current[`deliv-${id}`]);
      }
      setSaveStatus("saving");
      reqTimersRef.current[`deliv-${id}`] = window.setTimeout(async () => {
        try {
          const res = await fetch(
            `/api/projects/${activeProjectId}/deliverables/${id}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            }
          );
          if (!res.ok) markSaveError("Could not save deliverable.");
          else markSaved();
        } catch {
          markSaveError("Network error while saving deliverable.");
        }
      }, 600);
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const removeDeliverable = useCallback(
    (id: string) => {
      setWorkspace((prev) => ({
        ...prev,
        deliverables: prev.deliverables.filter((item) => item.id !== id),
      }));

      if (!activeProjectId) return;
      setSaveStatus("saving");
      void fetch(`/api/projects/${activeProjectId}/deliverables/${id}`, {
        method: "DELETE",
      })
        .then((res) => {
          if (!res.ok) markSaveError("Could not delete deliverable.");
          else markSaved();
        })
        .catch(() => markSaveError("Network error while deleting deliverable."));
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const addClientQuestion = useCallback(
    (input: {
      priority: QuestionPriority;
      question: string;
      whyItMatters?: string;
    }) => {
      const trimmed = input.question.trim();
      if (!trimmed) return;
      const whyItMatters =
        input.whyItMatters?.trim() ??
        "Added manually to clarify scope before starting work.";

      if (activeProjectId) {
        setSaveStatus("saving");
        void fetch(`/api/projects/${activeProjectId}/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            priority: input.priority,
            question: trimmed,
            whyItMatters,
          }),
        })
          .then(async (res) => {
            const payload = await res.json().catch(() => null);
            if (!res.ok || !payload?.data) {
              markSaveError("Could not add question.");
              return;
            }
            setWorkspace((prev) => ({
              ...prev,
              clientQuestions: [
                ...prev.clientQuestions,
                payload.data as ClientQuestion,
              ],
            }));
            markSaved();
          })
          .catch(() => markSaveError("Network error while adding question."));
        return;
      }

      const newQuestion: ClientQuestion = {
        id: createId("q"),
        priority: input.priority,
        question: trimmed,
        whyItMatters,
      };
      setWorkspace((prev) => ({
        ...prev,
        clientQuestions: [...prev.clientQuestions, newQuestion],
      }));
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const updateClientQuestion = useCallback(
    (
      id: string,
      patch: Partial<Pick<ClientQuestion, "question" | "whyItMatters" | "priority">>
    ) => {
      setWorkspace((prev) => ({
        ...prev,
        clientQuestions: prev.clientQuestions.map((q) =>
          q.id === id ? { ...q, ...patch } : q
        ),
      }));

      if (!activeProjectId) return;
      if (questionTimersRef.current[id]) {
        window.clearTimeout(questionTimersRef.current[id]);
      }
      setSaveStatus("saving");
      questionTimersRef.current[id] = window.setTimeout(async () => {
        try {
          const res = await fetch(
            `/api/projects/${activeProjectId}/questions/${id}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            }
          );
          if (!res.ok) markSaveError("Could not save question.");
          else markSaved();
        } catch {
          markSaveError("Network error while saving question.");
        }
      }, 600);
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const removeClientQuestion = useCallback(
    (id: string) => {
      setWorkspace((prev) => ({
        ...prev,
        clientQuestions: prev.clientQuestions.filter((q) => q.id !== id),
      }));

      if (!activeProjectId) return;
      setSaveStatus("saving");
      void fetch(`/api/projects/${activeProjectId}/questions/${id}`, {
        method: "DELETE",
      })
        .then((res) => {
          if (!res.ok) markSaveError("Could not delete question.");
          else markSaved();
        })
        .catch(() => markSaveError("Network error while deleting question."));
    },
    [activeProjectId, markSaved, markSaveError]
  );

  const hasAnalysis = workspace.baselineAnalysis !== null;

  const value = useMemo<AnalysisContextValue>(
    () => ({
      hydrated,
      workspace,
      activeProjectId,
      activeProjectTitle,
      saveStatus,
      saveError,
      hasLocalDraftToImport,
      phase,
      progressPercent,
      progressLabel,
      analysisError,
      hasAnalysis,
      lastModel,
      setDraftInput,
      submitAnalysis,
      dismissFeedback,
      startNewAnalysis,
      detachProject,
      loadHydratedProject,
      clearLocalDraftAfterImport,
      applyAnalysisResult,
      updateConfirmedRequirement,
      updateUnclearRequirement,
      updateMissingDecision,
      updateBriefSection,
      resetBriefChanges,
      addDeliverable,
      toggleDeliverable,
      updateDeliverable,
      removeDeliverable,
      addClientQuestion,
      updateClientQuestion,
      removeClientQuestion,
    }),
    [
      hydrated,
      workspace,
      activeProjectId,
      activeProjectTitle,
      saveStatus,
      saveError,
      hasLocalDraftToImport,
      phase,
      progressPercent,
      progressLabel,
      analysisError,
      hasAnalysis,
      lastModel,
      setDraftInput,
      submitAnalysis,
      dismissFeedback,
      startNewAnalysis,
      detachProject,
      loadHydratedProject,
      clearLocalDraftAfterImport,
      applyAnalysisResult,
      updateConfirmedRequirement,
      updateUnclearRequirement,
      updateMissingDecision,
      updateBriefSection,
      resetBriefChanges,
      addDeliverable,
      toggleDeliverable,
      updateDeliverable,
      removeDeliverable,
      addClientQuestion,
      updateClientQuestion,
      removeClientQuestion,
    ]
  );

  return (
    <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>
  );
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) {
    throw new Error("useAnalysis must be used within an AnalysisProvider");
  }
  return ctx;
}
