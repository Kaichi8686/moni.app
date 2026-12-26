import { MoreHorizontal } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import type { Member } from "@/lib/workspace/types";

/** 顔を出す人数。これより多いときは「…」を足す */
export const MAX_FACES = 2;

/** やる人の顔を少し重ねて並べる。small は一覧の行で、文字の横に置くときに使う */
export function MissionFaces({
  people,
  small = false,
}: {
  people: Member[];
  small?: boolean;
}) {
  const face = small ? "!h-[18px] !w-[18px] !text-[9px] !shadow-none !ring-[1.5px]" : "!h-7 !w-7 !text-[12px] !shadow-none";
  return (
    <span className={`flex shrink-0 ${small ? "-space-x-1" : "-space-x-1.5"}`} aria-hidden>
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
        <span className={`flex shrink-0 items-center justify-center rounded-full bg-[#eceef0] text-[#5f6368] ring-white ${small ? "h-[18px] w-[18px] ring-[1.5px]" : "h-7 w-7 ring-2"}`}>
          <MoreHorizontal className={small ? "h-3 w-3" : "h-4 w-4"} strokeWidth={2.6} />
        </span>
      ) : null}
    </span>
  );
}
