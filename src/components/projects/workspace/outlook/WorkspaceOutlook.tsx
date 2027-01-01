"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useStepFlow } from "@/components/projects/workspace/missions/useStepFlow";
import {
  ChallengeSheet,
  type ChallengeDraft,
  type WhenOption,
} from "@/components/projects/workspace/outlook/ChallengeSheet";
import { useOutlook } from "@/components/projects/workspace/outlook/useOutlook";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { CHALLENGE_LIMIT, type LaterChallenge } from "@/lib/projects/laterChallenges";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { closeWorkspacePanel } from "@/lib/workspace/closeWorkspacePanel";
import { isIssueSubmitted } from "@/lib/workspace/issueWork";
import { dueLabel, isMissionDoing, otherOwnerId, sortDoingMissions, sortTodoMissions } from "@/lib/workspace/missionHelpers";

const NOW_MAX = 3;
const ROW = "flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left";
const SMALL_BTN = `${MISSION_BTN_WHITE} min-h-11 rounded-xl px-3.5 text-[13px] shadow-[0_3px_0_#e3e5e8] enabled:active:translate-y-[3px]`;

/**
 * 見通し。「いまやること」と「あとで向き合う課題」を分けて1画面で見る。
 * あとの課題には「いつ向き合うか」を決めておき、そのときが来たら上に出す。
 */
