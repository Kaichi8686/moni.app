"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Users } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fetchRecruitmentTeamInfo, RECRUIT_VIBES, type RecruitmentTeamInfo } from "@/lib/projects/recruitmentTeamInfo";
import { supabase } from "@/lib/supabase";

/** 募集詳細の「チームの様子」。名前や顔は出さない。募集ごとに key を付けて使う */
export function RecruitTeamInfo({ recruitmentId, projectId }: { recruitmentId: string; projectId: string }) {
  const { tx } = useI18n();
  const [info, setInfo] = useState<RecruitmentTeamInfo | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void fetchRecruitmentTeamInfo(supabase, { recruitmentId, projectId })
      .then((next) => {
        if (!cancelled) setInfo(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [recruitmentId, projectId]);

  if (!info) return null;
  const vibes = RECRUIT_VIBES.filter((v) => info.vibes.includes(v.key));
  if (!info.memberCount && !info.weeklyDone && vibes.length === 0) return null;

  return (
    <section className="mt-5 rounded-2xl border-2 border-[#eceef0] px-4 py-3.5">
      <h3 className="text-[13px] font-extrabold text-[#202124]">{tx("チームの様子", "About the team")}</h3>
      {info.memberCount ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-[#202124]">
          <Users className="h-4 w-4 shrink-0 text-[#C76F00]" strokeWidth={2.6} aria-hidden />
          {tx(`${info.memberCount}人で活動中`, `Team size: ${info.memberCount}`)}
        </p>
      ) : null}
      {info.weeklyDone ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-[#202124]">
          <CircleCheck className="h-4 w-4 shrink-0 text-[#C76F00]" strokeWidth={2.6} aria-hidden />
          {tx(`この7日間でミッションを${info.weeklyDone}個完了`, `Missions done in the last 7 days: ${info.weeklyDone}`)}
        </p>
      ) : null}
      {vibes.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {vibes.map((v) => (
            <li key={v.key} className="rounded-full bg-[#FFF4E0] px-3 py-1.5 text-[13px] font-bold text-[#8A4A00]">
              {tx(v.ja, v.en)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
