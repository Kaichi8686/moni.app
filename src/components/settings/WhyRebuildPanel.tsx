"use client";

import { useEffect, useState } from "react";
import {
  archiveAndResetWhy,
  loadBestAxisState,
  saveAxisState,
  statementLine,
} from "@/lib/axis-onboarding/storage";
import { canRebuildWhy, postWhyLock, rebuildUnlockAt } from "@/lib/axis-onboarding/whyLock";
import { saveProfileWhyText } from "@/lib/profile/profileData";
import { supabase, supabaseEnabled } from "@/lib/supabase";

export function WhyRebuildPanel() {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [line, setLine] = useState("");
  const [unlockLabel, setUnlockLabel] = useState("");
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const load = (uid: string | null) => {
      setOwnerId(uid);
      const state = loadBestAxisState(uid);
      if (state.why?.status !== "confirmed") {
        setReady(false);
        return;
      }
      setReady(true);
      setLine(statementLine(state.why));
      const ok = canRebuildWhy(state);
      setAllowed(ok);
      const at = rebuildUnlockAt(state);
      setUnlockLabel(at ? at.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" }) : "");
    };
    load(null);
    if (!supabaseEnabled || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => load(data.session?.user?.id ?? null));
  }, []);

  if (!ready) return null;

  if (confirming) {
    return (
      <div className="border-t border-[#E5E7EB] bg-white px-4 py-4 sm:px-6">
        <p className="text-[14px] text-[#1A1A1A]">
          作り直すと、今の一文は履歴に残ります。
        </p>
        <p className="mt-2 text-[12px] text-[#6B7280]">いまの一文: {line}</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="min-h-12 flex-1 rounded-lg border border-[#E5E7EB] text-[13px]"
            onClick={() => setConfirming(false)}
          >
            やめる
          </button>
          <button
            type="button"
            className="min-h-12 flex-1 rounded-lg bg-[#1A1A1A] text-[13px] text-white"
            onClick={async () => {
              const lock = await postWhyLock({ action: "rebuild", ownerKey: ownerId ?? "guest" });
              if (!lock.ok && lock.status === 403) {
                setMessage("まだ作り直せません。");
                setConfirming(false);
                return;
              }
              const state = loadBestAxisState(ownerId);
              const next = archiveAndResetWhy(state);
              saveAxisState(next, ownerId);
              if (supabase && ownerId) {
                void saveProfileWhyText(supabase, ownerId, "").catch(() => undefined);
              }
              setConfirming(false);
              setReady(false);
              setMessage("以前の一文を履歴に残し、根っこからやり直せます。");
            }}
          >
            作り直す
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-[#E5E7EB] px-4 py-4 sm:px-6">
      <p className="text-[12px] text-[#9CA3AF]">根っこ</p>
      {stateArchiveNote()}
      <button
        type="button"
        disabled={!allowed}
        onClick={() => setConfirming(true)}
        className="mt-2 min-h-12 w-full text-left text-[14px] text-[#1A1A1A] disabled:text-[#9CA3AF]"
      >
        作り直す
      </button>
      {!allowed ? (
        <p className="text-[12px] text-[#6B7280]">
          確定から30日経つまで押せません。解禁: {unlockLabel}（日本時間）
        </p>
      ) : null}
      {message ? <p className="mt-1 text-[12px] text-[#6B7280]">{message}</p> : null}
    </div>
  );

  function stateArchiveNote() {
    const state = loadBestAxisState(ownerId);
    if (!state.whyArchive.length) return null;
    return (
      <p className="mt-1 text-[12px] text-[#6B7280]">
        以前の一文: {state.whyArchive[state.whyArchive.length - 1]?.text}
      </p>
    );
  }
}
