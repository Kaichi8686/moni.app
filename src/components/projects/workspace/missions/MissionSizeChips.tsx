"use client";

import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { MISSION_SIZES, missionDueInLabel, type MissionSize } from "@/lib/workspace/missionSize";

/** 2日後・3日後・1週間後 */
export function MissionSizeChips({
  value,
  onChange,
}: {
  value: MissionSize | null;
  onChange: (size: MissionSize) => void;
}) {
  const { tx } = useI18n();
  return MISSION_SIZES.map((size) => (
    <button
      key={size}
      type="button"
      onClick={() => onChange(size)}
      className={`${MISSION_CHIP} ${value === size ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
      aria-pressed={value === size}
    >
      {missionDueInLabel(size, tx)}
    </button>
  ));
}
