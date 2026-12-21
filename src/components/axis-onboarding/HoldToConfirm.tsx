"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  disabled?: boolean;
  reduceMotion?: boolean;
  onConfirmed: () => void;
};

const HOLD_MS = 2000;

export function HoldToConfirm({ disabled, reduceMotion, onConfirmed }: Props) {
  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState(false);
  const [finished, setFinished] = useState(false);
  const frame = useRef<number | null>(null);
  const startAt = useRef<number | null>(null);
  const done = useRef(false);

  const stop = () => {
    startAt.current = null;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (!done.current) setProgress(0);
  };

  const tick = (now: number) => {
    if (startAt.current == null) return;
    const p = Math.min(1, (now - startAt.current) / HOLD_MS);
    setProgress(p);
    if (p >= 1) {
      done.current = true;
      setFinished(true);
      setBurst(true);
      onConfirmed();
      return;
    }
    frame.current = requestAnimationFrame(tick);
  };

  const start = () => {
    if (disabled || done.current) return;
    startAt.current = performance.now();
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => stop(), []);

  const r = 34;
  const c = 2 * Math.PI * r;

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      className="relative mx-auto flex h-28 w-28 items-center justify-center rounded-full"
      aria-label="長押しで確定する"
    >
      <svg className="absolute inset-0" viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--why-line)" strokeWidth="4" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="var(--why-accent)"
          strokeWidth="4"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          strokeLinecap="round"
          transform="rotate(-90 40 40)"
          style={{
            transition: reduceMotion || progress === 0 ? "none" : undefined,
          }}
        />
        {burst ? (
          <circle
            cx="40"
            cy="40"
            r={reduceMotion ? r : 38}
            fill="none"
            stroke="var(--why-accent)"
            strokeWidth="2"
            opacity={reduceMotion ? 0.4 : 0.7}
          >
            {reduceMotion ? null : (
              <animate attributeName="r" from="34" to="39" dur="0.45s" fill="freeze" />
            )}
          </circle>
        ) : null}
      </svg>
      <span className="text-[13px] font-medium text-[var(--why-text)]">
        {finished ? "確定しました" : "長押しで確定"}
      </span>
    </button>
  );
}
