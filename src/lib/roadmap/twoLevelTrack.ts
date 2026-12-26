/**
 * 概要画面の「二段階の道」の並びを決める。
 * - 全体: スタート → 中間地点（旗） → ゴール。中間地点が多いときは前後を「⋯」にまとめる
 * - 区間: 旗と旗のあいだのマス。多いときは前後を「⋯」にまとめる
 */

export type TrackStatus = "done" | "current" | "upcoming";

export type TrackWaypoint = { id: string; title: string; completed: boolean; /** 何をしたらこの旗に着くか */ goal?: string };
export type TrackStep = { id: string; completed: boolean };

/** 全体の道に省略せず並べる中間地点の数の上限 */
export const MAX_VISIBLE_WAYPOINTS = 3;
/** 省略するときに見せる中間地点の数（ひとつ前と次。まだ何もクリアしていなければ次とその次） */
export const FOLDED_VISIBLE_WAYPOINTS = 2;
/** 区間に並べるマスの上限 */
export const MAX_VISIBLE_STEPS = 4;

export type OverviewItem =
  | { kind: "start" }
  | { kind: "goal"; status: TrackStatus }
  | { kind: "flag"; waypointIndex: number; status: TrackStatus }
  | { kind: "fold"; side: "past" | "future"; count: number };

export type OverviewSegment = {
  /** items[from] と items[from + 1] のあいだ */
  from: number;
  /** segments[] の何番目の区間か。⋯をはさむところは null（押せない） */
  segmentIndex: number | null;
  /** ここを押したときに開く区間。⋯の隣は、見えている地点側の区間にする */
  opensSegment: number;
  /** 道の長さの重み（いまの区間を広く） */
  weight: number;
  isActive: boolean;
};

export type OverviewTrack = {
  items: OverviewItem[];
  segments: OverviewSegment[];
  /** いまここの印：items 上の区間（OverviewSegment の添字）と、その中の位置 0〜1 */
  marker: { segment: number; fraction: number } | null;
};

/** 最初の未完了の中間地点の手前が、いま歩いている区間（全部達成ならゴールの手前） */
export function activeSegmentOf(waypoints: readonly TrackWaypoint[]): number {
  const firstOpen = waypoints.findIndex((wp) => !wp.completed);
  return firstOpen >= 0 ? firstOpen : waypoints.length;
}

function waypointStatus(index: number, active: number, completed: boolean): TrackStatus {
  if (completed) return "done";
  return index === active ? "current" : "upcoming";
}

/** 区間のなかで「いまここ」がどのあたりか（0〜1。端に寄りすぎないようにする） */
function markerFraction(steps: readonly TrackStep[], currentStepId: string | null): number {
  if (steps.length === 0) return 0.5;
  let at = currentStepId ? steps.findIndex((s) => s.id === currentStepId) : -1;
  if (at < 0) at = steps.filter((s) => s.completed).length;
  const raw = (at + 0.5) / steps.length;
  return Math.min(0.7, Math.max(0.3, raw));
}

export function buildOverviewTrack(
  waypoints: readonly TrackWaypoint[],
  segments: readonly (readonly TrackStep[])[],
  currentStepId: string | null,
): OverviewTrack {
  const count = waypoints.length;
  const active = activeSegmentOf(waypoints);

  let lo = 0;
  let hi = count - 1;
  if (count > MAX_VISIBLE_WAYPOINTS) {
    lo = Math.max(0, Math.min(active - 1, count - FOLDED_VISIBLE_WAYPOINTS));
    hi = Math.min(count - 1, lo + FOLDED_VISIBLE_WAYPOINTS - 1);
  }

  /** items と、それぞれが「何番目の地点か」（0 = スタート、k+1 = 中間地点 k、count+1 = ゴール） */
  const items: OverviewItem[] = [{ kind: "start" }];
  const place: (number | null)[] = [0];
  if (count > 0 && lo > 0) {
    items.push({ kind: "fold", side: "past", count: lo });
    place.push(null);
  }
  for (let k = lo; k <= hi && count > 0; k++) {
    items.push({ kind: "flag", waypointIndex: k, status: waypointStatus(k, active, waypoints[k]!.completed) });
    place.push(k + 1);
  }
  if (count > 0 && hi < count - 1) {
    items.push({ kind: "fold", side: "future", count: count - 1 - hi });
    place.push(null);
  }
  items.push({ kind: "goal", status: active === count ? "current" : "upcoming" });
  place.push(count + 1);

  const segs: OverviewSegment[] = [];
  let marker: OverviewTrack["marker"] = null;
  for (let i = 0; i < items.length - 1; i++) {
    const a = place[i];
    const b = place[i + 1];
    const segmentIndex = a !== null && b !== null && b === a + 1 ? a : null;
    const isActive = segmentIndex === active;
    segs.push({
      from: i,
      segmentIndex,
      opensSegment: a ?? (b ?? 1) - 1,
      weight: isActive ? 2.6 : segmentIndex === null ? 1 : 1.2,
      isActive,
    });
    if (isActive) {
      marker = { segment: i, fraction: markerFraction(segments[active] ?? [], currentStepId) };
    }
  }

  return { items, segments: segs, marker };
}

