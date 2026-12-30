"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Map, Sparkles } from "lucide-react";
import { addDays } from "date-fns";
import { AiChatCopyButton } from "@/components/ai/AiChatCopyButton";
import { AiChatRichText } from "@/components/ai/AiChatRichText";
import { ProjectGoalDetailSheet } from "@/components/projects/workspace/ProjectGoalDetailSheet";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { RoadmapEditRoad } from "@/components/projects/workspace/roadmap/RoadmapEditRoad";
import {
  RoadmapItemSheet,
  type RoadmapItemKind,
  type RoadmapItemValues,
} from "@/components/projects/workspace/roadmap/RoadmapItemSheet";
import { resolveRoadmapMarkId } from "@/components/projects/workspace/roadmap/roadmapPathMarks";
import { persistProjectMotivationAndGoal } from "@/lib/projects/persistProjectBrief";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import {
  isPhaseCompleted,
  partitionNearHorizon,
  resolveWaypointIdsForPersist,
} from "@/lib/roadmap/nearHorizon";
import type { RoadmapPhase } from "@/lib/roadmap/types";
import { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";

/** 開いているシート。中身は開いた時点のもの（読み直しで書きかけが戻らないように） */
type ItemSheet = { kind: RoadmapItemKind; phase: RoadmapPhase | null; number: number };

type DraftMessage = { id: string; role: "user" | "assistant"; content: string };

function parseProposedSteps(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*・]|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length >= 2 && line.length <= 40)
    .slice(0, 5);
}

