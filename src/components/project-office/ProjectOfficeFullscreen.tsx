"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { ProjectOfficeCanvas } from "@/components/project-office/ProjectOfficeCanvas";
import { ProjectOfficeShop } from "@/components/project-office/ProjectOfficeShop";
import { WalkStick } from "@/components/project-office/WalkStick";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { DEFAULT_AVATAR_LOOK } from "@/lib/project-office/avatarLooks";
import { stageForPoints } from "@/lib/project-office/expansion";
import { OfficePlayer } from "@/lib/project-office/officePlayer";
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
const PRESENCE_INTERVAL_MS = 200;

/** キーの位置ごとの [前, 右]。日本語入力中でも効くよう、文字ではなくキーの位置で見る */
const KEY_MOVES: Record<string, readonly [forward: number, right: number]> = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyA: [0, -1],
  ArrowLeft: [0, -1],
  KeyD: [0, 1],
  ArrowRight: [0, 1],
};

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
  const [player] = useState(() => new OfficePlayer());
  /** 一度でも操作したら、説明を消す */
  const [moved, setMoved] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const others = useMemo(() => peers.filter((p) => p.userId !== userId), [peers, userId]);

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
      player.enter(stageForPoints(o.totalEarned), o.placedItems);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, player, projectId, userId]);

  useEffect(() => {
    if (!open || !supabase) return;
    const unsub = subscribeOfficePresence(projectId, setPeers);
    void bindOfficePresence({
      client: supabase,
      projectId,
      userId,
      displayName,
      avatarLook: look,
      ...player.presence(),
      controlling: true,
    });
    return () => {
      unsub();
      void unbindOfficePresence(projectId, userId);
    };
  }, [open, player, projectId, userId, displayName, look]);

  // 歩いているあいだ、ほかの人に自分の位置を知らせる
  useEffect(() => {
    if (!open) return;
    let sent = "";
    const timer = window.setInterval(() => {
      const at = player.presence();
      const key = `${at.x},${at.y},${at.facing}`;
      if (key === sent) return;
      sent = key;
      void updateOfficePresenceTrack(projectId, { userId, displayName, avatarLook: look, ...at, controlling: true });
    }, PRESENCE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [open, player, projectId, userId, displayName, look]);

  useEffect(() => {
    if (!open || shopOpen) return;
    const held = new Set<string>();
    const apply = () => {
      let forward = 0;
      let right = 0;
      for (const code of held) {
        forward += KEY_MOVES[code]![0];
        right += KEY_MOVES[code]![1];
      }
      player.setInput(Math.sign(forward), Math.sign(right));
      if (forward !== 0 || right !== 0) setMoved(true);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.code in KEY_MOVES) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (held.has(e.code)) return;
      held.add(e.code);
      apply();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (held.delete(e.code)) apply();
    };
    // 押したまま別の画面へ移ると離したことが届かず、歩き続けてしまう
    const stop = () => {
      held.clear();
      player.setInput(0, 0);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", stop);
    };
  }, [open, shopOpen, player]);

  async function handleBuy(itemId: OfficeItemId) {
    setBusy(true);
    try {
      const res = await purchaseOfficeItem(supabase, projectId, itemId);
      if (res.ok) {
        setOffice(res.state);
        player.setRoom(stageForPoints(res.state.totalEarned), res.state.placedItems);
        onOfficeChange?.(res.state);
      }
    } finally {
      setBusy(false);
    }
  }

  function endLook(e: PointerEvent) {
    if (lookPointer.current?.id !== e.pointerId) return;
    lookPointer.current = null;
    player.setLooking(false);
  }

  if (!open || !mounted) return null;

  const ui = (
    <div className="fixed inset-0 z-[200] bg-[#3f4a45]">
      {office ? (
        <div
          className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            if (lookPointer.current) return;
            lookPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            player.setLooking(true);
            setMoved(true);
          }}
          onPointerMove={(e) => {
            const last = lookPointer.current;
            if (last?.id !== e.pointerId) return;
            // 押した瞬間に捕まえると床のタップが届かないので、動き始めてから捕まえる
            e.currentTarget.setPointerCapture(e.pointerId);
            player.look(e.clientX - last.x, e.clientY - last.y);
            last.x = e.clientX;
            last.y = e.clientY;
          }}
          onPointerUp={endLook}
          onPointerCancel={endLook}
        >
          <ProjectOfficeCanvas
            className="h-full w-full"
            office={office}
            player={player}
            peers={others}
            self={{ look, displayName, userId }}
          />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-white/70">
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

      {shopOpen || !office ? null : (
        <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 flex flex-col items-start gap-2">
          {moved ? null : (
            <p className="pointer-events-none rounded-2xl bg-black/45 px-3 py-1.5 text-[11px] leading-relaxed text-white">
              {tx("スティック・WASD・床タップで歩く", "Walk with the stick, WASD, or by tapping the floor")}
              <br />
              {tx("画面をなぞって見まわす", "Drag to look around")}
            </p>
          )}
          <WalkStick
            label={tx("歩くスティック", "Walking stick")}
            onChange={(forward, right) => {
              player.setInput(forward, right);
              setMoved(true);
            }}
          />
        </div>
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
