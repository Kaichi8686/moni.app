"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { parseDeadline, type CardAction } from "@/lib/messages/cardActions";
import { formatDeadline } from "@/lib/messages/formatTime";
import type { TaskCardMetadata } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  metadata: TaskCardMetadata;
  onAction: (action: CardAction) => Promise<void>;
  /** まだミッションタブに入っていないとき、入れる画面を開く */
  onAddToProject: () => void;
};

function CheckMark({ on, round }: { on: boolean; round?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center border-2 ${round ? "h-6 w-6 rounded-full" : "h-5 w-5 rounded-md"} ${
        on ? "border-[#FF9600] bg-[#FF9600] text-zinc-950" : "border-zinc-300"
      }`}
    >
      {on ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

export function MissionCard({ metadata, onAction, onAddToProject }: Props) {
  const { locale, tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date());
  const act = async (action: CardAction) => {
    if (busy) return;
    setBusy(true);
    await onAction(action);
    setBusy(false);
  };

  const done = metadata.status === "done";
  const due = parseDeadline(metadata.due_date);
  const overdue = !done && Boolean(due && due < now);
  const checklist = metadata.checklist ?? [];
  const checked = checklist.filter((c) => c.done).length;
  const assignees = metadata.assignees ?? [];

  return (
    <div className="w-[17rem] max-w-full overflow-hidden rounded-[20px] border border-zinc-200 bg-white text-zinc-900">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={tx(`${metadata.title}を完了にする`, `Mark ${metadata.title} as done`)}
        disabled={busy}
        onClick={() => void act({ type: "task_toggle" })}
        className="flex w-full items-start gap-3 px-4 pb-2 pt-3.5 text-left active:bg-zinc-50"
      >
        <CheckMark on={done} round />
        <span
          className={`min-w-0 text-base font-bold leading-6 [overflow-wrap:anywhere] ${done ? "text-zinc-400 line-through" : ""}`}
        >
          {metadata.title}
        </span>
      </button>
      <div className="space-y-1.5 pb-3 pl-[3.25rem] pr-4 text-[13px]">
        {metadata.description ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 [overflow-wrap:anywhere]">
            {metadata.description}
          </p>
        ) : null}
        {metadata.genre_name ? <p className="text-zinc-600">{metadata.genre_name}</p> : null}
        {metadata.begin_at && !done ? (
          <p className="text-zinc-600">
            {formatDeadline(metadata.begin_at, locale)}
            {tx("から", " start")}
          </p>
        ) : null}
        {metadata.due_date ? (
          <p className={overdue ? "font-semibold text-red-600" : "text-zinc-600"}>
            {formatDeadline(metadata.due_date, locale)}
            {tx("まで", "")}
            {overdue ? tx("（期限切れ）", " (overdue)") : ""}
          </p>
        ) : null}
        {assignees.length ? (
          <p className="text-zinc-600">
            {tx("担当", "Assigned to")} {assignees.map((a) => a.name).join(tx("、", ", "))}
          </p>
        ) : null}
        {metadata.priority === "high" && !done ? (
          <p className="font-semibold text-amber-700">{tx("優先度 高い", "High priority")}</p>
        ) : null}
        {done && metadata.done_by_name ? (
          <p className="font-semibold text-emerald-700">
            {tx(`${metadata.done_by_name}が完了しました`, `Done by ${metadata.done_by_name}`)}
          </p>
        ) : null}
      </div>
      {checklist.length ? (
        <div className="border-t border-zinc-100 px-4 py-2">
          <p className="py-1 text-xs tabular-nums text-zinc-400">
            {checked} / {checklist.length}
          </p>
          {checklist.map((item) => (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              aria-checked={item.done}
              disabled={busy}
              onClick={() => void act({ type: "task_check", itemId: item.id })}
              className="flex min-h-10 w-full items-center gap-3 py-1.5 text-left text-sm"
            >
              <CheckMark on={item.done} />
              <span className={`min-w-0 [overflow-wrap:anywhere] ${item.done ? "text-zinc-400 line-through" : ""}`}>
                {item.text}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {!assignees.length && !done ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void act({ type: "task_claim" })}
          className="h-11 w-full border-t border-zinc-100 text-sm font-semibold text-[#B85C00] active:bg-zinc-50 disabled:opacity-50"
        >
          {tx("自分がやる", "I'll do it")}
        </button>
      ) : null}
      {metadata.task_id && metadata.project_id ? (
        <Link
          href={`/projects/${metadata.project_id}/issues?task=${metadata.task_id}`}
          className="flex h-11 items-center justify-center border-t border-zinc-100 px-4 text-sm font-medium text-zinc-600 active:bg-zinc-50"
        >
          <span className="truncate">{metadata.project_name || tx("プロジェクト", "Project")}</span>
          <span className="shrink-0">{tx("のミッションを開く", ": open mission")}</span>
        </Link>
      ) : done ? null : (
        <button
          type="button"
          disabled={busy}
          onClick={onAddToProject}
          className="h-11 w-full border-t border-zinc-100 text-sm font-semibold text-[#B85C00] active:bg-zinc-50 disabled:opacity-50"
        >
          {tx("ミッションタブに追加", "Add to Missions")}
        </button>
      )}
    </div>
  );
}
