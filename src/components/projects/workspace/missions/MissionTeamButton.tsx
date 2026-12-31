"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Users } from "lucide-react";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { conversationHref, writeMailProjectScope } from "@/lib/messages/mailScope";
import { openProjectCluster } from "@/lib/navigation/projectCluster";
import { supabase } from "@/lib/supabase";

type TeamReply = { exists?: boolean; conversationId?: string; error?: string };

async function requestTeam(issueId: string, method: "GET" | "POST"): Promise<TeamReply> {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  const token = data?.session?.access_token;
  if (!token) return {};
  const create = method === "POST";
  const res = await fetch(`/api/messages/mission-team${create ? "" : `?issueId=${encodeURIComponent(issueId)}`}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(create ? { "Content-Type": "application/json" } : {}) },
    ...(create ? { body: JSON.stringify({ issueId }) } : {}),
  });
  return (await res.json()) as TeamReply;
}

/** ミッションをやる人だけのグループチャットを作る。もうあれば開く */
export function MissionTeamButton({
  issueId,
  projectId,
  peopleCount,
}: {
  issueId: string;
  projectId: string;
  /** このミッションをやる人の数（自分もふくむ） */
  peopleCount: number;
}) {
  const { tx } = useI18n();
  const router = useRouter();
  /** null は確認中 */
  const [exists, setExists] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void requestTeam(issueId, "GET")
      .catch((): TeamReply => ({}))
      // 確認できなくても押せるようにする（もうあれば、押したときに同じチャットが開く）
      .then((team) => {
        if (!cancelled) setExists(team.exists ?? false);
      });
    return () => {
      cancelled = true;
    };
  }, [issueId]);

  async function openTeam() {
    if (busy) return;
    setBusy(true);
    setError("");
    const team = await requestTeam(issueId, "POST").catch((): TeamReply => ({}));
    if (!team.conversationId) {
      setError(team.error ?? tx("チームを開けませんでした。もう一度ためしてください", "Couldn’t open the team. Try again"));
      setBusy(false);
      return;
    }
    writeMailProjectScope(projectId);
    openProjectCluster();
    router.push(conversationHref(team.conversationId, projectId));
  }

  const alone = exists === false && peopleCount < 2;
  const Icon = exists ? MessageCircle : Users;
  return (
    <div className="mt-3.5">
      <button
        type="button"
        disabled={busy || exists === null || alone}
        onClick={() => void openTeam()}
        className={`${MISSION_BTN_WHITE} min-h-11 w-full gap-2 rounded-2xl px-4 text-[14px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
        {exists
          ? tx("チームのチャットを開く", "Open team chat")
          : alone
            ? tx("チームを作る", "Create a team")
            : tx(`${peopleCount}人でチームを作る`, `Create a team of ${peopleCount}`)}
      </button>
      {alone ? (
        <p className="mt-2.5 text-center text-[12.5px] text-[#5f6368]">
          {tx("やる人が2人以上になると、チームを作れます", "You can create a team once 2 or more people are on this")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2.5 text-center text-[12.5px] font-semibold text-[#c5221f]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
