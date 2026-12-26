import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";

const SIZES = {
  sm: { box: "h-4 w-4 rounded-[5px]", icon: "h-2.5 w-2.5", stroke: 2.5 },
  md: { box: "h-[18px] w-[18px] rounded-[5px]", icon: "h-[11px] w-[11px]", stroke: 2.5 },
  lg: { box: "h-11 w-11 rounded-[13px]", icon: "h-6 w-6", stroke: 2.2 },
} as const;

/** ジャンルの色つき四角アイコン */
export function MissionGenreTile({ meta, size }: { meta: GenreDisplayMeta; size: keyof typeof SIZES }) {
  const Icon = meta.icon;
  const s = SIZES[size];
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-white ${s.box} ${meta.iconBg}`} aria-hidden>
      <Icon className={s.icon} strokeWidth={s.stroke} />
    </span>
  );
}
