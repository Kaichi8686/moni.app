"use client";

import { DISCOVER_CARD, DISCOVER_FOCUS, DiscoverListTitle } from "@/components/explore/discoverUi";
import { DiscoverRow, DiscoverRows, DiscoverSlide } from "@/components/explore/discoverLists";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { PROJECT_ICON_BG, projectHashIndex } from "@/lib/projects/projectCardVisual";

export type DiscoverProjectItem = {
  id: string;
  projectId: string;
  title: string;
  /** 題名の下の1行（求める人・プロジェクト名） */
  sub?: string | null;
  /** 自分との共通点。あれば系統の代わりに出す */
  reason?: string | null;
  category: string;
  thumbnailUrl?: string | null;
  recruiting?: boolean;
  mine?: boolean;
  onOpen: () => void;
};

/** 画像。なければ色と頭文字。外側の大きさいっぱいに出す */
function ProjectThumb({ item, className }: { item: DiscoverProjectItem; className: string }) {
  const thumb = item.thumbnailUrl?.trim();
  return thumb ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={thumb} alt="" className="h-full w-full object-cover" />
  ) : (
    <span
      className={`flex h-full w-full items-center justify-center font-black text-white ${PROJECT_ICON_BG[projectHashIndex(item.projectId, PROJECT_ICON_BG.length)]} ${className}`}
      aria-hidden
    >
      {(item.title.trim().charAt(0) || "P").toUpperCase()}
    </span>
  );
}

/** プロジェクトと募集の一覧で共通のカード */
function ProjectTile({ item, className = "" }: { item: DiscoverProjectItem; className?: string }) {
  const { title, sub, reason, category, recruiting, mine, onOpen } = item;
  const { tx } = useI18n();
  return (
    <li className={`min-w-0 ${className}`}>
      <button
        type="button"
        onClick={onOpen}
        className={`${DISCOVER_CARD} ${DISCOVER_FOCUS}`}
      >
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[#f1f3f4]">
          <ProjectThumb item={item} className="text-5xl" />
          {mine || recruiting ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold leading-none text-[#A85600]">
              {mine ? tx("あなたの募集", "Yours") : tx("仲間募集中", "Recruiting")}
            </span>
          ) : null}
        </span>
        <span className="flex w-full min-w-0 flex-1 flex-col px-3 pb-3 pt-2.5">
          <span className="line-clamp-2 w-full break-words text-[15px] font-extrabold leading-snug text-[#202124] [overflow-wrap:anywhere]">
            {title}
          </span>
          {sub ? <span className="mt-0.5 line-clamp-1 w-full text-[12px] text-[#5F6368]">{sub}</span> : null}
          <span
            className={`mt-auto line-clamp-1 w-full pt-1.5 text-[12px] ${reason ? "font-bold text-[#A85600]" : "text-[#5F6368]"}`}
          >
            {reason || category}
          </span>
        </span>
      </button>
    </li>
  );
}

function ProjectRowItem({ item }: { item: DiscoverProjectItem }) {
  const { tx } = useI18n();
  const wanted = item.sub ? tx(`募集：${item.sub}`, `Looking for: ${item.sub}`) : tx("仲間募集中", "Recruiting");
  return (
    <DiscoverRow
      leading={
        <span className="block h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#f1f3f4]">
          <ProjectThumb item={item} className="text-2xl" />
        </span>
      }
      title={item.title}
      sub={item.recruiting ? wanted : item.sub}
      note={item.reason || (item.mine ? tx("あなたの募集", "Yours") : item.category)}
      highlight={Boolean(item.reason || item.mine)}
      onOpen={item.onOpen}
    />
  );
}

/** プロジェクトと募集の並び。人の画面と同じく、おすすめは横のスライド、残りは一覧で見せる */
export function DiscoverProjectLists({
  picks,
  picksTitle,
  rest,
  restTitle,
}: {
  picks: DiscoverProjectItem[];
  picksTitle: string;
  rest: DiscoverProjectItem[];
  restTitle: string;
}) {
  return (
    <div className="flex flex-col gap-6 pb-2">
      {picks.length > 0 ? (
        <DiscoverSlide
          title={picksTitle}
          items={picks}
          renderCard={(item, className) => <ProjectTile key={item.id} item={item} className={className} />}
        />
      ) : null}
      {rest.length > 0 ? (
        <section>
          <DiscoverListTitle>{restTitle}</DiscoverListTitle>
          <DiscoverRows
            items={rest}
            short={picks.length > 0}
            renderRow={(item) => <ProjectRowItem key={item.id} item={item} />}
          />
        </section>
      ) : null}
    </div>
  );
}
