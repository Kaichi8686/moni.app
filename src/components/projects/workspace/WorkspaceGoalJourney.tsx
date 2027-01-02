"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { GoalChallengeBoard } from "@/components/projects/workspace/GoalChallengeBoard";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  addGoalChallenge,
  addSubgoal,
  assignGoalChallenge,
  endorseBigGoal,
  isMissingGoalJourneyTable,
  joinSubgoalGroup,
  loadGoalJourney,
  noteGoalChallenge,
  removeSubgoal,
  saveBigGoal,
  setGoalChallengeStatus,
  setGoalJourneyStage,
  setSubgoalLeader,
  type GoalJourneyBundle,
} from "@/lib/projects/goalJourney";
import {
  canOpenSubgoals,
  groupsReady,
  MIN_ENDORSEMENTS_FOR_SUBGOALS,
  stageIndex,
  type GoalJourneyStage,
} from "@/lib/projects/goalJourneyRules";
import { persistProjectMotivationAndGoal } from "@/lib/projects/persistProjectBrief";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { supabase } from "@/lib/supabase";

const STAGE_LABEL: Record<GoalJourneyStage, { ja: string; en: string }> = {
  gather: { ja: "仲間を集める", en: "Gather people" },
  subgoals: { ja: "細かな目標", en: "Smaller goals" },
  groups: { ja: "グループ", en: "Groups" },
  challenges: { ja: "課題", en: "Challenges" },
  active: { ja: "進める", en: "In progress" },
};