export default function WorkspaceOutlook() {
  const { tx } = useI18n();
  const router = useRouter();
  const { project, projectId, issues, uid, loading, canEdit, coachingContext, saveCoachingContext } =
    useProjectWorkspace();
  const roadmap = useRoadmapProject(projectId);
  const flow = useStepFlow({ roadmap });
  const { journey, groups, phaseName, whenLabel } = useOutlook();
  /** 開いているシート。new = 新しく足す */
  const [sheet, setSheet] = useState<"new" | LaterChallenge | null>(null);
  const [solvedOpen, setSolvedOpen] = useState(false);
  const [error, setError] = useState("");

  if (loading && project?.id !== projectId) return <WorkspacePageSkeleton className="p-6" />;
  if (!project) {
    return <p className="p-6 text-sm text-[#5f6368]">{tx("プロジェクトがありません。", "No project found.")}</p>;
  }

  const currentNode = journey.nodes.find((node) => node.phase.id === journey.currentStepId) ?? null;
  const memberIds = new Set(project.members.map((member) => member.id));
  /** 自分の担当と、まだだれの担当でもないもの（ミッションタブと同じ） */
  const available = issues.filter(
    (issue) => issue.status !== "cancelled" && !isIssueSubmitted(issue) && !otherOwnerId(issue, uid, memberIds),
  );
  const doing = sortDoingMissions(available.filter(isMissionDoing), uid);
  const upNext = currentNode
    ? sortTodoMissions(available.filter((issue) => !isMissionDoing(issue) && issue.phaseId === currentNode.phase.id))[0]
    : undefined;
  const nowMissions = doing.length > 0 ? doing.slice(0, NOW_MAX) : upNext ? [upNext] : [];
  const stepHasMissions = Boolean(
    currentNode && issues.some((issue) => issue.phaseId === currentNode.phase.id && issue.status !== "cancelled"),
  );

  const aheadNodes = journey.nodes.filter(
    (node) => node.kind !== "side" && node.phase.id !== journey.currentStepId && !isPhaseCompleted(node.phase.status),
  );
  function optionsFor(challenge: LaterChallenge | null): WhenOption[] {
    const keepsNext = challenge?.status === "later" && challenge.when.kind === "nextStep" && !isReached(challenge);
    // 次のステップがもう決まっているなら、そのステップを選べば足りる
    const needsNext = keepsNext || !aheadNodes.some((node) => node.kind === "step");
    return [
      ...(needsNext
        ? [
            {
              key: "nextStep",
              label: whenLabel({ kind: "nextStep", fromStepId: null }),
              when: keepsNext ? challenge.when : ({ kind: "nextStep", fromStepId: journey.currentStepId } as const),
            },
          ]
        : []),
      ...aheadNodes.map((node) => ({
        key: node.phase.id,
        label: `${phaseName(node.phase.id)} ・ ${node.phase.title}`,
        when: { kind: "phase", phaseId: node.phase.id } as const,
      })),
    ];
  }

  function isReached(challenge: LaterChallenge): boolean {
    return challenge.status === "facing" || groups.due.some((item) => item.id === challenge.id);
  }

  async function save(challenge: LaterChallenge) {
    await saveCoachingContext({
      laterChallenges: { [challenge.id]: { ...challenge, updatedAt: new Date().toISOString() } },
    });
  }

  async function saveDraft(draft: ChallengeDraft) {
    const now = new Date().toISOString();
    if (sheet === "new") {
      if (Object.keys(coachingContext.laterChallenges ?? {}).length >= CHALLENGE_LIMIT) {
        throw new Error(
          tx(`置ける課題は${CHALLENGE_LIMIT}個までです。解決したものを消してね`, `You can keep up to ${CHALLENGE_LIMIT}`),
        );
      }
      await save({
        id: crypto.randomUUID(),
        title: draft.title,
        note: draft.note,
        when: draft.when ?? { kind: "undecided" },
        status: "later",
        createdAt: now,
        updatedAt: now,
      });
      return;
    }
    if (!sheet) return;
    await save({
      ...sheet,
      title: draft.title,
      note: draft.note,
      // いつかを選び直したら、あとにまわす
      ...(draft.when ? { when: draft.when, status: "later" as const } : {}),
    });
  }

  /** 失敗を画面に出す（シートの外のボタン用） */
  async function attempt(action: () => Promise<void>) {
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
    }
  }

  /** いまのステップのミッションに、小さく分ける。分け終わったら「いま」に移す */
  function face(challenge: LaterChallenge) {
    setError("");
    flow.openPlan(journey.currentStepId, {
      splitTitle: challenge.title,
      onPlanned: (ids) =>
        void attempt(() =>
          save({ ...challenge, status: "facing", missionIds: [...(challenge.missionIds ?? []), ...ids] }),
        ),
    });
  }

  function missionProgress(challenge: LaterChallenge) {
    const ids = new Set(challenge.missionIds);
    const missions = issues.filter((issue) => ids.has(issue.id) && issue.status !== "cancelled");
    return { done: missions.filter((issue) => isIssueSubmitted(issue)).length, total: missions.length };
  }

  function goBack() {
    if (new URLSearchParams(window.location.search).get("from") === "issues") {
      router.replace(`/projects/${projectId}/issues`);
      return;
    }
    closeWorkspacePanel(router, projectId);
  }

  const hasWaiting = groups.due.length + groups.later.length > 0;

  return (
    <>
      <div className="mx-auto w-full max-w-xl px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <header className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goBack}
            className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#202124] hover:bg-[#f1f3f4] active:scale-95"
            aria-label={tx("戻る", "Back")}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
          <div className="min-w-0">
            <h1 className="text-[19px] font-black leading-snug text-[#202124]">{tx("見通し", "Outlook")}</h1>
            <p className="truncate text-[12px] text-[#5f6368]">{project.name}</p>
          </div>
        </header>
        {error ? (
          <p className="pt-3 text-[13px] font-bold text-[#d93025]" role="alert">
            {error}
          </p>
        ) : null}

        {groups.due.length > 0 ? (
          <section className="mt-5">
            <h2 className="text-[15px] font-extrabold text-[#202124]">{tx("向き合うときが来たよ", "Time to face these")}</h2>
            <ul className="mt-2.5 flex flex-col gap-2.5">
              {groups.due.map((challenge) => (
                <li key={challenge.id} className="rounded-[20px] border border-[#FFC266] bg-[#FFF3E0] px-4 pb-4 pt-3.5">
                  <p className="text-[16px] font-extrabold leading-[1.45] text-[#202124]">{challenge.title}</p>
                  {challenge.note ? (
                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#5f6368]">{challenge.note}</p>
                  ) : null}
                  {canEdit ? (
                    <div className="mt-3 flex items-stretch gap-2">
                      <DuoButton className="flex-1 !px-3 !text-[15px]" onClick={() => face(challenge)}>
                        {tx("いま向き合う", "Face it now")}
                      </DuoButton>
                      <button
                        type="button"
                        onClick={() => setSheet(challenge)}
                        className={`${MISSION_BTN_WHITE} rounded-2xl px-4 text-[14px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
                      >
                        {tx("まだあと", "Not yet")}
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-6">
          <h2 className="text-[15px] font-extrabold text-[#202124]">{tx("いまやること", "Do now")}</h2>
          {currentNode ? (
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#5f6368]">
              <b className="mr-1.5 text-[#C76F00]">{phaseName(currentNode.phase.id)}</b>
              {currentNode.phase.title}
            </p>
          ) : null}
          <ul className="mt-1">
            {nowMissions.map((issue) => (
              <li key={issue.id} className="border-b border-[#eceef0]">
                <Link
                  href={`/projects/${projectId}/issues?task=${encodeURIComponent(issue.id)}`}
                  className={`${ROW} active:opacity-60`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">{issue.title}</span>
                    <span className="mt-0.5 block text-[12.5px] text-[#5f6368]">
                      {[
                        isMissionDoing(issue) ? tx("いまやってる", "Doing now") : tx("次にやること", "Up next"),
                        dueLabel(issue.dueDate, tx)?.text,
                      ]
                        .filter(Boolean)
                        .join(" ・ ")}
                    </span>
                  </span>
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                </Link>
              </li>
            ))}
            {groups.facing.map((challenge) => {
              const { done, total } = missionProgress(challenge);
              const cleared = total > 0 && done === total;
              return (
                <li key={challenge.id} className="flex items-center gap-2 border-b border-[#eceef0]">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setSheet(challenge)}
                    className={`${ROW} min-w-0 flex-1 enabled:active:opacity-60`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">
                        {challenge.title}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-[#5f6368]">
                        {[
                          tx("向き合っている課題", "Facing this challenge"),
                          total > 0 ? tx(`ミッション ${done}/${total}`, `${done}/${total} missions`) : "",
                        ]
                          .filter(Boolean)
                          .join(" ・ ")}
                      </span>
                    </span>
                    {canEdit && !cleared ? (
                      <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                    ) : null}
                  </button>
                  {canEdit && cleared ? (
                    <button
                      type="button"
                      onClick={() => void attempt(() => save({ ...challenge, status: "solved" }))}
                      className={`${SMALL_BTN} shrink-0`}
                    >
                      {tx("解決した", "Solved")}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {!currentNode ? (
            <div className="pt-2">
              <p className="text-[13px] text-[#5f6368]">{tx("いまのステップが、まだ決まっていません", "No current step yet")}</p>
              {flow.canAdvance ? (
                <button type="button" onClick={flow.openNextStep} className={`${SMALL_BTN} mt-2.5`}>
                  {tx("次のステップを決める", "Decide the next step")}
                </button>
              ) : null}
            </div>
          ) : !stepHasMissions && canEdit ? (
            <button type="button" onClick={() => flow.openPlan(currentNode.phase.id)} className={`${SMALL_BTN} mt-3`}>
              {tx("このステップのミッションを決める", "Plan missions for this step")}
            </button>
          ) : (
            <Link
              href={`/projects/${projectId}/issues?phase=${encodeURIComponent(currentNode.phase.id)}`}
              className="flex min-h-12 items-center justify-between gap-2 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
            >
              {doing.length > NOW_MAX
                ? tx(`ほかに${doing.length - NOW_MAX}つやってる。ミッションを見る`, `${doing.length - NOW_MAX} more in progress. See missions`)
                : tx("ミッションを見る", "See missions")}
              <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
            </Link>
          )}
        </section>

        <section className="mt-6">
          <div className="flex min-h-11 items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold text-[#202124]">
              {tx("あとで向き合う課題", "For later")}
              {groups.later.length > 0 ? (
                <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368]">{groups.later.length}</span>
              ) : null}
            </h2>
            {canEdit && hasWaiting ? (
              <button type="button" onClick={() => setSheet("new")} className={`${SMALL_BTN} shrink-0`}>
                <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
                {tx("置いておく", "Add")}
              </button>
            ) : null}
          </div>
          {groups.later.length > 0 ? (
            <>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5f6368]">
                {tx("いまは忘れて大丈夫。決めたときが来たら知らせるよ", "Forget these for now. We’ll show them when it’s time")}
              </p>
              <ul className="mt-1">
                {groups.later.map((challenge) => (
                  <li key={challenge.id} className="border-b border-[#eceef0]">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setSheet(challenge)}
                      className={`${ROW} enabled:active:opacity-60`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">
                          {challenge.title}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] font-semibold text-[#C76F00]">
                          {whenLabel(challenge.when)}
                        </span>
                        {challenge.note ? (
                          <span className="mt-0.5 line-clamp-2 text-[12.5px] text-[#5f6368]">{challenge.note}</span>
                        ) : null}
                      </span>
                      {canEdit ? (
                        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : !hasWaiting ? (
            <div className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-5 pt-4">
              <p className="text-[16px] font-extrabold leading-[1.45] text-[#202124]">
                {tx("大きすぎる課題は、ここに置いておこう", "Put challenges that are too big for now here")}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5f6368]">
                {tx(
                  "いつ向き合うかを決めておけば、いまは忘れて大丈夫。そのときが来たら、概要とミッションで知らせるよ",
                  "Decide when to face each one, then forget it. It comes back on Overview and Missions when it’s time",
                )}
              </p>
              {canEdit ? (
                <DuoButton fullWidth className="mt-4" onClick={() => setSheet("new")}>
                  {tx("課題を置く", "Add a challenge")}
                </DuoButton>
              ) : null}
            </div>
          ) : null}
        </section>

        {groups.solved.length > 0 ? (
          <section className="mt-3">
            <button
              type="button"
              onClick={() => setSolvedOpen((open) => !open)}
              aria-expanded={solvedOpen}
              className="flex min-h-12 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-[#5f6368]"
            >
              {tx(`解決した課題 ${groups.solved.length}つ`, `${groups.solved.length} solved`)}
              <ChevronDown
                className={`h-[18px] w-[18px] text-[#80868b] transition-transform ${solvedOpen ? "rotate-180" : ""}`}
                strokeWidth={2}
                aria-hidden
              />
            </button>
            {solvedOpen ? (
              <ul>
                {groups.solved.map((challenge) => (
                  <li key={challenge.id} className="flex min-h-12 items-center gap-3 border-b border-[#eceef0] py-2">
                    <span className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#FFE0A8] text-[#9A5B1F]">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-[14.5px] font-semibold leading-snug text-[#5f6368]">
                      {challenge.title}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void attempt(() => save({ ...challenge, status: "facing" }))}
                        className="min-h-11 shrink-0 px-2 text-[13px] font-semibold text-[#C76F00] active:opacity-60"
                      >
                        {tx("もどす", "Reopen")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>

      {sheet ? (
        <ChallengeSheet
          key={sheet === "new" ? "new" : sheet.id}
          challenge={sheet === "new" ? null : sheet}
          reached={sheet !== "new" && isReached(sheet)}
          options={optionsFor(sheet === "new" ? null : sheet)}
          onClose={() => setSheet(null)}
          onSave={saveDraft}
          onSolve={async () => {
            if (sheet !== "new") await save({ ...sheet, status: "solved" });
          }}
          onDelete={async () => {
            if (sheet !== "new") await saveCoachingContext({ laterChallenges: { [sheet.id]: null } });
          }}
        />
      ) : null}
      {flow.element}
    </>
  );
}