export function RoadmapMapEditor() {
  const { tx } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    projectId,
    project,
    coachingContext,
    canEdit: workspaceCanEdit,
    reload: workspaceReload,
    saveCoachingContext,
    issues,
  } = useProjectWorkspace();
  const roadmap = useRoadmapProject(projectId);
  const [mode, setMode] = useState<"manual" | "ai">("manual");
  const [sheet, setSheet] = useState<ItemSheet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [aiInput, setAiInput] = useState("");
  const [aiMessages, setAiMessages] = useState<DraftMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [proposed, setProposed] = useState<string[]>([]);
  const [goalDetailOpen, setGoalDetailOpen] = useState(false);
  /** 並べ替えを保存している間だけ、画面を先に動かしておく */
  const [pendingWaypointIds, setPendingWaypointIds] = useState<string[] | null>(null);
  const openedPhaseParamRef = useRef<string | null>(null);

  const projectBrief = useMemo(
    () =>
      resolveProjectBrief({
        coachingContext,
        description: project?.description,
      }),
    [coachingContext, project?.description],
  );
  const projectGoal = projectBrief.projectGoal.trim();
  const problemMotivation = projectBrief.problemMotivation.trim();

  /** 地図編集と概要タブのフェーズ一覧を同じ DB 状態に揃える */
  async function syncReload() {
    await Promise.all([roadmap.reload(), workspaceReload()]);
  }

  const steps = useMemo(
    () => [...roadmap.phases].sort((a, b) => a.order - b.order),
    [roadmap.phases],
  );

  const waypointIds = pendingWaypointIds ?? coachingContext.roadmapWaypointIds;
  const {
    nearSteps: nearPhases,
    waypoints: waypointPhases,
    segments,
    activeSegment,
  } = useMemo(
    () => partitionNearHorizon(steps, waypointIds, coachingContext.waypointReachedSteps),
    [coachingContext.waypointReachedSteps, steps, waypointIds],
  );
  const hasOpenStep = nearPhases.some((step) => !isPhaseCompleted(step.status));
  const canEditPlan = roadmap.canEdit && workspaceCanEdit;

  const overviewHref = `/projects/${projectId}/overview`;

  const phaseIdFromUrl = searchParams.get("phase");
  useEffect(() => {
    // 保存して読み直したときに、もう一度開かないよう1回だけ
    if (!phaseIdFromUrl || !roadmap.canEdit || openedPhaseParamRef.current === phaseIdFromUrl) return;
    const phase = steps.find((step) => step.id === phaseIdFromUrl);
    if (!phase) return;
    openedPhaseParamRef.current = phaseIdFromUrl;
    const waypointAt = waypointPhases.findIndex((waypoint) => waypoint.id === phase.id);
    setSheet(
      waypointAt >= 0
        ? { kind: "waypoint", phase, number: waypointAt + 1 }
        : { kind: "step", phase, number: segments.flat().findIndex((step) => step.id === phase.id) + 1 },
    );
  }, [phaseIdFromUrl, roadmap.canEdit, segments, steps, waypointPhases]);

  const addFromUrl = searchParams.get("add") === "1";
  const roadmapHref = `/projects/${projectId}/roadmap`;

  useEffect(() => {
    if (!roadmap.canEdit || roadmap.loading) return;
    // ?add=1 は作成シートを直接開く（横/下の選択はしない）
    if (addFromUrl) {
      setSheet({ kind: "step", phase: null, number: 0 });
      router.replace(roadmapHref, { scroll: false });
    }
  }, [addFromUrl, roadmap.canEdit, roadmap.loading, roadmapHref, router]);

  function openItem(kind: RoadmapItemKind, id: string, number: number) {
    const phase = steps.find((step) => step.id === id);
    if (phase) setSheet({ kind, phase, number });
  }

  async function createItem(kind: RoadmapItemKind, values: RoadmapItemValues) {
    const start = new Date();
    const id = await roadmap.createPhase({
      ...values,
      icon: kind === "waypoint" ? "flag" : resolveRoadmapMarkId(undefined, nearPhases.length),
      startDate: start.toISOString(),
      endDate: addDays(start, 14).toISOString(),
      status: kind === "step" && !hasOpenStep ? "in_progress" : "planned",
    });
    if (kind === "waypoint") {
      if (!id) throw new Error(tx("中間地点を追加できませんでした", "Couldn’t add waypoint"));
      try {
        await saveCoachingContext({
          roadmapWaypointIds: [...resolveWaypointIdsForPersist(steps, coachingContext.roadmapWaypointIds), id],
        });
      } catch (e) {
        // 中間地点の一覧に入らないと、ただのステップとして残ってしまう
        await roadmap.deletePhase(id).catch(() => undefined);
        throw e;
      }
    }
    await workspaceReload();
  }

  async function updateItem(kind: RoadmapItemKind, phase: RoadmapPhase, values: RoadmapItemValues) {
    await roadmap.updatePhase(phase.id, values);
    const previous = phase.title.trim();
    if (kind === "waypoint" && previous && previous !== values.title) {
      // 概要の「見直す」と同じく、前の文を残す
      await saveCoachingContext({
        waypointHistory: [
          { waypointId: phase.id, title: previous, replacedAt: new Date().toISOString() },
          ...(coachingContext.waypointHistory ?? []),
        ],
      });
    }
    await workspaceReload();
  }

  async function deleteItem(kind: RoadmapItemKind, phase: RoadmapPhase) {
    await roadmap.deletePhase(phase.id);
    if (kind === "waypoint") {
      await saveCoachingContext({
        roadmapWaypointIds: (coachingContext.roadmapWaypointIds ?? []).filter((id) => id !== phase.id),
      });
    }
    await workspaceReload();
  }

  /** 並べ替え。画面は先に動いているので、失敗したら読み直して元に戻す */
  async function reorder(save: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await save();
      await workspaceReload();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("並べ替えを保存できませんでした", "Couldn’t save the new order"));
    } finally {
      setPendingWaypointIds(null);
      setBusy(false);
    }
  }

  function reorderWaypoints(openIds: string[]) {
    const next = [...waypointPhases.slice(0, activeSegment).map((waypoint) => waypoint.id), ...openIds];
    setPendingWaypointIds(next);
    void reorder(() => saveCoachingContext({ roadmapWaypointIds: next }));
  }

  function deleteNoteOf({ kind, phase }: ItemSheet): string | undefined {
    if (!phase) return undefined;
    if (kind === "waypoint") return tx("ステップはそのまま残ります。", "Your steps stay as they are.");
    const missions = issues.filter((issue) => issue.phaseId === phase.id).length;
    const sides = steps.filter((step) => step.sideOf === phase.id).length;
    const notes = [
      missions > 0
        ? tx(
            `つながっているミッション${missions}件は消えず、ステップなしになります。`,
            `Its ${missions} linked missions stay, without a step.`,
          )
        : "",
      sides > 0 ? tx(`横に置いたステップ${sides}個も消えます。`, `${sides} side steps will be deleted too.`) : "",
    ].filter(Boolean);
    return notes.join(" ") || tx("元には戻せません。", "This can’t be undone.");
  }

  async function askAi(event?: FormEvent) {
    event?.preventDefault();
    const text = aiInput.trim();
    if (!text || aiLoading) return;
    const history = [...aiMessages, { id: `u-${Date.now()}`, role: "user" as const, content: text }];
    setAiMessages(history);
    setAiInput("");
    setAiLoading(true);
    setError("");
    try {
      const response = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...history.map(({ role, content }) => ({ role, content })),
            {
              role: "user",
              content:
                "上の相談をもとに、最初に目指す到達状態を提案してください。方法（どうやるか）ではなく「〜な状態になっている」形で。説明は短く、最後に到達状態案だけを「・」で始まる行で1〜3個書いてください。1行は24文字以内にしてください。全行程のロードマップは作らないでください。",
            },
          ],
        }),
      });
      const result = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !result.reply) throw new Error(result.error || tx("AIの提案を取得できませんでした", "Couldn’t get an AI suggestion"));
      setAiMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: "assistant", content: result.reply! }]);
      setProposed(parseProposedSteps(result.reply));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("AIの提案を取得できませんでした", "Couldn’t get an AI suggestion"));
    } finally {
      setAiLoading(false);
    }
  }

  async function adoptProposed() {
    const titles = proposed
      .map((title) => title.trim())
      .filter(Boolean);
    if (!supabase || titles.length === 0 || !roadmap.canEdit) return;
    setBusy(true);
    setError("");
    try {
      const maxOrder = steps.reduce((max, step) => Math.max(max, step.order), -1);
      const start = new Date();
      const rows = titles.map((title, index) => ({
        project_id: projectId,
        title,
        goal: "",
        start_date: start.toISOString(),
        end_date: addDays(start, 14).toISOString(),
        status: !hasOpenStep && index === 0 ? "in_progress" : "planned",
        color: "amber",
        icon: resolveRoadmapMarkId(undefined, maxOrder + 1 + index),
        order: maxOrder + 1 + index,
      }));
      let { error: insertError } = await supabase.from("project_phases").insert(rows);
      if (insertError && /icon/i.test(insertError.message)) {
        ({ error: insertError } = await supabase.from("project_phases").insert(
          rows.map((row) => {
            const { icon, ...rest } = row;
            void icon;
            return rest;
          }),
        ));
      }
      if (insertError) throw new Error(insertError.message);
      await syncReload();
      setProposed([]);
      setMode("manual");
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("ステップを追加できませんでした", "Couldn’t add the step"));
    } finally {
      setBusy(false);
    }
  }

  if (roadmap.loading) {
    return <WorkspacePageSkeleton className="p-6" />;
  }

  const nextWaypoint = waypointPhases[activeSegment];

  return (
    <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-5 px-1 pb-10 pt-1">
      <button
        type="button"
        onClick={() => router.push(overviewHref)}
        className="fixed left-[max(1rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] z-50 inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white/95 text-zinc-800 shadow-sm backdrop-blur-sm transition hover:bg-zinc-50"
        aria-label={tx("戻る", "Back")}
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </button>
      <div className="flex items-start gap-3 pl-[3.25rem]">
        <div className="min-w-0 pt-0.5">
          <div className="flex items-center gap-2">
            <Map className="h-6 w-6 shrink-0 text-orange-500" aria-hidden />
            <h1 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
              {tx("ロードマップを編集", "Edit roadmap")}
            </h1>
          </div>
          <p className="mt-1 text-[13px] text-zinc-500">
            {roadmap.canEdit
              ? steps.length === 0
                ? tx("ゴールと、最初のステップを書こう。", "Write your goal and a first step.")
                : tx("押して直す。つまみで並べ替える。", "Tap to edit. Drag the handle to reorder.")
              : tx("ゴールまでの道のりです。", "The road to your goal.")}
          </p>
        </div>
      </div>

      {roadmap.canEdit ? (
        <button
          type="button"
          onClick={() => setMode((current) => (current === "ai" ? "manual" : "ai"))}
          className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-semibold shadow-sm transition ${
            mode === "ai"
              ? "border-violet-600 bg-violet-600 text-white"
              : "border-violet-200 bg-violet-50 text-violet-800"
          }`}
        >
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
              mode === "ai" ? "bg-white/20" : "bg-violet-600 text-white"
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          {mode === "ai" ? tx("AIを閉じる", "Close AI") : tx("AIで作る", "AI draft")}
        </button>
      ) : null}

      {mode === "ai" ? (
        <section className="rounded-2xl border border-orange-100 bg-orange-50/60 p-3">
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {aiMessages.length === 0 ? (
              <p className="px-1 py-2 text-sm text-zinc-600">
                {tx(
                  "やりたいことを話すと、ステップの案を出します。",
                  "Describe the challenge and I’ll draft arrival states.",
                )}
              </p>
            ) : (
              aiMessages.map((message) =>
                message.role === "assistant" ? (
                  <div key={message.id} className="rounded-xl bg-orange-100/80 px-3 py-2 text-sm leading-relaxed text-zinc-800">
                    <AiChatRichText text={message.content} />
                    <div className="mt-1.5">
                      <AiChatCopyButton text={message.content} className="text-zinc-600" />
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="rounded-xl bg-white px-3 py-2 text-sm leading-relaxed text-zinc-800">
                    <p className="select-text whitespace-pre-wrap">{message.content}</p>
                    <div className="mt-1.5">
                      <AiChatCopyButton text={message.content} className="text-zinc-600" />
                    </div>
                  </div>
                ),
              )
            )}
            {aiLoading ? <p className="text-sm text-zinc-500">{tx("考え中…", "Thinking…")}</p> : null}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(event) => void askAi(event)}>
            <input
              value={aiInput}
              onChange={(event) => setAiInput(event.target.value)}
              placeholder={tx("例: 文化祭でカフェを出したい", "e.g. I want to run a festival cafe")}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-orange-200 bg-white px-3 text-sm outline-none focus:border-orange-400"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiInput.trim()}
              className="min-h-[44px] rounded-xl bg-zinc-900 px-3 text-sm font-semibold text-white disabled:opacity-40"
            >
              {tx("送る", "Send")}
            </button>
          </form>
          {proposed.length > 0 ? (
            <div className="mt-3 space-y-2">
              {proposed.map((title, index) => (
                <input
                  key={`proposal-${index}`}
                  value={title}
                  onChange={(event) =>
                    setProposed((prev) => prev.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-orange-200 bg-white px-3 text-sm"
                />
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => void adoptProposed()}
                className="min-h-[44px] w-full rounded-full bg-orange-500 text-sm font-bold text-white disabled:opacity-40"
              >
                {tx("この案をステップに追加", "Add these as steps")}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <RoadmapEditRoad
        segments={segments}
        waypoints={waypointPhases}
        activeSegment={activeSegment}
        goal={projectGoal}
        canEditSteps={roadmap.canEdit}
        canEditPlan={canEditPlan}
        busy={busy}
        onOpenStep={(id, number) => openItem("step", id, number)}
        onOpenWaypoint={(id, number) => openItem("waypoint", id, number)}
        onOpenGoal={() => setGoalDetailOpen(true)}
        onAddStep={() => setSheet({ kind: "step", phase: null, number: 0 })}
        onAddWaypoint={() => setSheet({ kind: "waypoint", phase: null, number: 0 })}
        onReorderSteps={(ids) => void reorder(() => roadmap.reorderPhases(ids))}
        onReorderWaypoints={reorderWaypoints}
      />

      {error || roadmap.error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error || roadmap.error}</p>
      ) : null}

      <button
        type="button"
        onClick={() => router.push(overviewHref)}
        className="min-h-[52px] w-full rounded-full bg-orange-500 text-base font-bold text-white shadow-sm transition hover:bg-orange-600"
      >
        {tx("この計画で進める", "Continue with this plan")}
      </button>

      {sheet ? (
        <RoadmapItemSheet
          key={`${sheet.kind}-${sheet.phase?.id ?? "new"}`}
          kind={sheet.kind}
          item={sheet.phase}
          number={sheet.number}
          toward={
            sheet.phase && isPhaseCompleted(sheet.phase.status)
              ? null
              : sheet.kind === "step" && nextWaypoint
                ? { kind: "waypoint", title: nextWaypoint.title }
                : projectGoal
                  ? { kind: "goal", title: projectGoal }
                  : null
          }
          deleteNote={deleteNoteOf(sheet)}
          onClose={() => setSheet(null)}
          onSave={(values) =>
            sheet.phase ? updateItem(sheet.kind, sheet.phase, values) : createItem(sheet.kind, values)
          }
          onDelete={
            sheet.phase
              ? () => deleteItem(sheet.kind, sheet.phase!)
              : undefined
          }
        />
      ) : null}

      {project ? (
        <ProjectGoalDetailSheet
          open={goalDetailOpen}
          onClose={() => setGoalDetailOpen(false)}
          projectName={project.name}
          goal={projectGoal}
          problemMotivation={problemMotivation}
          canEdit={workspaceCanEdit}
          onSave={
            workspaceCanEdit
              ? async ({ goal, problemMotivation: motivation }) => {
                  try {
                    await persistProjectMotivationAndGoal({
                      projectId,
                      coachingContext,
                      description: project.description,
                      problemMotivation: motivation,
                      projectGoal: goal,
                    });
                  } catch (e) {
                    if (e instanceof Error && e.message === "BRIEF_INCOMPLETE") {
                      throw new Error(
                        tx(
                          "ゴールを入力してください。",
                          "Please write your goal.",
                        ),
                      );
                    }
                    throw e;
                  }
                  await workspaceReload();
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
