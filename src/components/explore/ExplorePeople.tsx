"use client";

import { DISCOVER_CARD, DISCOVER_FOCUS, DiscoverListTitle } from "@/components/explore/discoverUi";
import { DiscoverRow, DiscoverRows, DiscoverSlide } from "@/components/explore/discoverLists";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { Skeleton } from "@/components/ui/Skeleton";
import { similarityReasonLabel } from "@/lib/discover/mySimilarityTags";
import type { SimilarityReasonKind } from "@/lib/discover/recommendFriends";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { projectHashIndex } from "@/lib/projects/projectCardVisual";

export type ExplorePerson = {
  id?: string;
  name: string;
  goal: string;
  strength: string;
  avatarUrl?: string | null;
  /** 自分との共通点 */
  reasonKind?: SimilarityReasonKind | null;
  reasonTags?: string[];
};

type PersonProps<T extends ExplorePerson> = { person: T; onOpen: (person: T) => void };

/** 写真がない人の丸の色 */
const FACE_COLORS = ["!bg-[#FFE0A8]", "!bg-[#CDEBFB]", "!bg-[#DDF0B0]", "!bg-[#FBD5DC]", "!bg-[#E3DAFB]"];

const personKey = (person: ExplorePerson) => person.id ?? `${person.name}-${person.goal}`;

function Face({ person, size, className = "" }: { person: ExplorePerson; size: "md" | "lg"; className?: string }) {
  const color = FACE_COLORS[projectHashIndex(personKey(person), FACE_COLORS.length)];
  return (
    <MemberAvatarBubble
      userId={person.id}
      name={person.name}
      avatarUrl={person.avatarUrl}
      size={size}
      className={`!bg-none !text-[#4A4032] !shadow-none !ring-0 ${color} ${className}`}
    />
  );
}

function usePersonText(person: ExplorePerson) {
  const { tx, locale } = useI18n();
  const goal = person.goal.trim();
  return {
    goal: goal && goal !== "目標未設定" ? goal : tx("目標はこれから", "No goal yet"),
    reason: similarityReasonLabel(person.reasonKind, person.reasonTags, locale, "people"),
    openLabel: tx(`${person.name}のプロフィール`, `${person.name}'s profile`),
  };
}

/** 中くらいのカード。横のスライドと、広げたあとの一覧で使う */
function PersonCard<T extends ExplorePerson>({
  person,
  onOpen,
  className = "",
}: PersonProps<T> & { className?: string }) {
  const { goal, reason, openLabel } = usePersonText(person);
  return (
    <li className={`min-w-0 ${className}`}>
      <button
        type="button"
        onClick={() => onOpen(person)}
        aria-label={openLabel}
        className={`${DISCOVER_CARD} items-center px-3.5 pb-4 pt-5 !text-center ${DISCOVER_FOCUS}`}
      >
        <Face person={person} size="lg" />
        <span className="mt-3 w-full truncate text-[16px] font-extrabold text-[#202124]">{person.name}</span>
        <span className="mt-1 line-clamp-2 w-full break-words text-[13px] leading-snug text-[#5F6368] [overflow-wrap:anywhere]">
          {goal}
        </span>
        <span className="mt-auto w-full truncate pt-2 text-[12px] font-bold text-[#A85600]">{reason}</span>
      </button>
    </li>
  );
}

/** 枠のない一覧。目標まで読める */
export function PeopleRows<T extends ExplorePerson>({
  people,
  onOpen,
  short,
}: {
  people: T[];
  onOpen: (person: T) => void;
  short?: boolean;
}) {
  return (
    <DiscoverRows
      items={people}
      short={short}
      renderRow={(person) => <PersonRow key={personKey(person)} person={person} onOpen={onOpen} />}
    />
  );
}

function PersonRow<T extends ExplorePerson>({ person, onOpen }: PersonProps<T>) {
  const { goal, reason, openLabel } = usePersonText(person);
  return (
    <DiscoverRow
      leading={<Face person={person} size="md" />}
      title={person.name}
      sub={goal}
      note={reason || person.strength}
      highlight={Boolean(reason)}
      label={openLabel}
      onOpen={() => onOpen(person)}
    />
  );
}

/** おすすめの人。興味が近い人は横のスライド、共通点がない新しい人は一覧で見せる */
export function RecommendedPeople<T extends ExplorePerson>({
  people,
  onOpen,
}: {
  /** 似ている順 */
  people: T[];
  onOpen: (person: T) => void;
}) {
  const { tx } = useI18n();
  const similar = people.filter((person) => person.reasonKind);
  const others = people.filter((person) => !person.reasonKind);
  return (
    <div className="flex flex-col gap-6 pb-2">
      {similar.length > 0 ? (
        <DiscoverSlide
          title={tx("興味が近い人", "People with similar interests")}
          items={similar}
          renderCard={(person, className) => (
            <PersonCard key={personKey(person)} person={person} onOpen={onOpen} className={className} />
          )}
        />
      ) : null}
      {others.length > 0 ? (
        <section>
          <DiscoverListTitle>{tx("新しく入った人", "New people")}</DiscoverListTitle>
          <PeopleRows people={others} onOpen={onOpen} short={similar.length > 0} />
        </section>
      ) : null}
    </div>
  );
}

export function PeopleSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="space-y-5">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5">
          <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-48 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
