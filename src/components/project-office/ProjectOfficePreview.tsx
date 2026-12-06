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
      <div className="flex h-48 items-center justify-center bg-gradient-to-b from-sky-200 to-lime-100 text-sm text-zinc-500 sm:h-56">
        {tx("オフィスを読み込み中…", "Loading office…")}
      </div>
    );
  }

  const stage = stageForPoints(office.totalEarned);
  const progress = progressToNextStage(office.totalEarned);
  const observing = peers.filter((p) => p.controlling || p.userId !== userId);

  return (
    <>
      <button
        type="button"
        onClick={() => setFullscreen(true)}
        className="group relative block w-full overflow-hidden text-left"
        aria-label={tx("オフィスに入る", "Enter office")}
      >
        <div className="relative h-48 w-full bg-gradient-to-b from-sky-200 via-sky-100 to-lime-100 sm:h-56">
          <ProjectOfficeCanvas
            className="pointer-events-none absolute inset-0 h-full w-full"
            office={office}
            interactive={false}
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
      {progress.next ? (
        <div className="border-b border-zinc-100 bg-white px-4 py-2">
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
