"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Users } from "lucide-react";
import { MissionTeamSheet } from "@/components/projects/workspace/missions/MissionTeamSheet";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { conversationHref, writeMailProjectScope } from "@/lib/messages/mailScope";
import { openProjectCluster } from "@/lib/navigation/projectCluster";
import { supabase } from "@/lib/supabase";
import type { Member } from "@/lib/workspace/types";

type TeamReply = { exists?: boolean; canOpen?: boolean; conversationId?: string; error?: string };
type NewTeam = { name: string; memberIds: string[] };

async function requestTeam(path: string, body?: { issueId: string } & Partial<NewTeam>): Promise<TeamReply> {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  const token = data?.session?.access_token;
  if (!token) return {};
  const res = await fetch(`/api/messages/mission-team${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return (await res.json()) as TeamReply;
}

/** ミッションをやる人のグループチャットを、名前と入れる人を決めて作る。もうあれば開く */
export function MissionTeamButton({
  issueId,
  projectId,
  title,
  people,
  uid,
}: {
  issueId: string;
  projectId: string;
  title: string;
  /** このミッションをやる人（自分もふくむ） */
  people: Member[];
  uid: string | null;
}) {
  const { tx } = useI18n();
  const router = useRouter();
  /** outside は、チームはあるが自分は入っていない */
  const [state, setState] = useState<"checking" | "none" | "open" | "outside">("checking");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void requestTeam(`?issueId=${encodeURIComponent(issueId)}`)
      .catch((): TeamReply => ({}))
      // 確認できなくても押せるようにする（もうあれば、作るときに同じチャットが開く）
      .then((team) => {
        if (!cancelled) setState(!team.exists ? "none" : team.canOpen ? "open" : "outside");
      });
    return () => {
      cancelled = true;
    };
  }, [issueId]);

  async function openTeam(newTeam?: NewTeam) {
    if (busy) return;
    setBusy(true);
    setError("");
    const team = await requestTeam("", { issueId, ...newTeam }).catch((): TeamReply => ({}));
    if (!team.conversationId) {
      setError(team.error ?? tx("チームを開けませんでした。もう一度ためしてください", "Couldn’t open the team. Try again"));
      setBusy(false);
      return;
    }
    writeMailProjectScope(projectId);
    openProjectCluster();
    router.push(conversationHref(team.conversationId, projectId));
  }

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    setError("");
  }, []);

  const alone = state === "none" && people.length < 2;
  const exists = state === "open" || state === "outside";
  const Icon = exists ? MessageCircle : Users;
  const hint = alone
    ? tx("やる人が2人以上になると、チームを作れます", "You can create a team once 2 or more people are on this")
    : state === "outside"
      ? tx("入るには、チームの人に招待リンクを送ってもらってください", "To join, ask someone on the team for an invite link")
      : "";
  return (
    <div className="mt-3.5">
      <button
        type="button"
        disabled={busy || state === "checking" || state === "outside" || alone}
        onClick={() => (state === "open" ? void openTeam() : setSheetOpen(true))}
        className={`${MISSION_BTN_WHITE} min-h-11 w-full gap-2 rounded-2xl px-4 text-[14px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
        {exists ? tx("チームのチャットを開く", "Open team chat") : tx("チームを作る", "Create a team")}
      </button>
      {hint ? <p className="mt-2.5 text-center text-[12.5px] text-[#5f6368]">{hint}</p> : null}
      {error && !sheetOpen ? (
        <p role="alert" className="mt-2.5 text-center text-[12.5px] font-semibold text-[#c5221f]">
          {error}
        </p>
      ) : null}
      {sheetOpen ? (
        <MissionTeamSheet
          title={title}
          people={people}
          uid={uid}
          busy={busy}
          error={error}
          onClose={closeSheet}
          onCreate={(name, memberIds) => void openTeam({ name, memberIds })}
        />
      ) : null}
    </div>
  );
}
