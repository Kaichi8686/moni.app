"use client";

import { DISCOVER_CARD, DISCOVER_FOCUS, DiscoverListTitle } from "@/components/explore/discoverUi";
import { DiscoverSlide } from "@/components/explore/discoverLists";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { PROJECT_ICON_BG, projectHashIndex } from "@/lib/projects/projectCardVisual";

/** 並べる順。どれにも当たらないものは「そのほか」 */
const GENRES = [
  { id: "software", ja: "アプリ・デジタル", en: "Apps & digital" },
  { id: "maker", ja: "ものづくり・実験", en: "Making & experiments" },
  { id: "social", ja: "社会・地域", en: "Social & community" },
  { id: "other", ja: "そのほか", en: "Everything else" },
] as const;

function genreOf(item: DiscoverProjectItem): string {
  return GENRES.some((genre) => genre.id === item.businessType) ? (item.businessType as string) : "other";
}

export type DiscoverProjectItem = {
  id: string;
  projectId: string;
  title: string;
  /** 題名の下の1行（求める人・プロジェクト名） */
  sub?: string | null;
  /** 自分との共通点 */
  reason?: string | null;
  businessType?: string | null;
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
  const { title, sub, reason, recruiting, mine, onOpen } = item;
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
          {reason ? (
            <span className="mt-auto line-clamp-1 w-full pt-1.5 text-[12px] font-bold text-[#A85600]">{reason}</span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/** プロジェクトと募集の並び。興味が近いものを先頭に、残りをジャンルごとに横のスライドで見せる */
export function DiscoverProjectLists({
  items,
  similarTitle,
  resultTitle,
}: {
  items: DiscoverProjectItem[];
  /** 興味が近いものの見出し */
  similarTitle: string;
  /** 検索したときの見出し。渡すと、興味が近いものも分けずにジャンルで並べる */
  resultTitle?: string;
}) {
  const { tx } = useI18n();
  const similar = resultTitle ? [] : items.filter((item) => item.reason);
  const rest = resultTitle ? items : items.filter((item) => !item.reason);
  const sections = [
    { id: "similar", title: similarTitle, items: similar },
    ...GENRES.map((genre) => ({
      id: genre.id,
      title: tx(genre.ja, genre.en),
      items: rest.filter((item) => genreOf(item) === genre.id),
    })),
  ].filter((section) => section.items.length > 0);
  return (
    <div className="pb-2">
      {resultTitle ? <DiscoverListTitle>{resultTitle}</DiscoverListTitle> : null}
      <div className="flex flex-col gap-5">
        {sections.map((section) => (
          <DiscoverSlide
            key={section.id}
            title={section.title}
            items={section.items}
            renderCard={(item, className) => <ProjectTile key={item.id} item={item} className={className} />}
          />
        ))}
      </div>
    </div>
  );
}
