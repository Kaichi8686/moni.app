"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { groupFocusList, mergeFocusList, type FocusBucket, type FocusMap } from "@/lib/projects/focusList";

/** 「見通し」のリスト。押したらすぐ画面に出し、保存は1つずつ順番に送る（続けて押しても消えないように） */
export function useFocusList() {
  const { tx } = useI18n();
  const { coachingContext, saveCoachingContext } = useProjectWorkspace();
  const saved = coachingContext.focusList;
  const [pending, setPending] = useState<FocusMap>({});
  const [error, setError] = useState("");
  const queue = useRef<Promise<void>>(Promise.resolve());

  const list = useMemo(() => mergeFocusList(saved, pending), [pending, saved]);
  const groups = useMemo(() => groupFocusList(list), [list]);

  const save = useCallback(
    (patch: FocusMap): Promise<void> => {
      setPending((prev) => ({ ...prev, ...patch }));
      const run = queue.current.then(() => saveCoachingContext({ focusList: patch }));
      queue.current = run.catch(() => undefined);
      // 保存できたら（失敗したら元に戻すために）、仮の表示をはずす。あとから変えた分は残す
      return run.finally(() =>
        setPending((prev) => Object.fromEntries(Object.entries(prev).filter(([id, item]) => patch[id] !== item))),
      );
    },
    [saveCoachingContext],
  );

  /** 保存する。できなかったら error に出して false を返す */
  const commit = useCallback(
    async (patch: FocusMap): Promise<boolean> => {
      setError("");
      try {
        await save(patch);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
        return false;
      }
    },
    [save, tx],
  );

  return { groups, total: Object.keys(list ?? {}).length, commit, error, setError };
}

export type FocusListState = ReturnType<typeof useFocusList>;

/** 項目ごとの色。概要のカード・見通しの画面・詳細の見出しでそろえる */
export const FOCUS_TONE: Record<FocusBucket, { card: string; title: string; line: string }> = {
  now: { card: "border-[#FFC266] bg-[#FFF4DF]", title: "text-[#9A5200]", line: "border-[#F6DDB0]" },
  next: { card: "border-[#A9CDF5] bg-[#EAF4FF]", title: "text-[#1A5A9E]", line: "border-[#CBE0F7]" },
  issue: { card: "border-[#F5B5B5] bg-[#FFEFEF]", title: "text-[#B3261E]", line: "border-[#F6D2D2]" },
};

/** 3つの項目の名前。概要のカードと見通しの画面で同じものを使う */
export function useFocusBuckets(): { id: FocusBucket; label: string; placeholder: string }[] {
  const { tx } = useI18n();
  return [
    { id: "now", label: tx("いまやる", "Now"), placeholder: tx("いまやることを書く", "Add something to do now") },
    { id: "next", label: tx("これから", "Next"), placeholder: tx("今後やることを書く", "Add something for later") },
    { id: "issue", label: tx("課題", "Problems"), placeholder: tx("いま困っていることを書く", "Add a problem") },
  ];
}
