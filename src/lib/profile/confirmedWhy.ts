import { axisLineOf, loadBestAxisState } from "@/lib/axis-onboarding/storage";
import { confirmedAxisText } from "@/lib/why/labels";
import { loadBestWhyState } from "@/lib/why/storage";

/** 確定済みの軸の一文を優先し、なければ以前の Why の一文を返す */
export function pickConfirmedWhy(axisLine: string, shapeConfirmed: boolean, shapeLine: string): string {
  const axis = axisLine.trim();
  if (axis) return axis;
  if (!shapeConfirmed) return "";
  return shapeLine.trim();
}

/** この端末に保存されている、自分の確定済み Why */
export function confirmedWhyForOwner(ownerId: string | null): string {
  if (typeof window === "undefined") return "";
  const axisLine = axisLineOf(loadBestAxisState(ownerId));
  const shape = loadBestWhyState(ownerId);
  return pickConfirmedWhy(axisLine, Boolean(shape.statement?.confirmedAt), confirmedAxisText(shape));
}
