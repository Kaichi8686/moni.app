import { projectHashIndex } from "@/lib/projects/projectCardVisual";

/** Shared helpers for cube → screen expand transitions. */

export type CubeExpandOrigin = {
  x: number;
  y: number;
  size: number;
};

/** Brand orange for the create cube (`--startup-accent`). */
export const CREATE_CUBE_COLOR = "#ff5c35";

/** Face colors used by the 3D project cubes (keep in sync with ProjectCubeScene). */
export const PROJECT_CUBE_FACE_HEX = [
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#f43f5e",
  "#06b6d4",
] as const;

/** プロジェクトを開くときに広がる色 */
export function hexForProject(id: string) {
  return PROJECT_CUBE_FACE_HEX[projectHashIndex(id, PROJECT_CUBE_FACE_HEX.length)] ?? "#52525b";
}

/** Wait after tap so the 3D cube can shrink and rebound before the DOM expand. */
export const CUBE_PRESS_REBOUND_MS = 280;

export const EXPAND_COLOR_STORAGE_KEY = "moni-cube-expand-color";

/** Always expand from the visual center of the viewport (not the cube face). */
export function centerScreenOrigin(): CubeExpandOrigin {
  if (typeof window === "undefined") {
    return { x: 200, y: 360, size: 120 };
  }
  const size = Math.min(Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.28), 140);
  return {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    size,
  };
}

export function coverScaleForOrigin(origin: CubeExpandOrigin): number {
  if (typeof window === "undefined") return 12;
  const dx = Math.max(origin.x, window.innerWidth - origin.x);
  const dy = Math.max(origin.y, window.innerHeight - origin.y);
  const dist = Math.hypot(dx, dy);
  const half = Math.max(origin.size, 1) / 2;
  return Math.max(8, (dist / half) * 1.08);
}

export function rememberExpandColor(color: string) {
  try {
    sessionStorage.setItem(EXPAND_COLOR_STORAGE_KEY, color);
  } catch {
    /* private mode */
  }
}

export function takeExpandColor(): string | null {
  try {
    const v = sessionStorage.getItem(EXPAND_COLOR_STORAGE_KEY);
    if (v) sessionStorage.removeItem(EXPAND_COLOR_STORAGE_KEY);
    return v;
  } catch {
    return null;
  }
}

/** @deprecated Use CubeExpandOrigin / centerScreenOrigin */
export type CreateExpandOrigin = CubeExpandOrigin;
export const defaultCreateOrigin = centerScreenOrigin;

export function originFromElement(el: Element | null): CubeExpandOrigin {
  if (!el || typeof window === "undefined") return centerScreenOrigin();
  // Grid / list create still expands from screen center — ignore element rect for morph.
  void el;
  return centerScreenOrigin();
}