export default function WorkspaceGoalJourney() {
  const { tx } = useI18n();
  const { project, projectId, coachingContext, loading, uid, canEdit, isOwner, reload } =
    useProjectWorkspace();
  const [bundle, setBundle] = useState<GoalJourneyBundle | null>(null);
  const [loadError, setLoadError] = useState("");
  const [missingTable, setMissingTable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [goalDraft, setGoalDraft] = useState("");
  const [subgoalDraft, setSubgoalDraft] = useState("");

  const brief = useMemo(
    () => resolveProjectBrief({ coachingContext, description: project?.description }),
    [coachingContext, project?.description],
  );

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoadError(tx("Supabase が未設定です。", "Supabase is not configured."));
      return;
    }
    try {
      const next = await loadGoalJourney(supabase, projectId);
      setBundle(next);
      setMissingTable(false);
      setLoadError("");
      setGoalDraft((current) => current || next.journey?.bigGoal || brief.projectGoal);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (isMissingGoalJourneyTable(message)) {
        setMissingTable(true);
        setLoadError("");
      } else {
        setLoadError(message || tx("読み込めませんでした", "Couldn’t load"));
      }
    }
  }, [brief.projectGoal, projectId, tx]);

  useEffect(() => {
    if (!loading) void refresh();
  }, [loading, refresh]);

  const members = project?.members ?? [];
  const journey = bundle?.journey ?? null;
  const stage = journey?.stage ?? "gather";
  const endorsedIds = (bundle?.endorsements ?? []).map((row) => row.userId);
  const endorsed = Boolean(uid && endorsedIds.includes(uid));
  const myMembership = bundle?.memberships.find((row) => row.userId === uid) ?? null;
  const mySubgoal = bundle?.subgoals.find((row) => row.id === myMembership?.subgoalId) ?? null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setActionError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
    } finally {
      setBusy(false);
    }
  }

  if (loading || (!bundle && !loadError && !missingTable)) {
    return <WorkspacePageSkeleton className="p-6" />;
  }

  if (!project) {
    return <p className="text-sm text-zinc-500">{tx("プロジェクトがありません。", "No project found.")}</p>;
  }

  return (
    <div className="mx-auto max-w-3xl pb-16">
      <Link
        href={`/projects/${projectId}/overview`}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-zinc-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {tx("概要へ戻る", "Back to overview")}
      </Link>

      <h1 className="mt-3 text-xl font-bold tracking-tight text-zinc-950">
        {tx("大きな目標から、仲間と進める", "Move toward a big goal with others")}
      </h1>
      <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
        {tx(
          "大きな目標に賛同した初期メンバーで細かな目標を決め、入りたいグループを自分で選びます。課題はグループで決め、リーダーが割り振ります。",
          "People who share the big goal set smaller goals, pick a group, and the leader assigns challenges.",
        )}
      </p>

      <ol className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(STAGE_LABEL) as GoalJourneyStage[]).map((item) => {
          const active = item === stage;
          const done = stageIndex(item) < stageIndex(stage);
          return (
            <li
              key={item}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                active ? "bg-orange-500 text-white" : done ? "bg-orange-50 text-orange-800" : "bg-zinc-100 text-zinc-500"
              }`}
            >
              {tx(STAGE_LABEL[item].ja, STAGE_LABEL[item].en)}
            </li>
          );
        })}
      </ol>

      {missingTable ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          {tx(
            "この機能用のテーブルがまだありません。Supabase で supabase/apply_project_goal_journey.sql を実行してください。",
            "The tables for this flow are missing. Run supabase/apply_project_goal_journey.sql in Supabase.",
          )}
        </p>
      ) : null}
      {loadError ? <p className="mt-4 text-sm text-rose-700">{loadError}</p> : null}
      {actionError ? <p className="mt-4 text-sm text-rose-700">{actionError}</p> : null}

      {!missingTable && bundle ? (
        <div className="mt-5 space-y-5">
          <section className="rounded-2xl border border-zinc-200 bg-white p-4">
            <h2 className="text-sm font-bold text-zinc-900">{tx("1. 大きな目標", "1. Big goal")}</h2>
            {isOwner ? (
              <>
                <textarea
                  value={goalDraft}
                  onChange={(event) => setGoalDraft(event.target.value)}
                  rows={3}
                  placeholder={tx("例: 文化祭までに、クラス全員が予定を見られるようにする", "e.g. Everyone in class can see the schedule by the festival")}
                  className="mt-2 w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-orange-400"
                />
                <button
                  type="button"
                  disabled={busy || !goalDraft.trim() || !uid}
                  onClick={() =>
                    void run(async () => {
                      if (!supabase || !uid) return;
                      await saveBigGoal(supabase, projectId, goalDraft, uid);
                      if (!brief.projectGoal) {
                        await persistProjectMotivationAndGoal({
                          projectId,
                          coachingContext,
                          description: project.description,
                          problemMotivation: brief.problemMotivation || goalDraft.trim(),
                          projectGoal: goalDraft.trim(),
                        });
                        await reload();
                      }
                    })
                  }
                  className="mt-2 min-h-11 rounded-full bg-orange-500 px-4 text-sm font-bold text-white disabled:opacity-40"
                >
                  {journey?.bigGoal ? tx("大きな目標を更新", "Update big goal") : tx("大きな目標を決める", "Set the big goal")}
                </button>
              </>
            ) : (
              <p className="mt-2 text-[15px] font-semibold leading-relaxed text-zinc-900">
                {journey?.bigGoal || tx("オーナーが大きな目標を書いてから始まります。", "This starts when the owner writes the big goal.")}
              </p>
            )}
          </section>

          {journey?.bigGoal ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h2 className="text-sm font-bold text-zinc-900">{tx("2. 賛同する仲間", "2. People who agree")}</h2>
              <p className="mt-1 text-[13px] text-zinc-600">
                {tx(
                  `賛同 ${endorsedIds.length}人。細かな目標は ${MIN_ENDORSEMENTS_FOR_SUBGOALS}人以上で決めます。`,
                  `${endorsedIds.length} agreed. Smaller goals start at ${MIN_ENDORSEMENTS_FOR_SUBGOALS} people.`,
                )}
              </p>
              <ul className="mt-2 space-y-1">
                {endorsedIds.map((id) => (
                  <li key={id} className="text-[13px] text-zinc-800">
                    {members.find((member) => member.id === id)?.name ?? tx("メンバー", "Member")}
                  </li>
                ))}
              </ul>
              {canEdit && uid && !endorsed ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(async () => {
                    if (!supabase || !uid) return;
                    await endorseBigGoal(supabase, projectId, uid);
                  })}
                  className="mt-3 min-h-11 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white"
                >
                  {tx("この目標に賛同する", "I agree with this goal")}
                </button>
              ) : null}
              {canEdit ? (
                <Link
                  href={`/projects/${projectId}/invite`}
                  className="mt-3 inline-flex min-h-11 items-center text-[13px] font-semibold text-orange-700"
                >
                  {tx("仲間を招待する", "Invite people")}
                </Link>
              ) : null}
              {isOwner && stage === "gather" ? (
                <button
                  type="button"
                  disabled={busy || !canOpenSubgoals(endorsedIds.length)}
                  onClick={() => void run(async () => {
                    if (!supabase) return;
                    await setGoalJourneyStage(supabase, projectId, "subgoals");
                  })}
                  className="mt-3 block min-h-11 rounded-full bg-orange-500 px-4 text-sm font-bold text-white disabled:opacity-40"
                >
                  {tx("人数が集まったので、細かな目標を決める", "Enough people — set smaller goals")}
                </button>
              ) : null}
            </section>
          ) : null}

          {journey && stageIndex(stage) >= stageIndex("subgoals") ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h2 className="text-sm font-bold text-zinc-900">{tx("3. 細かな目標", "3. Smaller goals")}</h2>
              <p className="mt-1 text-[13px] text-zinc-600">
                {tx("賛同した初期メンバーで、大きな目標を分ける細かな目標を出します。", "The first members who agreed propose the smaller goals.")}
              </p>
              <ul className="mt-3 space-y-2">
                {bundle.subgoals.map((subgoal) => (
                  <li key={subgoal.id} className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2">
                    <span className="text-[14px] font-medium text-zinc-900">{subgoal.title}</span>
                    {isOwner && stage === "subgoals" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void run(async () => {
                          if (!supabase) return;
                          await removeSubgoal(supabase, subgoal.id);
                        })}
                        className="text-[12px] font-semibold text-rose-700"
                      >
                        {tx("外す", "Remove")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {endorsed && stage === "subgoals" ? (
                <div className="mt-3 flex gap-2">
                  <input
                    value={subgoalDraft}
                    onChange={(event) => setSubgoalDraft(event.target.value)}
                    placeholder={tx("例: 告知の担当が決まっている", "e.g. Someone owns announcements")}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-200 px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy || !subgoalDraft.trim() || !uid}
                    onClick={() => void run(async () => {
                      if (!supabase || !uid) return;
                      await addSubgoal(supabase, {
                        projectId,
                        title: subgoalDraft,
                        userId: uid,
                        sortOrder: bundle.subgoals.length,
                      });
                      setSubgoalDraft("");
                    })}
                    className="min-h-11 rounded-xl bg-zinc-900 px-3 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    {tx("追加", "Add")}
                  </button>
                </div>
              ) : null}
              {isOwner && stage === "subgoals" ? (
                <button
                  type="button"
                  disabled={busy || bundle.subgoals.length === 0}
                  onClick={() => void run(async () => {
                    if (!supabase) return;
                    await setGoalJourneyStage(supabase, projectId, "groups");
                  })}
                  className="mt-3 min-h-11 rounded-full bg-orange-500 px-4 text-sm font-bold text-white disabled:opacity-40"
                >
                  {tx("この細かな目標でグループを分ける", "Split into groups for these goals")}
                </button>
              ) : null}
            </section>
          ) : null}

          {journey && stageIndex(stage) >= stageIndex("groups") ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-4">
              <h2 className="text-sm font-bold text-zinc-900">{tx("4. 入りたいグループ", "4. Pick a group")}</h2>
              <p className="mt-1 text-[13px] text-zinc-600">
                {tx("細かな目標の数だけグループがあります。自分で入りたい方を選びます。最初に入った人がリーダーです。", "There is one group per smaller goal. Join the one you want. The first person in becomes leader.")}
              </p>
              <div className="mt-3 space-y-3">
                {bundle.subgoals.map((subgoal) => {
                  const groupIds = bundle.memberships.filter((row) => row.subgoalId === subgoal.id).map((row) => row.userId);
                  const mine = myMembership?.subgoalId === subgoal.id;
                  return (
                    <div key={subgoal.id} className={`rounded-xl border px-3 py-3 ${mine ? "border-orange-300 bg-orange-50/60" : "border-zinc-100"}`}>
                      <p className="text-[14px] font-semibold text-zinc-900">{subgoal.title}</p>
                      <p className="mt-1 text-[12px] text-zinc-500">
                        {tx(
                          `リーダー: ${members.find((member) => member.id === subgoal.leaderId)?.name ?? "まだいない"}`,
                          `Leader: ${members.find((member) => member.id === subgoal.leaderId)?.name ?? "none yet"}`,
                        )}
                      </p>
                      <p className="mt-1 text-[12px] text-zinc-600">
                        {groupIds.map((id) => members.find((member) => member.id === id)?.name ?? id).join("、") || tx("まだ誰もいません", "No one yet")}
                      </p>
                      {endorsed && uid && (stage === "groups" || ((stage === "challenges" || stage === "active") && !myMembership)) ? (
                        <button
                          type="button"
                          disabled={busy || mine}
                          onClick={() => void run(async () => {
                            if (!supabase || !uid) return;
                            await joinSubgoalGroup(supabase, { projectId, subgoalId: subgoal.id, userId: uid });
                          })}
                          className="mt-2 min-h-10 rounded-full border border-orange-200 px-3 text-[12px] font-semibold text-orange-800 disabled:opacity-40"
                        >
                          {mine ? tx("このグループにいます", "You’re in this group") : tx("このグループに入る", "Join this group")}
                        </button>
                      ) : null}
                      {isOwner && stage === "groups" && groupIds.length > 0 ? (
                        <label className="mt-2 block text-[12px] text-zinc-600">
                          {tx("リーダーを変える", "Change leader")}
                          <select
                            value={subgoal.leaderId ?? ""}
                            disabled={busy}
                            onChange={(event) => void run(async () => {
                              if (!supabase || !event.target.value) return;
                              await setSubgoalLeader(supabase, subgoal.id, event.target.value);
                            })}
                            className="mt-1 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-2 text-sm"
                          >
                            {groupIds.map((id) => (
                              <option key={id} value={id}>
                                {members.find((member) => member.id === id)?.name ?? id}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {isOwner && stage === "groups" ? (
                <button
                  type="button"
                  disabled={
                    busy ||
                    !groupsReady({
                      subgoalIds: bundle.subgoals.map((row) => row.id),
                      memberships: bundle.memberships,
                      endorsedIds,
                    }).ready
                  }
                  onClick={() => void run(async () => {
                    if (!supabase) return;
                    await setGoalJourneyStage(supabase, projectId, "challenges");
                  })}
                  className="mt-3 min-h-11 rounded-full bg-orange-500 px-4 text-sm font-bold text-white disabled:opacity-40"
                >
                  {tx("グループが決まったので、課題を作る", "Groups are set — write challenges")}
                </button>
              ) : null}
            </section>
          ) : null}

          {journey && stageIndex(stage) >= stageIndex("challenges") && mySubgoal && uid ? (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-zinc-900">
                {tx(`5. 「${mySubgoal.title}」の課題`, `5. Challenges for “${mySubgoal.title}”`)}
              </h2>
              <GoalChallengeBoard
                bigGoal={journey.bigGoal}
                subgoalTitle={mySubgoal.title}
                challenges={bundle.challenges.filter((item) => item.subgoalId === mySubgoal.id)}
                notes={bundle.notes}
                members={members}
                groupMemberIds={bundle.memberships.filter((row) => row.subgoalId === mySubgoal.id).map((row) => row.userId)}
                uid={uid}
                isLeader={mySubgoal.leaderId === uid}
                busy={busy}
                onAdd={async (title, detail) => {
                  await run(async () => {
                    if (!supabase) return;
                    await addGoalChallenge(supabase, {
                      projectId,
                      subgoalId: mySubgoal.id,
                      title,
                      detail,
                      userId: uid,
                    });
                  });
                }}
                onAssign={async (challengeId, assigneeId) => {
                  await run(async () => {
                    if (!supabase) return;
                    await assignGoalChallenge(supabase, challengeId, assigneeId);
                  });
                }}
                onToggleDone={async (challengeId, done) => {
                  await run(async () => {
                    if (!supabase) return;
                    await setGoalChallengeStatus(supabase, challengeId, done ? "done" : "open");
                  });
                }}
                onNote={async (challengeId, note) => {
                  await run(async () => {
                    if (!supabase || !uid) return;
                    await noteGoalChallenge(supabase, { challengeId, userId: uid, note });
                  });
                }}
                onMerge={async (targetId, note) => {
                  await run(async () => {
                    if (!supabase || !uid) return;
                    await noteGoalChallenge(supabase, { challengeId: targetId, userId: uid, note });
                  });
                }}
              />
              {isOwner && stage === "challenges" ? (
                <button
                  type="button"
                  disabled={busy || bundle.challenges.filter((item) => !item.mergedInto).length === 0}
                  onClick={() => void run(async () => {
                    if (!supabase) return;
                    await setGoalJourneyStage(supabase, projectId, "active");
                  })}
                  className="min-h-11 rounded-full bg-orange-500 px-4 text-sm font-bold text-white disabled:opacity-40"
                >
                  {tx("課題が揃ったので、進め始める", "Challenges are ready — start")}
                </button>
              ) : null}
            </section>
          ) : null}

          {journey && stageIndex(stage) >= stageIndex("challenges") && !mySubgoal ? (
            <p className="text-[13px] text-zinc-600">
              {tx("グループに入ると、その細かな目標の課題が見えます。", "Join a group to see challenges for that smaller goal.")}
            </p>
          ) : null}
        </div>
      ) : null}

    </div>
  );
}
