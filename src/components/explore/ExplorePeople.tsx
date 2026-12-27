"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { DISCOVER_CARD, DISCOVER_FOCUS, DISCOVER_GRID, DiscoverListTitle } from "@/components/explore/discoverUi";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { DoingCarousel } from "@/components/projects/workspace/missions/DoingCarousel";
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

/** 1人ずつ大きく見せるカード */
function PersonBigCard<T extends ExplorePerson>({ person, onOpen }: PersonProps<T>) {
  const { tx } = useI18n();
  const { goal, reason, openLabel } = usePersonText(person);
  return (
    <li className="flex w-full shrink-0 snap-start flex-col items-center rounded-[22px] border-2 border-[#e3e5e8] px-5 pb-6 pt-5 text-center shadow-[inset_0_-4px_0_#e3e5e8] sm:w-[340px]">
      <Face person={person} size="lg" className="!h-24 !w-24 !text-[36px]" />
      <p className="mt-3 w-full truncate text-[20px] font-black text-[#202124]">{person.name}</p>
      <p className="mt-1 line-clamp-2 min-h-[42px] w-full break-words text-[15px] leading-snug text-[#5F6368] [overflow-wrap:anywhere]">
        {goal}
      </p>
      {reason ? <p className="mt-2 w-full truncate text-[13px] font-bold text-[#A85600]">{reason}</p> : null}
      <DuoButton fullWidth className="mt-4" onClick={() => onOpen(person)} aria-label={openLabel}>
        {tx("プロフィールを見る", "View profile")}
      </DuoButton>
    </li>
  );
}

/** 顔・名前・共通点だけのカード */
function PersonSmallCard<T extends ExplorePerson>({ person, onOpen }: PersonProps<T>) {
  const { reason, openLabel } = usePersonText(person);
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => onOpen(person)}
        aria-label={openLabel}
        className={`${DISCOVER_CARD} items-center px-3 pb-4 pt-5 !text-center ${DISCOVER_FOCUS}`}
      >
        <Face person={person} size="lg" />
        <span className="mt-2.5 w-full truncate text-[15px] font-extrabold text-[#202124]">{person.name}</span>
        <span className="mt-0.5 w-full truncate text-[12px] font-bold text-[#A85600]">{reason}</span>
      </button>
    </li>
  );
}

/** はじめに出す人数と、「もっと見る」で1回に増やす人数 */
const SMALL_FIRST = 6;
const SMALL_STEP = 6;
const ROWS_STEP = 10;

function MoreButton({ onClick }: { onClick: () => void }) {
  const { tx } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#e3e5e8] bg-white text-[15px] font-extrabold text-[#A85600] shadow-[0_4px_0_#e3e5e8] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none ${DISCOVER_FOCUS}`}
    >
      {tx("もっと見る", "Show more")}
      <ChevronDown className="h-5 w-5" strokeWidth={2.8} aria-hidden />
    </button>
  );
}

function PeopleCards<T extends ExplorePerson>({ people, onOpen }: { people: T[]; onOpen: (person: T) => void }) {
  const [shown, setShown] = useState(SMALL_FIRST);
  return (
    <>
      <ul className={DISCOVER_GRID}>
        {people.slice(0, shown).map((person) => (
          <PersonSmallCard key={personKey(person)} person={person} onOpen={onOpen} />
        ))}
      </ul>
      {people.length > shown ? <MoreButton onClick={() => setShown((n) => n + SMALL_STEP)} /> : null}
    </>
  );
}

/** 枠のない一覧。目標まで読める */
export function PeopleRows<T extends ExplorePerson>({
  people,
  onOpen,
  first = ROWS_STEP,
}: {
  people: T[];
  onOpen: (person: T) => void;
  /** はじめに出す人数 */
  first?: number;
}) {
  const [shown, setShown] = useState(first);
  return (
    <>
      <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
        {people.slice(0, shown).map((person) => (
          <PersonRow key={personKey(person)} person={person} onOpen={onOpen} />
        ))}
      </ul>
      {people.length > shown ? <MoreButton onClick={() => setShown((n) => n + ROWS_STEP)} /> : null}
    </>
  );
}

function PersonRow<T extends ExplorePerson>({ person, onOpen }: PersonProps<T>) {
  const { goal, reason, openLabel } = usePersonText(person);
  return (
    <li className="min-w-0 border-b-2 border-[#f1f3f4]">
      <button
        type="button"
        onClick={() => onOpen(person)}
        aria-label={openLabel}
        className={`flex w-full min-w-0 items-center gap-3.5 rounded-xl py-3 text-left active:opacity-60 ${DISCOVER_FOCUS}`}
      >
        <Face person={person} size="md" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[16px] font-extrabold text-[#202124]">{person.name}</span>
          <span className="truncate text-[13px] text-[#5F6368]">{goal}</span>
          <span className={`truncate text-[12px] ${reason ? "font-bold text-[#A85600]" : "text-[#5F6368]"}`}>
            {reason || person.strength}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#9aa0a6]" strokeWidth={2.4} aria-hidden />
      </button>
    </li>
  );
}

/**
 * おすすめの人。近さに合わせて見せ方を変える。
 * 特に近い数人は大きく1人ずつ、ほかの興味が近い人は顔と名前、共通点がない新しい人は一覧。
 */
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
  // 4人のときに小さいカードが1枚だけ残らないようにする
  const bigCount = similar.length === 4 ? 4 : 3;
  const big = similar.slice(0, bigCount);
  const small = similar.slice(bigCount);
  return (
    <div className="flex flex-col gap-7 pb-2">
      {big.length > 0 ? (
        <section>
          <DiscoverListTitle>{tx("気が合いそうな人", "People you might click with")}</DiscoverListTitle>
          <DoingCarousel ids={big.map(personKey)} label={tx("気が合いそうな人", "People you might click with")}>
            {big.map((person) => (
              <PersonBigCard key={personKey(person)} person={person} onOpen={onOpen} />
            ))}
          </DoingCarousel>
        </section>
      ) : null}
      {small.length > 0 ? (
        <section>
          <DiscoverListTitle>{tx("ほかにも興味が近い人", "More people with similar interests")}</DiscoverListTitle>
          <PeopleCards people={small} onOpen={onOpen} />
        </section>
      ) : null}
      {others.length > 0 ? (
        <section>
          <DiscoverListTitle>{tx("新しく入った人", "New people")}</DiscoverListTitle>
          {/* 興味が近い人が出ているときは、短めに始める */}
          <PeopleRows people={others} onOpen={onOpen} first={similar.length > 0 ? 4 : ROWS_STEP} />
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
