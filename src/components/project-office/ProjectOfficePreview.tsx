"use client";

import { useEffect, useState } from "react";
import { ProjectOfficeCanvas } from "@/components/project-office/ProjectOfficeCanvas";
import { ProjectOfficeFullscreen } from "@/components/project-office/ProjectOfficeFullscreen";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { DEFAULT_AVATAR_LOOK } from "@/lib/project-office/avatarLooks";
import { progressToNextStage, stageForPoints } from "@/lib/project-office/expansion";
import {
  bindOfficePresence,
  subscribeOfficePresence,
  unbindOfficePresence,
} from "@/lib/project-office/presence";
import { loadAvatarLook, loadProjectOffice } from "@/lib/project-office/store";
import type { AvatarLook, OfficePresenceMeta, ProjectOfficeState } from "@/lib/project-office/types";
import { supabase } from "@/lib/supabase";

type Props = {
  projectId: string;
  userId: string | null;
  displayName: string;
};

export function ProjectOfficePreview({ projectId, userId, displayName }: Props) {
  const { tx } = useI18n();
  const [office, setOffice] = useState<ProjectOfficeState | null>(null);
  const [look, setLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [peers, setPeers] = useState<OfficePresenceMeta[]>([]);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const o = await loadProjectOffice(supabase, projectId);
      if (!cancelled) setOffice(o);
      if (userId) {
        const a = await loadAvatarLook(supabase, userId);
        if (!cancelled) setLook(a);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, userId]);

  useEffect(() => {
    if (!userId || !supabase || fullscreen) return;
    const unsub = subscribeOfficePresence(projectId, setPeers);
    void bindOfficePresence({
      client: supabase,
      projectId,
      userId,
      displayName,
      avatarLook: look,
      x: 2,
      y: 2,
      facing: "down",
      controlling: false,
    });
    return () => {
      unsub();
      void unbindOfficePresence(projectId, userId);
    };
  }, [projectId, userId, displayName, look, fullscreen]);

  if (!office) {
    return (
      <div className="px-4 pt-4 sm:px-5 md:px-6">
        <div className="mx-auto flex aspect-[16/10] max-w-3xl items-center justify-center rounded-2xl bg-[#3f4a45] text-sm text-white/70 sm:aspect-[2/1]">
          {tx("オフィスを読み込み中…", "Loading office…")}
        </div>
      </div>
    );
  }

  const stage = stageForPoints(office.totalEarned);
  const progress = progressToNextStage(office.totalEarned);
  const observing = peers.filter((p) => p.controlling || p.userId !== userId);

  return (
    <>
      <div className="px-4 pt-4 sm:px-5 md:px-6">
        <button
          type="button"
          onClick={() => setFullscreen(true)}
          className="group relative mx-auto block w-full max-w-3xl overflow-hidden rounded-2xl text-left shadow-sm ring-1 ring-black/5 transition duration-200 ease-out hover:shadow-md"
          aria-label={tx("オフィスに入る", "Enter office")}
        >
          <div className="relative aspect-[16/10] w-full bg-[#3f4a45] sm:aspect-[2/1]">
            <ProjectOfficeCanvas
              className="pointer-events-none absolute inset-0 h-full w-full"
              office={office}
              interactive={false}
              view="security"
              peers={observing}
              self={
                userId
                  ? {
                      look,
                      x: 3,
                      y: 3,
                      facing: "down",
                      walking: false,
                      displayName,
                      userId,
                    }
                  : null
              }
            />
            {/* 監視カメラのレンズのように四隅を少し暗くする */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(0,0,0,0.38)_100%)]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/35 to-transparent px-4 py-3">
              <p className="text-sm font-bold text-white drop-shadow">
                {tx(stage.nameJa, stage.nameEn)}
              </p>
              <p className="text-[11px] text-white/90">
                {tx("タップしてオフィスに入る（観察のみのプレビュー）", "Tap to enter the office (preview is observe-only)")}
              </p>
            </div>
            <div className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-orange-700 shadow">
              {office.points} pt
            </div>
          </div>
        </button>
      </div>
      {progress.next ? (
        <div className="bg-white px-4 pt-2.5 sm:px-5 md:px-6">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <p className="shrink-0 text-[11px] font-medium text-zinc-500">
              {tx(`次: ${progress.next.nameJa}`, `Next: ${progress.next.nameEn}`)}
            </p>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-orange-400 transition-[width]"
                style={{ width: `${Math.round(progress.ratio * 100)}%` }}
              />
            </div>
            <p className="shrink-0 text-[11px] tabular-nums text-zinc-500">
              {progress.remaining} pt
            </p>
          </div>
        </div>
      ) : null}

      {userId ? (
        <ProjectOfficeFullscreen
          projectId={projectId}
          userId={userId}
          displayName={displayName}
          open={fullscreen}
          onClose={() => setFullscreen(false)}
          onOfficeChange={setOffice}
        />
      ) : null}
    </>
  );
}
