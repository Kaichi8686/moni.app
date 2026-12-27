"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** 下から出るシートの枠。操作のあとにだけ出す */
export function MissionSheet({
  labelledBy,
  onClose,
  locked = false,
  children,
  className = "",
}: {
  labelledBy: string;
  onClose: () => void;
  /** 保存中は閉じない */
  locked?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { tx } = useI18n();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !locked) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[400]" role="dialog" aria-modal aria-labelledby={labelledBy}>
      <button
        type="button"
        disabled={locked}
        className={`absolute inset-0 bg-zinc-900/45 transition-opacity duration-200 ${entered ? "opacity-100" : "opacity-0"}`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[26px] bg-white px-[18px] pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "translate-y-0" : "translate-y-full"
        } ${className}`}
      >
        <div className="mx-auto h-[5px] w-9 rounded-full bg-zinc-200" aria-hidden />
        {children}
      </div>
    </div>,
    document.body,
  );
}
