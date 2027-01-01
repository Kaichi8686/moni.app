"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { groupFocusList, mergeFocusList, type FocusMap } from "@/lib/projects/focusList";

/** 「見通し」のリスト。押したらすぐ画面に出し、保存は1つずつ順番に送る（続けて押しても消えないように） */
export function useFocusList() {
  const { coachingContext, saveCoachingContext } = useProjectWorkspace();
  const saved = coachingContext.focusList;
  const [pending, setPending] = useState<FocusMap>({});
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

  return { groups, total: Object.keys(list ?? {}).length, save };
}
