"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Chips, Field, FIELD_CLASS, FormSheet } from "@/app/messages/_components/FormSheet";
import { useMyProjects } from "@/app/messages/_components/useMyProjects";
import type { CollabRequestMetadata } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  userId: string;
  /** プロジェクト側のメールから開いているとき、候補をそのプロジェクトだけにする */
  scopeProjectId?: string | null;
  onClose: () => void;
  onSubmit: (metadata: CollabRequestMetadata) => void;
};

const ROLES = [
  ["企画", "Planning"],
  ["デザイン", "Design"],
  ["開発", "Development"],
  ["動画・写真", "Video & photo"],
  ["文章", "Writing"],
  ["SNS・広報", "Social & PR"],
  ["営業・交渉", "Sales"],
  ["お金の管理", "Finance"],
] as const;
const DURATIONS = [
  ["1日だけ", "One day"],
  ["1週間", "1 week"],
  ["1ヶ月", "1 month"],
  ["3ヶ月", "3 months"],
  ["期間は未定", "Open-ended"],
] as const;
const WEEKLY = [
  ["週1〜2時間", "1–2 h/week"],
  ["週3〜5時間", "3–5 h/week"],
  ["週5時間以上", "5+ h/week"],
] as const;
const REWARDS = [
  ["経験として", "For experience"],
  ["成果に応じて", "Based on results"],
  ["報酬あり", "Paid"],
  ["相談して決める", "To be discussed"],
] as const;

export function CollabRequestModal({ userId, scopeProjectId, onClose, onSubmit }: Props) {
  const { tx } = useI18n();
  const projects = useMyProjects(userId, scopeProjectId);
  const [pickedProject, setPickedProject] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [otherRole, setOtherRole] = useState("");
  const [duration, setDuration] = useState("");
  const [weekly, setWeekly] = useState("");
  const [reward, setReward] = useState("");
  const [replyBy, setReplyBy] = useState("");

  // 未選択のうちは先頭のプロジェクト。"" は「プロジェクトなし」
  const projectId = pickedProject ?? projects?.[0]?.id ?? "";
  const options = (list: ReadonlyArray<readonly [string, string]>) =>
    list.map(([ja, en]) => ({ value: tx(ja, en), label: tx(ja, en) }));
  const single = (current: string, set: (v: string) => void) => (v: string) => set(current === v ? "" : v);
  const allRoles = [...roles, otherRole.trim()].filter(Boolean);

  return (
    <FormSheet
      title={tx("コラボ依頼", "Collab request")}
      submitLabel={tx("依頼を送る", "Send request")}
      canSubmit={projects !== null && title.trim().length > 0 && allRoles.length > 0}
      onClose={onClose}
      onSubmit={() =>
        onSubmit({
          title: title.trim(),
          message: message.trim() || undefined,
          project_id: projectId,
          project_name: projects?.find((p) => p.id === projectId)?.name ?? "",
          skill_needed: allRoles.join(tx("、", ", ")),
          duration,
          weekly_time: weekly || undefined,
          compensation: reward,
          reply_by: replyBy || undefined,
          status: "pending",
        })
      }
    >
      <Field label={tx("お願いしたいこと", "What do you need?")}>
        <input
          className={FIELD_CLASS}
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tx("例：ロゴを一緒に作ってほしい", "e.g. Help me design a logo")}
          aria-label={tx("お願いしたいこと", "What do you need?")}
        />
        <textarea
          className={`${FIELD_CLASS} mt-2 resize-none`}
          rows={3}
          value={message}
          maxLength={400}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={tx("くわしい内容（任意）", "Details (optional)")}
          aria-label={tx("くわしい内容", "Details")}
        />
      </Field>
      <Field label={tx("プロジェクト", "Project")}>
        <Chips
          options={[...(projects ?? []).map((p) => ({ value: p.id, label: p.name })), { value: "", label: tx("プロジェクトなし", "No project") }]}
          selected={projects ? [projectId] : []}
          onToggle={setPickedProject}
        />
        {projectId ? (
          <p className="mt-2 text-[13px] text-zinc-500">
            {tx("相手が承諾すると、このプロジェクトのメンバーになります。", "If they accept, they join this project as a member.")}
          </p>
        ) : null}
      </Field>
      <Field label={tx("任せたい役割（複数可）", "Roles (choose any)")}>
        <Chips
          options={options(ROLES)}
          selected={roles}
          onToggle={(v) => setRoles((r) => (r.includes(v) ? r.filter((x) => x !== v) : [...r, v]))}
        />
        <input
          className={`${FIELD_CLASS} mt-2`}
          value={otherRole}
          maxLength={30}
          onChange={(e) => setOtherRole(e.target.value)}
          placeholder={tx("ほかの役割", "Another role")}
          aria-label={tx("ほかの役割", "Another role")}
        />
      </Field>
      <Field label={tx("期間", "Duration")}>
        <Chips options={options(DURATIONS)} selected={[duration]} onToggle={single(duration, setDuration)} />
      </Field>
      <Field label={tx("かかる時間", "Time needed")}>
        <Chips options={options(WEEKLY)} selected={[weekly]} onToggle={single(weekly, setWeekly)} />
      </Field>
      <Field label={tx("お礼", "In return")}>
        <Chips options={options(REWARDS)} selected={[reward]} onToggle={single(reward, setReward)} />
      </Field>
      <Field label={tx("返事の期限（任意）", "Reply by (optional)")}>
        <input
          type="date"
          className={FIELD_CLASS}
          min={format(new Date(), "yyyy-MM-dd")}
          value={replyBy}
          onChange={(e) => setReplyBy(e.target.value)}
          aria-label={tx("返事の期限", "Reply by")}
        />
      </Field>
    </FormSheet>
  );
}
