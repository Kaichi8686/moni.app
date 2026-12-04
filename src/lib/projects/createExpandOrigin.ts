/** Screen-space origin for the new-project expand transition (viewport coords). */
export type CreateExpandOrigin = {
  /** Center X in viewport pixels */
  x: number;
  /** Center Y in viewport pixels */
  y: number;
  /** Starting square edge length in CSS pixels */
  size: number;
};

/** Brand orange used by the create cube (`--startup-accent`). */
export const CREATE_CUBE_COLOR = "#ff5c35";

export function defaultCreateOrigin(): CreateExpandOrigin {
  if (typeof window === "undefined") {
    return { x: 200, y: 320, size: 160 };
  }
  const size = Math.min(Math.round(window.innerWidth * 0.42), 280);
  return {
    x: window.innerWidth / 2,
    y: window.innerHeight * 0.42,
    size,
  };
}

export function originFromElement(el: Element | null): CreateExpandOrigin {
  if (!el || typeof window === "undefined") return defaultCreateOrigin();
  const r = el.getBoundingClientRect();
  const size = Math.max(48, Math.min(r.width, r.height) || Math.min(r.width, r.height, 160));
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    size: Math.round(size),
  };
}

/** Scale factor so a square of `size` centered at (x,y) covers the viewport. */
export function coverScaleForOrigin(origin: CreateExpandOrigin): number {
  if (typeof window === "undefined") return 12;
  const dx = Math.max(origin.x, window.innerWidth - origin.x);
  const dy = Math.max(origin.y, window.innerHeight - origin.y);
  const dist = Math.hypot(dx, dy);
  const half = Math.max(origin.size, 1) / 2;
  return Math.max(8, (dist / half) * 1.08);
}
