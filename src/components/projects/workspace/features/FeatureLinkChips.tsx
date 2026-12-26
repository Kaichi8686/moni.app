"use client";

import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { isActiveFeature, sortFeatures, type ProjectFeature } from "@/lib/projects/projectFeatures";

export function FeatureLinkChips({
  features,
  value,
  onChange,
  disabled = false,
}: {
  features: readonly ProjectFeature[];
  value: string | null;
  onChange: (featureId: string | null) => void;
  disabled?: boolean;
}) {
  const { tx } = useI18n();
  const active = sortFeatures(features).filter(isActiveFeature);
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value == null}
        onClick={() => onChange(null)}
        className={`${MISSION_CHIP} ${value == null ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
      >
        {tx("全体", "Whole project")}
      </button>
      {active.map((feature) => {
        const on = value === feature.id;
        return (
          <button
            key={feature.id}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(feature.id)}
            className={`${MISSION_CHIP} ${on ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
          >
            {feature.name}
          </button>
        );
      })}
    </div>
  );
}

export function featureNameOf(features: readonly ProjectFeature[], featureId: string | null | undefined): string {
  if (!featureId) return "";
  return features.find((feature) => feature.id === featureId)?.name ?? "";
}
