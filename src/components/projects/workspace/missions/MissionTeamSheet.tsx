"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Member } from "@/lib/workspace/types";

/** グループ作成（GroupCreatePicker）と同じ長さ */
const MAX_NAME = 40;

/** チームの名前と入れる人を決める。はじめからミッション名と、やる人全員が入っている */
export function MissionTeamSheet({
  title,
  people,
  uid,
  busy,
  error,
  onClose,
  onCreate,
}: {
  title: string;
  /** このミッションをやる人（自分もふくむ） */
  people: Member[];
  uid: string | null;
  busy: boolean;
  error: string;
  onClose: () => void;
  onCreate: (name: string, memberIds: string[]) => void;
}) {
  const { tx } = useI18n();
  const [name, setName] = useState(() => title.trim().slice(0, MAX_NAME));
  const [excluded, setExcluded] = useState<string[]>([]);
  const others = people.filter((person) => person.id !== uid);
  const me = people.filter((person) => person.id === uid);
  const chosen = [...me, ...others].filter((person) => !excluded.includes(person.id));

  function toggle(id: string) {
    setExcluded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <MissionSheet labelledBy="mission-team-title" onClose={onClose} locked={busy}>
      <h2 id="mission-team-title" className="mt-4 text-[21px] font-black text-[#202124]">
        {tx("チームを作る", "Create a team")}
      </h2>

      <label className="mt-4 block text-[12.5px] text-[#5f6368]" htmlFor="mission-team-name">
        {tx("チーム名", "Team name")}
      </label>
      <input
        id="mission-team-name"
        value={name}
        maxLength={MAX_NAME}
        disabled={busy}
        onChange={(event) => setName(event.target.value)}
        className="w-full border-b-2 border-[#eceef0] bg-transparent pb-2.5 pt-1.5 text-[18px] font-extrabold text-[#202124] caret-[#FF9600] outline-none transition-colors focus:border-[#FF9600]"
      />

      <p className="mt-5 text-[12.5px] text-[#5f6368]">{tx("入れる人", "Members")}</p>
      <ul className="mb-4 mt-1">
        {[...me, ...others].map((person) => {
          const mine = person.id === uid;
          const on = !excluded.includes(person.id);
          return (
            <li key={person.id} className="border-b border-[#eceef0]">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={mine || busy}
                onClick={() => toggle(person.id)}
                className="flex min-h-14 w-full items-center gap-3 text-left enabled:active:opacity-60"
              >
                <MemberAvatarBubble
                  userId={person.id}
                  name={person.name}
                  avatarUrl={person.avatarUrl}
                  size="sm"
                  className="!h-9 !w-9 !shadow-none"
                />
                <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-[#202124]">
                  {person.name}
                  {mine ? (
                    <span className="ml-1.5 text-[12.5px] font-medium text-[#5f6368]">{tx("自分", "You")}</span>
                  ) : null}
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    on ? "border-[#FF9600] bg-[#FF9600] text-white" : "border-[#d5d8dc] text-transparent"
                  } ${mine ? "opacity-40" : ""}`}
                  aria-hidden
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {error ? (
        <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton
        fullWidth
        disabled={busy || !name.trim() || chosen.length < 2}
        onClick={() => onCreate(name.trim(), chosen.map((person) => person.id))}
      >
        {busy
          ? tx("作成中…", "Creating…")
          : chosen.length < 2
            ? tx("入れる人を選んでください", "Select members")
            : tx(`${chosen.length}人で作る`, `Create with ${chosen.length}`)}
      </DuoButton>
    </MissionSheet>
  );
}
