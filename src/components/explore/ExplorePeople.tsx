"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DISCOVER_CARD, DISCOVER_FOCUS, DISCOVER_GRID, DiscoverListTitle } from "@/components/explore/discoverUi";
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

/** 横のスライドに並べる人数。これより多いときは、最後に「もっと見る」を出す */
const SLIDE_COUNT = 6;
/** 「もっと見る」で広げたときの人数と、さらに1回に増やす人数 */
const CARDS_STEP = 12;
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

/** 興味が近い人。中くらいのカードを横にスライドし、「もっと見る」で下に広げる */
function SimilarPeople<T extends ExplorePerson>({ people, onOpen }: { people: T[]; onOpen: (person: T) => void }) {
  const { tx } = useI18n();
  const listRef = useRef<HTMLUListElement | null>(null);
  /** 広げて出している人数。0 はスライドのまま */
  const [shown, setShown] = useState(0);
  const [edge, setEdge] = useState({ prev: false, next: false });
  const expanded = shown > 0;

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    setEdge({ prev: list.scrollLeft > 1, next: list.scrollLeft < max - 1 });
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [expanded, people, measure]);

  const slide = (dir: 1 | -1) => {
    const list = listRef.current;
    list?.scrollBy({ left: dir * list.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section>
      <div className="flex items-start justify-between">
        <DiscoverListTitle>{tx("興味が近い人", "People with similar interests")}</DiscoverListTitle>
        {/* 指でスライドできない、マウスの画面だけに出す */}
        {!expanded && (edge.prev || edge.next) ? (
          <div className="-mt-2.5 hidden [@media(hover:hover)_and_(pointer:fine)]:flex">
            {([-1, 1] as const).map((dir) => {
              const Icon = dir < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={dir}
                  type="button"
                  disabled={dir < 0 ? !edge.prev : !edge.next}
                  onClick={() => slide(dir)}
                  aria-label={dir < 0 ? tx("前の人", "Previous people") : tx("次の人", "Next people")}
                  className={`grid h-11 w-11 place-items-center rounded-full text-[#5F6368] enabled:active:bg-[#eceef0] disabled:text-[#d5d8dc] ${DISCOVER_FOCUS}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.6} aria-hidden />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {expanded ? (
        <>
          <ul className={DISCOVER_GRID}>
            {people.slice(0, shown).map((person) => (
              <PersonCard key={personKey(person)} person={person} onOpen={onOpen} />
            ))}
          </ul>
          {people.length > shown ? <MoreButton onClick={() => setShown((n) => n + CARDS_STEP)} /> : null}
        </>
      ) : (
        <ul
          ref={listRef}
          onScroll={measure}
          className="-mx-4 -mt-1 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 pt-1 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5 [&::-webkit-scrollbar]:hidden"
        >
          {people.slice(0, SLIDE_COUNT).map((person) => (
            <PersonCard
              key={personKey(person)}
              person={person}
              onOpen={onOpen}
              className="w-[200px] shrink-0 snap-start"
            />
          ))}
          {people.length > SLIDE_COUNT ? (
            <li className="w-[140px] shrink-0 snap-start">
              <button
                type="button"
                onClick={() => setShown(CARDS_STEP)}
                className={`${DISCOVER_CARD} items-center justify-center gap-3 !text-center ${DISCOVER_FOCUS}`}
              >
                <span
                  className="grid h-[53px] w-[53px] place-items-center rounded-full bg-[#FF9600] text-white shadow-[0_5px_0_#D97706]"
                  aria-hidden
                >
                  <ChevronRight className="h-6 w-6" strokeWidth={3.5} />
                </span>
                <span className="text-[15px] font-extrabold text-[#A85600]">{tx("もっと見る", "Show more")}</span>
              </button>
            </li>
          ) : null}
        </ul>
      )}
    </section>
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
      {similar.length > 0 ? <SimilarPeople people={similar} onOpen={onOpen} /> : null}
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
