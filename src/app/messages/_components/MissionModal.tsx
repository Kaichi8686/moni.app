"use client";

import { useEffect, useState } from "react";
import { Chips, Field, FIELD_CLASS, FormSheet } from "@/app/messages/_components/FormSheet";
import { useMissionProject } from "@/app/messages/_components/useMissionProject";
import { useMyProjects } from "@/app/messages/_components/useMyProjects";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { profileToSender } from "@/lib/messages/mappers";
import { supabase } from "@/lib/supabase";
import type { TaskCardMetadata } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { suggestGenreFromTitle } from "@/lib/workspace/missionHelpers";
import {
  dueKeyForSize,
  isMissionSize,
  MISSION_SIZES,
  missionDueLabel,
  type MissionSize,
} from "@/lib/workspace/missionSize";
import { listStepTaskGenres, resolveGenreMeta } from "@/lib/workspace/taskGenres";
import type { TaskGenre } from "@/lib/workspace/types";

type Person = { id: string; name: string };
type DueChoice = MissionSize | "date" | "none";

type Props = {
  conversationId: string;
  userId: string;
  /** プロジェクトの会話なら、そのプロジェクトを最初から選ぶ */
  defaultProjectId?: string | null;
  /** プロジェクト側のメールから開いているとき、候補をそのプロジェクトだけにする */
  scopeProjectId?: string | null;
  /** 送信済みのミッション。渡すと、内容を引き継いでミッションタブに入れる画面だけを出す */
  existing?: TaskCardMetadata;
  onClose: () => void;
  /** 保存できなかったらエラー文を返す */
  onSubmit: (metadata: TaskCardMetadata) => Promise<string | null>;
};

/** 前の版のチェックリストは、ミッションの説明に引き継ぐ */
function initialDescription(mission: TaskCardMetadata | undefined): string {
  const items = (mission?.checklist ?? []).map((c) => `・${c.text}${c.done ? "（済）" : ""}`);
  return [mission?.description, ...items].filter(Boolean).join("\n");
}

function initialDue(mission: TaskCardMetadata | undefined): DueChoice {
  if (!mission) return 2;
  if (!mission.due_date) return "none";
  // 送ってから日がたっていたら、大きさではなく、約束した日付のほうを守る
  return isMissionSize(mission.size) && dueKeyForSize(mission.size) === mission.due_date ? mission.size : "date";
}

/**
 * ミッションを送るシート。項目はミッションタブの作成画面とそろえる。
 * ミッションタブにも入れるときは、入れる前に内容・期限・やる人をもう一度たしかめて変えられる。
 */
