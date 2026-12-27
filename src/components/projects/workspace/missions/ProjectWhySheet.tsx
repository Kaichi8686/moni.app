"use client";

import { useState } from "react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  /** いま終えたステップ（概要から開いたときは空） */
  stepTitle?: string;
  goal: string;
  /** 確定済みの根っこ。あれば下書きとして入れておく */
  rootText: string;
  /** はじめの道で選んだ人。根っこがなければ書き出しに使う */
  who?: string;
  onSave: (why: string) => Promise<void>;
  onLater: () => void;
};

/**
 * Why（社会に与えたい影響）を聞くシート。
 * 最初のステップを終えて、書く材料ができてから出す。AIは使わず、自分の言葉で書く。
 */
export function ProjectWhySheet({ stepTitle, goal, rootText, who = "", onSave, onLater }: Props) {
  const { tx } = useI18n();
  const initial = rootText || (who ? tx(`${who}の、`, `${who}: `) : "");
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const edited = text.trim() !== initial.trim();

  async function save() {
    const why = text.trim();
    if (!why || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSave(why);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存に失敗しました", "Couldn’t save"));
      setSaving(false);
    }
  }

  return (
    // 書きかけのときは、外側を押しても消えないようにする
    <MissionSheet labelledBy="project-why-title" onClose={onLater} locked={saving || edited}>
      <p className="mt-5 text-[12px] font-bold text-[#E65100]">
        {stepTitle
          ? tx(`「${stepTitle}」をやってみて`, `After “${stepTitle}”`)
          : tx("ここまでやってみて", "Now that you’ve started")}
      </p>
      <h2 id="project-why-title" className="mt-1 text-[22px] font-black leading-snug text-[#202124]">
        {tx("誰の、どんな顔が見たい？", "Whose face do you want to see light up?")}
      </h2>
      {goal ? (
        <p className="mt-2 text-[13px] leading-relaxed text-[#5F6368]">
          {tx(`ゴール：${goal}`, `Goal: ${goal}`)}
        </p>
      ) : null}
      <textarea
        aria-labelledby="project-why-title"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setError("");
        }}
        disabled={saving}
        rows={4}
        placeholder={tx(
          "例：行事を知らなかった子が「楽しかった」って言う顔",
          "e.g. Someone who nearly missed the event saying “that was fun”",
        )}
        className="mt-4 w-full resize-none rounded-2xl border border-orange-200 bg-white px-3.5 py-3 text-base leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100 disabled:opacity-60"
      />
      <p className="mt-2 text-[12px] leading-relaxed text-[#5F6368]">
        {rootText
          ? tx("根っこの文を下書きに入れました。このままでも、直しても大丈夫。", "We filled in your root as a draft. Keep it or change it.")
          : tx("きれいな文じゃなくて大丈夫。あとで直せます。", "It doesn’t need to be polished. You can change it later.")}
        {tx("「社会に与えたい影響」として残ります。", " It’s saved as the impact you want to have.")}
      </p>
      {error ? (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth className="mt-5" disabled={saving || !text.trim() || (!rootText && !edited)} onClick={() => void save()}>
        {saving ? tx("保存中…", "Saving…") : tx("これを残す", "Save this")}
      </DuoButton>
      <button
        type="button"
        disabled={saving}
        onClick={onLater}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60 disabled:opacity-40"
      >
        {tx("あとで書く", "Later")}
      </button>
    </MissionSheet>
  );
}
