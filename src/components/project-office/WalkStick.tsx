"use client";

import { useRef, useState, type PointerEvent } from "react";

/** つまみが動ける半径（px） */
const REACH = 40;

/** 親指で倒して歩くスティック。倒した向きと強さを返す（前・右が正、-1〜1） */
export function WalkStick({
  label,
  className,
  onChange,
}: {
  label: string;
  className?: string;
  onChange: (forward: number, right: number) => void;
}) {
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  function move(e: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    const scale = Math.min(1, REACH / (Math.hypot(dx, dy) || 1));
    const next = { x: dx * scale, y: dy * scale };
    setKnob(next);
    onChange(-next.y / REACH, next.x / REACH);
  }

  function release(e: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border border-white/40 bg-black/25 backdrop-blur-sm ${className ?? ""}`}
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        aria-hidden
        className="h-12 w-12 rounded-full bg-white/90 shadow-lg"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
