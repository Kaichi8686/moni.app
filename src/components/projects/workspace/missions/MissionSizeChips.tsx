"use client";

import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { MISSION_SIZES, missionDueLabel, missionSizeLabel, type MissionSize } from "@/lib/workspace/missionSize";

/** 2日・3日・1週間。asDue なら、期限を選ぶ「2日後」の形にする */
export function MissionSizeChips({
  value,
  onChange,
  asDue,
}: {
  value: MissionSize | null;
  onChange: (size: MissionSize) => void;
  asDue?: boolean;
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
      {asDue ? missionDueLabel(size, tx) : missionSizeLabel(size, tx)}
    </button>
  ));
}
