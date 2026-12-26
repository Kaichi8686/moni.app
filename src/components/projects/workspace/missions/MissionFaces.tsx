import { MoreHorizontal } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import type { Member } from "@/lib/workspace/types";

/** 顔を出す人数。これより多いときは「…」を足す */
export const MAX_FACES = 2;

/** 担当の顔を少し重ねて並べる */
export function MissionFaces({ people }: { people: Member[] }) {
  const face = "!h-7 !w-7 !text-[12px] !shadow-none";
  return (
    <span className="flex shrink-0 -space-x-1.5" aria-hidden>
      {people.slice(0, MAX_FACES).map((person) => (
        <MemberAvatarBubble
          key={person.id}
          userId={person.id}
          name={person.name}
          avatarUrl={person.avatarUrl}
          size="sm"
          className={face}
        />
      ))}
      {people.length > MAX_FACES ? (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eceef0] text-[#5f6368] ring-2 ring-white">
          <MoreHorizontal className="h-4 w-4" strokeWidth={2.6} />
        </span>
      ) : null}
    </span>
  );
}
