"use client";

import { useEffect } from "react";

/**
 * iPhone の Safari は viewport の user-scalable=no を無視するので、ピンチでの拡大をここで止める。
 * ダブルタップでの拡大は globals.css の touch-action: manipulation で止めている
 * （連続タップのクリックを消さないよう、touchend は止めない）。
 */
export function PreventZoom() {
  useEffect(() => {
    const stopGesture = (e: Event) => e.preventDefault();
    const stopPinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", stopGesture, { passive: false });
    document.addEventListener("gesturechange", stopGesture, { passive: false });
    document.addEventListener("touchmove", stopPinch, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stopGesture);
      document.removeEventListener("gesturechange", stopGesture);
      document.removeEventListener("touchmove", stopPinch);
    };
  }, []);
  return null;
}
