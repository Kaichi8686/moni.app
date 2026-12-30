import type { PersonalRecord } from "@/lib/gamification/momentum";
import { CLOTHES_STYLES } from "@/lib/project-office/avatarLooks";

/** 条件のない服は、だれでも着られる */
export function isSkinUnlocked(clothesId: string, record: PersonalRecord): boolean {
  const unlock = CLOTHES_STYLES.find((o) => o.id === clothesId)?.unlock;
  if (!unlock) return true;
  return unlock.type === "streak" ? record.best >= unlock.days : record.awards > 0;
}
