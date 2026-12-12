"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { ProjectOfficeCanvas } from "@/components/project-office/ProjectOfficeCanvas";
import { ProjectOfficeShop } from "@/components/project-office/ProjectOfficeShop";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { DEFAULT_AVATAR_LOOK } from "@/lib/project-office/avatarLooks";
import { stageForPoints } from "@/lib/project-office/expansion";
import {
  bindOfficePresence,
  subscribeOfficePresence,
  unbindOfficePresence,
  updateOfficePresenceTrack,
} from "@/lib/project-office/presence";
import {
  loadAvatarLook,
  loadProjectOffice,
  purchaseOfficeItem,
} from "@/lib/project-office/store";
import type {
  AvatarLook,
  OfficeItemId,
  OfficePresenceMeta,
  ProjectOfficeState,
} from "@/lib/project-office/types";
import { supabase } from "@/lib/supabase";

const OFFICE_FULLSCREEN_CLASS = "moni-project-office-fullscreen";

type Props = {
  projectId: string;
  userId: string;
  displayName: string;
  open: boolean;
  onClose: () => void;
  onOfficeChange?: (office: ProjectOfficeState) => void;
};

export function ProjectOfficeFullscreen({
  projectId,
  userId,
  displayName,
  open,
  onClose,
  onOfficeChange,
}: Props) {
  const { tx } = useI18n();
  const [office, setOffice] = useState<ProjectOfficeState | null>(null);
  const [look, setLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [peers, setPeers] = useState<OfficePresenceMeta[]>([]);
  const [pos, setPos] = useState({
    x: 3,
    y: 3,
    facing: "down" as OfficePresenceMeta["facing"],
  });
  const [walking, setWalking] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const keys = useRef<Set<string>>(new Set());
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.classList.add(OFFICE_FULLSCREEN_CLASS);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      root.classList.remove(OFFICE_FULLSCREEN_CLASS);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      const [o, a] = await Promise.all([
        loadProjectOffice(supabase, projectId),
        loadAvatarLook(supabase, userId),
      ]);
      if (cancelled) return;
      setOffice(o);
      setLook(a);
      const stage = stageForPoints(o.totalEarned);
      setPos({
        x: Math.min(3, stage.width - 1),
        y: Math.min(3, stage.height - 1),
        facing: "down",
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [open, projectId, userId]);

  useEffect(() => {
    if (!open || !supabase) return;
    const unsub = subscribeOfficePresence(projectId, setPeers);
    void bindOfficePresence({
      client: supabase,
      projectId,
      userId,
      displayName,
      avatarLook: look,
      x: posRef.current.x,
      y: posRef.current.y,
      facing: posRef.current.facing,
      controlling: true,
    });
    return () => {
      unsub();
      void unbindOfficePresence(projectId, userId);
    };
  }, [open, projectId, userId, displayName, look]);

  const syncPresence = useCallback(
    async (next: typeof pos, controlling = true) => {
      await updateOfficePresenceTrack(projectId, {
        userId,
        displayName,
        avatarLook: look,
        x: next.x,
        y: next.y,
        facing: next.facing,
        controlling,
      });
    },
    [projectId, userId, displayName, look],
  );

  useEffect(() => {
    if (!open || !office) return;
    const stage = stageForPoints(office.totalEarned);
    const maxX = stage.width - 1;
    const maxY = stage.height - 1;

    const tick = window.setInterval(() => {
      const k = keys.current;
      let dx = 0;
      let dy = 0;
      if (k.has("ArrowLeft") || k.has("a") || k.has("A")) dx -= 1;
      if (k.has("ArrowRight") || k.has("d") || k.has("D")) dx += 1;
      if (k.has("ArrowUp") || k.has("w") || k.has("W")) dy -= 1;
      if (k.has("ArrowDown") || k.has("s") || k.has("S")) dy += 1;
      if (dx === 0 && dy === 0) {
        setWalking(false);
        return;
      }
      setWalking(true);
      setPos((prev) => {
        const facing: OfficePresenceMeta["facing"] =
          Math.abs(dx) > Math.abs(dy)
            ? dx < 0
              ? "left"
              : "right"
            : dy < 0
              ? "up"
              : "down";
        const next = {
          x: Math.max(0, Math.min(maxX, prev.x + dx)),
          y: Math.max(0, Math.min(maxY, prev.y + dy)),
          facing,
        };
        void syncPresence(next);
        return next;
      });
    }, 140);

    const onKeyDown = (e: KeyboardEvent) => {
      keys.current.add(e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current.delete(e.key);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [open, office, syncPresence]);

  async function handleBuy(itemId: OfficeItemId) {
    setBusy(true);
    try {
      const res = await purchaseOfficeItem(supabase, projectId, itemId);
      if (res.ok) {
        setOffice(res.state);
        onOfficeChange?.(res.state);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open || !mounted) return null;

  const ui = (
    <div className="fixed inset-0 z-[200] bg-[#d9efff]">
      {office ? (
        <ProjectOfficeCanvas
          className="h-full w-full"
          office={office}
          interactive
          peers={peers.filter((p) => p.userId !== userId)}
          self={{
            look,
            x: pos.x,
            y: pos.y,
            facing: pos.facing,
            walking,
            displayName,
            userId,
          }}
          onFloorClick={(tx, ty) => {
            const facing: OfficePresenceMeta["facing"] =
              Math.abs(tx - pos.x) > Math.abs(ty - pos.y)
                ? tx < pos.x
                  ? "left"
                  : "right"
                : ty < pos.y
                  ? "up"
                  : "down";
            const next = { x: tx, y: ty, facing };
            setPos(next);
            setWalking(true);
            window.setTimeout(() => setWalking(false), 280);
            void syncPresence(next);
          }}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-zinc-500">
          {tx("読み込み中…", "Loading…")}
        </div>
      )}

      {/* 左上: 戻る */}
      <button
        type="button"
        onClick={onClose}
        className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/70 bg-white/90 px-3.5 py-2 text-sm font-bold text-zinc-800 shadow-lg backdrop-blur"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {tx("戻る", "Back")}
      </button>

      {/* 右上: ポイント */}
      <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 rounded-full border border-amber-200 bg-[#fff7e8]/95 px-3.5 py-2 text-sm font-bold text-orange-700 shadow-lg backdrop-blur">
        {office ? `${office.points} pt` : "—"}
      </div>

      {shopOpen ? null : (
        <button
          type="button"
          onClick={() => setShopOpen(true)}
          className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 z-50 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden />
          {tx("ショップ", "Shop")}
        </button>
      )}

      {shopOpen ? null : (
        <p className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-40 rounded-full bg-black/40 px-3 py-1.5 text-[11px] text-white">
          {tx(
            "WASD / 矢印 / 床タップで移動",
            "Move with WASD / arrows / tap floor",
          )}
        </p>
      )}

      {shopOpen && office ? (
        <ProjectOfficeShop
          office={office}
          busy={busy}
          onBuy={handleBuy}
          onClose={() => setShopOpen(false)}
        />
      ) : null}
    </div>
  );

  return createPortal(ui, document.body);
}