export function MissionModal({ conversationId, userId, defaultProjectId, scopeProjectId, existing, onClose, onSubmit }: Props) {
  const { tx, locale } = useI18n();
  const projects = useMyProjects(userId, scopeProjectId);
  const [chatMembers, setChatMembers] = useState<Person[]>([]);
  const [confirming, setConfirming] = useState(Boolean(existing));
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(() => initialDescription(existing));
  const [pickedGenre, setPickedGenre] = useState<TaskGenre | null>(existing?.genre ?? null);
  const [assigneeIds, setAssigneeIds] = useState<string[]>((existing?.assignees ?? []).map((a) => a.id));
  const [due, setDue] = useState<DueChoice>(() => initialDue(existing));
  // 前の版は時刻つきの ISO も入っている
  const [dueDate, setDueDate] = useState(() => {
    const value = existing?.due_date ?? "";
    if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return new Date(value).toLocaleDateString("sv-SE");
  });
  const [beginAt, setBeginAt] = useState(existing?.begin_at ?? "");
  const [pickedProject, setPickedProject] = useState(scopeProjectId ?? defaultProjectId ?? "");
  const [pickedStep, setPickedStep] = useState<{ projectId: string; stepId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;
    void (async () => {
      const { data: rows } = await client
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", conversationId);
      const { data: profiles } = await client
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", (rows ?? []).map((r) => r.user_id as string));
      if (cancelled) return;
      setChatMembers(
        (profiles ?? []).map((p) => {
          const s = profileToSender(p);
          return { id: s.id, name: s.displayName };
        }),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  // 送信済みのミッションで候補が1つだけなら、選ぶ手間を省く
  const projectId = pickedProject || (existing && projects?.length === 1 ? projects[0].id : "");
  const project = projects?.find((p) => p.id === projectId);
  const target = useMissionProject(confirming ? projectId : "");
  const stepId = pickedStep?.projectId === projectId ? pickedStep.stepId : (target?.currentStepId ?? "");

  const customGenres = target?.customGenres ?? [];
  const genres = listStepTaskGenres(stepId || null, customGenres, []);
  const genre =
    pickedGenre && genres.includes(pickedGenre) ? pickedGenre : (suggestGenreFromTitle(title, genres) ?? "think");
  const genreName = (g: TaskGenre) => {
    const meta = resolveGenreMeta(g, customGenres);
    return locale === "en" ? meta.en : meta.ja;
  };

  const people = [...(confirming ? (target?.members ?? []) : chatMembers)].sort(
    (a, b) => Number(b.id === userId) - Number(a.id === userId),
  );
  const assignees = people.filter((p) => assigneeIds.includes(p.id));
  const known = [...chatMembers, ...(existing?.assignees ?? [])];
  const leftOut = target
    ? assigneeIds
        .filter((id) => !people.some((p) => p.id === id))
        .map((id) => known.find((p) => p.id === id)?.name)
        .filter(Boolean)
    : [];

  const size = isMissionSize(due) ? due : null;
  const dueKey = size ? dueKeyForSize(size) : due === "date" ? dueDate : "";
  const datesReversed = Boolean(beginAt && dueKey && beginAt > dueKey);
  const filled = title.trim().length > 0 && (due !== "date" || Boolean(dueDate)) && !datesReversed;
  const canSubmit =
    filled &&
    (confirming ? Boolean(project && target) : !projectId || Boolean(project));

  /** into を渡すと、そのプロジェクトのミッションタブにも入れる。なければチャットに送るだけ */
  const send = async (into: typeof project) => {
    setError("");
    setBusy(true);
    const failure = await onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      genre,
      genre_name: genreName(genre),
      // 入れないなら、プロジェクトのメンバーでない人も担当にできる
      assignees: into ? assignees : chatMembers.filter((p) => assigneeIds.includes(p.id)),
      size: size ?? undefined,
      due_date: dueKey || undefined,
      begin_at: beginAt || undefined,
      project_id: into?.id,
      project_name: into?.name,
      phase_id: (into && stepId) || undefined,
      status: "created",
    });
    setBusy(false);
    if (failure) setError(failure);
  };

  const submit = () => {
    if (project && !confirming) {
      setError("");
      setConfirming(true);
    } else {
      void send(project);
    }
  };

  const projectChips = (projects ?? []).map((p) => ({ value: p.id, label: p.name }));

  return (
    <FormSheet
      key={confirming ? "confirm" : "compose"}
      title={confirming ? tx("ミッションタブに追加", "Add to Missions") : tx("ミッション", "Mission")}
      submitLabel={
        existing
          ? tx("この内容で追加する", "Add this mission")
          : confirming
            ? tx("追加して送る", "Add and send")
            : project
              ? tx("次へ", "Next")
              : tx("ミッションを送る", "Send mission")
      }
      canSubmit={canSubmit}
      busy={busy}
      error={error || (datesReversed ? tx("始める日は期限より前にしてください", "Start before the deadline") : "")}
      onBack={confirming && !existing ? () => setConfirming(false) : undefined}
      onClose={onClose}
      onSubmit={submit}
      secondary={
        confirming && !existing
          ? {
              label: tx("ミッションタブに入れずに送る", "Send without adding"),
              disabled: !filled,
              onClick: () => void send(undefined),
            }
          : undefined
      }
    >
      {confirming ? (
        <>
          <p className="text-sm leading-relaxed text-zinc-600">
            {tx(
              "チャットの内容を引き継いでいます。何を、いつまでに、だれがやるかをたしかめて、変えたいところは直してください。",
              "Carried over from the chat. Check what, by when and who, and change anything you like.",
            )}
          </p>
          <Field label={tx("入れる先", "Project")}>
            {projects?.length === 0 ? (
              <p className="text-sm text-zinc-500">
                {tx("参加しているプロジェクトがありません", "You haven't joined any projects")}
              </p>
            ) : (
              <Chips options={projectChips} selected={[projectId]} onToggle={setPickedProject} />
            )}
          </Field>
          {target && target.steps.length > 0 ? (
            <Field label={tx("ステップ", "Step")}>
              <select
                className={FIELD_CLASS}
                value={stepId}
                onChange={(e) => setPickedStep({ projectId, stepId: e.target.value })}
                aria-label={tx("ステップ", "Step")}
              >
                {target.steps.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
                <option value="">{tx("ステップ未設定", "No step")}</option>
              </select>
            </Field>
          ) : null}
        </>
      ) : null}
      <Field label={tx("ミッションの名前", "Mission name")}>
        <input
          className={FIELD_CLASS}
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tx("例：クラスのインスタで告知する", "e.g. Announce it on the class Instagram")}
          aria-label={tx("ミッションの名前", "Mission name")}
        />
      </Field>
      <Field label={tx("説明", "Description")}>
        <textarea
          className={`${FIELD_CLASS} resize-none`}
          rows={3}
          value={description}
          maxLength={1000}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={tx("何をするミッションか（任意）", "What should be done (optional)")}
          aria-label={tx("説明", "Description")}
        />
      </Field>
      <Field label={tx("ジャンル", "Genre")}>
        <Chips
          options={genres.map((g) => ({
            value: g,
            label: genreName(g),
            icon: <MissionGenreTile meta={resolveGenreMeta(g, customGenres)} size="md" />,
          }))}
          selected={[genre]}
          onToggle={setPickedGenre}
        />
      </Field>
      <Field label={tx("だれが", "Who")}>
        <Chips
          options={people.map((m) => ({ value: m.id, label: m.id === userId ? tx("自分", "Me") : m.name }))}
          selected={assigneeIds}
          onToggle={(id) => setAssigneeIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))}
        />
        {leftOut.length > 0 ? (
          <p className="mt-2 text-[13px] text-zinc-600">
            {tx(
              `${leftOut.join("、")}はこのプロジェクトのメンバーではないため、担当から外れます。`,
              `${leftOut.join(", ")} isn't in this project, so they won't be assigned.`,
            )}
          </p>
        ) : assignees.length === 0 ? (
          <p className="mt-2 text-[13px] text-zinc-500">
            {tx("選ばなければ、やれる人が自分で引き受けられます。", "Leave empty and anyone can pick it up.")}
          </p>
        ) : null}
      </Field>
      <Field label={tx("いつまで", "Due")}>
        <Chips
          options={[
            ...MISSION_SIZES.map((s) => ({ value: String(s), label: missionDueLabel(s, tx) })),
            { value: "date", label: tx("日付", "Date") },
            { value: "none", label: tx("決めない", "No date") },
          ]}
          selected={[String(due)]}
          onToggle={(v) => {
            if (v === "date" && !dueDate) setDueDate(dueKey);
            setDue(v === "date" || v === "none" ? v : (Number(v) as MissionSize));
          }}
        />
        {due === "date" ? (
          <input
            type="date"
            className={`${FIELD_CLASS} mt-2`}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label={tx("期限の日付", "Due date")}
          />
        ) : null}
      </Field>
      <Field label={tx("やり始める日（任意）", "Start date (optional)")}>
        <input
          type="date"
          className={FIELD_CLASS}
          value={beginAt}
          onChange={(e) => setBeginAt(e.target.value)}
          aria-label={tx("やり始める日", "Start date")}
        />
      </Field>
      {!confirming ? (
        <Field label={tx("ミッションタブにも入れる", "Also add to Missions")}>
          <Chips
            options={[{ value: "", label: tx("ミッションタブに入れない", "Don't add") }, ...projectChips]}
            selected={[pickedProject]}
            onToggle={setPickedProject}
          />
          <p className="mt-2 text-[13px] text-zinc-500">
            {project
              ? tx("次の画面で、入れる前に内容をたしかめられます。", "You can review it on the next screen.")
              : tx("あとからカードのボタンで入れることもできます。", "You can also add it later from the card.")}
          </p>
        </Field>
      ) : null}
    </FormSheet>
  );
}
