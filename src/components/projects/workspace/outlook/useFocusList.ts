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

/** 項目を見分ける色（印と下線だけに使う） */
export const FOCUS_TONE: Record<FocusBucket, string> = {
  now: "bg-[#FF9600]",
  next: "bg-[#1A8CFF]",
  issue: "bg-[#EA4335]",
};

/** 3つの項目の名前 */
export function useFocusBuckets(): { id: FocusBucket; label: string; placeholder: string }[] {
  const { tx } = useI18n();
  return [
    { id: "now", label: tx("いまやる", "Now"), placeholder: tx("いまやることを書く", "Add something to do now") },
    { id: "next", label: tx("これから", "Next"), placeholder: tx("今後やることを書く", "Add something for later") },
    { id: "issue", label: tx("課題", "Problems"), placeholder: tx("いま困っていることを書く", "Add a problem") },
  ];
}