/** 道の上の位置（％）。items[i] の中心 */
export function overviewPositions(track: OverviewTrack): number[] {
  const total = track.segments.reduce((sum, s) => sum + s.weight, 0) || 1;
  const out = [0];
  let acc = 0;
  for (const seg of track.segments) {
    acc += seg.weight;
    out.push((acc / total) * 100);
  }
  return out;
}

export type ZoomItem =
  | { kind: "step"; stepId: string; status: TrackStatus }
  | { kind: "fold"; side: "past" | "future"; count: number };

export type ZoomTrack = {
  segmentIndex: number;
  /** 左端：0 ならスタート、それ以外は中間地点 segmentIndex - 1 */
  left: { kind: "start" } | { kind: "flag"; waypointIndex: number; status: TrackStatus };
  /** 右端：中間地点 segmentIndex、なければゴール */
  right: { kind: "goal"; status: TrackStatus } | { kind: "flag"; waypointIndex: number; status: TrackStatus };
  items: ZoomItem[];
  /** いまの区間か、終えた区間か、この先の区間か */
  tone: "past" | "current" | "future";
  doneCount: number;
  total: number;
};

export function buildZoomTrack(
  waypoints: readonly TrackWaypoint[],
  segments: readonly (readonly TrackStep[])[],
  segmentIndex: number,
  currentStepId: string | null,
): ZoomTrack {
  const active = activeSegmentOf(waypoints);
  const steps = segments[segmentIndex] ?? [];
  const tone: ZoomTrack["tone"] =
    segmentIndex < active ? "past" : segmentIndex === active ? "current" : "future";

  const stepStatus = (s: TrackStep): TrackStatus => {
    if (s.completed) return "done";
    if (tone === "current" && s.id === currentStepId) return "current";
    return "upcoming";
  };

  const n = steps.length;
  let from = 0;
  if (n > MAX_VISIBLE_STEPS) {
    if (tone === "current") {
      let at = currentStepId ? steps.findIndex((s) => s.id === currentStepId) : -1;
      if (at < 0) at = steps.filter((s) => s.completed).length;
      /** 終わったマス1つ・いまここ・これから2つ */
      from = Math.max(0, Math.min(n - MAX_VISIBLE_STEPS, at - 1));
    } else if (tone === "past") {
      from = n - MAX_VISIBLE_STEPS;
    }
  }
  const to = Math.min(n, from + MAX_VISIBLE_STEPS);

  const items: ZoomItem[] = [];
  if (from > 0) items.push({ kind: "fold", side: tone === "future" ? "future" : "past", count: from });
  for (let j = from; j < to; j++) {
    items.push({ kind: "step", stepId: steps[j]!.id, status: stepStatus(steps[j]!) });
  }
  if (to < n) items.push({ kind: "fold", side: tone === "past" ? "past" : "future", count: n - to });

  const left: ZoomTrack["left"] =
    segmentIndex === 0
      ? { kind: "start" }
      : {
          kind: "flag",
          waypointIndex: segmentIndex - 1,
          status: waypointStatus(segmentIndex - 1, active, waypoints[segmentIndex - 1]?.completed ?? false),
        };
  const right: ZoomTrack["right"] =
    segmentIndex >= waypoints.length
      ? { kind: "goal", status: active === waypoints.length ? "current" : "upcoming" }
      : {
          kind: "flag",
          waypointIndex: segmentIndex,
          status: waypointStatus(segmentIndex, active, waypoints[segmentIndex]!.completed),
        };

  return {
    segmentIndex,
    left,
    right,
    items,
    tone,
    doneCount: steps.filter((s) => s.completed).length,
    total: n,
  };
}
