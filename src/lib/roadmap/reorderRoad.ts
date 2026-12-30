export type OrderedPhase = { id: string; order: number };

/** 並びの中で from を to の位置へ動かす */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

/**
 * 一部のステップ（いまの区間）だけを nextIds の順に並べ替えたときに、order を直す行を返す。
 * それ以外（中間地点・終えた区間・横置き）の位置は変えない。
 */
export function phaseOrderChanges(phases: readonly OrderedPhase[], nextIds: readonly string[]): OrderedPhase[] {
  const sorted = [...phases].sort((a, b) => a.order - b.order);
  const known = new Set(sorted.map((phase) => phase.id));
  const ids = nextIds.filter((id) => known.has(id));
  const moving = new Set(ids);
  /** order が重なっているときだけ、全体を 0 から振り直す */
  const unique = sorted.every((phase, i) => i === 0 || phase.order > sorted[i - 1]!.order);
  const before = new Map(sorted.map((phase) => [phase.id, phase.order]));
  let taken = 0;
  return sorted
    .map((phase, i) => ({
      id: moving.has(phase.id) ? ids[taken++]! : phase.id,
      order: unique ? phase.order : i,
    }))
    .filter((next) => before.get(next.id) !== next.order);
}
