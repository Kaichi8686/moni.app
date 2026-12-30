"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderCheck,
  Link2,
  PenLine,
  Pin,
  Search,
  StickyNote,
  X,
} from "lucide-react";
import { IssuePhotoViewer } from "@/components/projects/workspace/IssuePhotoViewer";
import { MissionFaces } from "@/components/projects/workspace/missions/MissionFaces";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { defaultTitle, type IssueWorkFile, type IssueWorkFileItem } from "@/lib/workspace/issueWorkFiles";
import {
  hasSubmittedKind,
  matchesSubmittedQuery,
  type SubmittedKind,
  type SubmittedMission,
} from "@/lib/workspace/submittedMissions";
import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";
import type { Issue, Member } from "@/lib/workspace/types";

const MAX_THUMBS = 4;
const MAX_ROWS = 3;

/** 「提出したミッション」の入口 */
export function SubmittedMissionsEntry({ count, onOpen }: { count: number; onOpen: () => void }) {
  const { tx } = useI18n();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[52px] w-full items-center gap-2.5 rounded-2xl border border-[#e8eaed] bg-white px-3 py-2 text-left active:bg-[#f8f9fa]"
    >
      <FolderCheck className="h-5 w-5 shrink-0 text-[#C76F00]" strokeWidth={2} aria-hidden />
      <span className="min-w-0 text-[13.5px] font-bold leading-snug text-[#202124]">
        {tx("提出したミッションを見返す", "Look back at submitted missions")}
      </span>
      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#5f6368]">{count}</span>
      <ChevronRight className="ml-auto h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
    </button>
  );
}

function submittedDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = `${date.getMonth() + 1}/${date.getDate()}`;
  return date.getFullYear() === new Date().getFullYear() ? day : `${date.getFullYear()}/${day}`;
}

const DOC_ICONS = { doc: FileText, board: PenLine, canvas: StickyNote, photo: FileText, link: Link2 };

const ROW = "flex min-h-11 w-full items-center gap-2.5 text-left active:opacity-60";

function SubmittedCard({
  mission,
  genre,
  genreLabel,
  people,
  stepLabel,
  pinBusy,
  onOpen,
  onOpenPhoto,
  onTogglePin,
}: {
  mission: SubmittedMission;
  genre: GenreDisplayMeta;
  genreLabel: string;
  people: Member[];
  /** 見出しがステップではないとき（ピン留め）だけ出す */
  stepLabel?: string;
  pinBusy: boolean;
  onOpen: (fileId?: string) => void;
  onOpenPhoto: (itemId: string) => void;
  onTogglePin?: () => void;
}) {
  const { tx } = useI18n();
  const { issue, photos, links, docs, excerpt } = mission;
  const pinned = Boolean(issue.pinnedAt);
  const thumbs = photos.slice(0, MAX_THUMBS);
  const rows = [
    ...docs.map((file) => ({ type: "file" as const, file })),
    ...links.map((link) => ({ type: "link" as const, link })),
  ];
  const hiddenRows = rows.length - MAX_ROWS;

  return (
    <li className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-2 pt-3">
      <div className="flex items-start gap-1">
        <button type="button" onClick={() => onOpen()} className="min-w-0 flex-1 pb-1.5 text-left active:opacity-60">
          <span className="line-clamp-2 text-[15.5px] font-bold leading-snug text-[#202124]">{issue.title}</span>
          <span className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-[#5f6368]">
            <MissionGenreTile meta={genre} size="sm" />
            <span className="min-w-0 truncate">{stepLabel ? `${genreLabel}・${stepLabel}` : genreLabel}</span>
            {people.length > 0 ? (
              <>
                <MissionFaces people={people} small />
                <span className="sr-only">{people.map((person) => person.name).join("・")}</span>
              </>
            ) : null}
            <span className="shrink-0 tabular-nums">
              {tx(`${submittedDay(mission.submittedAt)} 提出`, `Submitted ${submittedDay(mission.submittedAt)}`)}
            </span>
          </span>
        </button>
        {onTogglePin ? (
          <button
            type="button"
            disabled={pinBusy}
            onClick={onTogglePin}
            aria-pressed={pinned}
            aria-label={tx(`「${issue.title}」をピン留め`, `Pin “${issue.title}”`)}
            className="-mr-2.5 -mt-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-[#f1f3f4] disabled:opacity-40"
          >
            <Pin
              className={`h-[18px] w-[18px] ${pinned ? "fill-[#FF9600] text-[#FF9600]" : "text-[#80868b]"}`}
              strokeWidth={2}
              aria-hidden
            />
          </button>
        ) : null}
      </div>

      {excerpt ? (
        <p className="mb-2 line-clamp-2 whitespace-pre-line text-[13px] leading-relaxed text-[#3c4043]">{excerpt}</p>
      ) : null}

      {thumbs.length > 0 ? (
        <div className="mb-2 mt-1 grid grid-cols-4 gap-1.5">
          {thumbs.map((photo, index) => {
            const rest = index === MAX_THUMBS - 1 ? photos.length - MAX_THUMBS : 0;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => onOpenPhoto(photo.id)}
                aria-label={tx(`写真${index + 1}を大きく見る`, `View photo ${index + 1}`)}
                className="relative aspect-square overflow-hidden rounded-xl bg-[#f1f3f4] active:opacity-70"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded preview */}
                <img src={photo.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                {rest > 0 ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-[15px] font-bold text-white">
                    +{rest}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {rows.length > 0 ? (
        <ul className="divide-y divide-[#eceef0] border-t border-[#eceef0]">
          {rows.slice(0, MAX_ROWS).map((row) => {
            if (row.type === "link") {
              return (
                <li key={row.link.id}>
                  <a href={row.link.url} target="_blank" rel="noopener noreferrer" className={ROW}>
                    <Link2 className="h-[18px] w-[18px] shrink-0 text-[#1565C0]" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#202124]">
                      {row.link.title}
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#80868b]" aria-label={tx("外部サイト", "External site")} />
                  </a>
                </li>
              );
            }
            const Icon = DOC_ICONS[row.file.kind];
            return (
              <li key={row.file.id}>
                <button type="button" onClick={() => onOpen(row.file.id)} className={ROW}>
                  <Icon className="h-[18px] w-[18px] shrink-0 text-[#5f6368]" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#202124]">
                    {fileTitle(row.file)}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#80868b]" aria-hidden />
                </button>
              </li>
            );
          })}
          {hiddenRows > 0 ? (
            <li>
              <button type="button" onClick={() => onOpen()} className={`${ROW} text-[13px] font-semibold text-[#5f6368]`}>
                {tx(`ほか${hiddenRows}件`, `${hiddenRows} more`)}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

function fileTitle(file: IssueWorkFile): string {
  return file.title.trim() || defaultTitle(file.kind);
}

/** 提出したミッションを、成果物ごと見返す画面の中身 */
export function SubmittedMissionsView({
  missions,
  steps,
  genreOf,
  genreLabelOf,
  peopleOf,
  error,
  onBack,
  onOpen,
  onTogglePin,
}: {
  /** 新しい順 */
  missions: SubmittedMission[];
  /** 道の順。ここにないステップのミッションは「ステップ未設定」に入る */
  steps: Array<{ id: string; label: string }>;
  genreOf: (issue: Issue) => GenreDisplayMeta;
  genreLabelOf: (issue: Issue) => string;
  peopleOf: (issue: Issue) => Member[];
  error: string;
  onBack: () => void;
  /** fileId があれば、そのファイルを開いた状態にする */
  onOpen: (issue: Issue, fileId?: string) => void;
  onTogglePin?: (issue: Issue) => Promise<void>;
}) {
  const { tx } = useI18n();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SubmittedKind | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [viewer, setViewer] = useState<{ items: IssueWorkFileItem[]; itemId: string } | null>(null);

  const stepLabels = useMemo(() => new Map(steps.map((step) => [step.id, step.label])), [steps]);
  const noStep = tx("ステップ未設定", "No step");
  const stepOf = (issue: Issue) => stepLabels.get(issue.phaseId ?? "") ?? noStep;

  const kinds = (
    [
      { id: "photo", label: tx("写真", "Photos") },
      { id: "doc", label: tx("書いたもの", "Writing") },
      { id: "link", label: tx("リンク", "Links") },
    ] as const
  )
    .map((item) => ({ ...item, count: missions.filter((mission) => hasSubmittedKind(mission, item.id)).length }))
    .filter((item) => item.count > 0);
  // 選んでいた種類が消えたら「すべて」に戻す
  const activeKind = kinds.some((item) => item.id === kind) ? kind : null;

  const shown = missions.filter(
    (mission) =>
      (!activeKind || hasSubmittedKind(mission, activeKind)) &&
      matchesSubmittedQuery(mission, query, [
        genreLabelOf(mission.issue),
        stepOf(mission.issue),
        ...peopleOf(mission.issue).map((person) => person.name),
      ]),
  );
  const unpinned = shown.filter(({ issue }) => !issue.pinnedAt);
  const groups = [
    { key: "pinned", label: tx("ピン留め", "Pinned"), rows: shown.filter(({ issue }) => issue.pinnedAt) },
    ...steps.map((step) => ({
      key: step.id,
      label: step.label,
      rows: unpinned.filter(({ issue }) => issue.phaseId === step.id),
    })),
    { key: "none", label: noStep, rows: unpinned.filter(({ issue }) => !stepLabels.has(issue.phaseId ?? "")) },
  ].filter((group) => group.rows.length > 0);

  async function togglePin(issue: Issue) {
    if (!onTogglePin || pinBusy) return;
    setPinBusy(true);
    try {
      await onTogglePin(issue);
    } finally {
      setPinBusy(false);
    }
  }

  return (
    <div className="pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-zinc-100"
          aria-label={tx("戻る", "Back")}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0">
          <h2 className="text-[19px] font-black leading-snug text-[#202124]">
            {tx("提出したミッション", "Submitted missions")}
          </h2>
          <p className="text-[12px] text-[#5f6368]">
            {tx(`ぜんぶのステップ・${missions.length}件`, `All steps, ${missions.length}`)}
          </p>
        </div>
      </div>

      <div className="relative mt-3">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#5f6368]"
          aria-hidden
        />
        {/* 16px 未満だと iOS で入力時に拡大される */}
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tx("題名・ファイル・人の名前でさがす", "Search titles, files, people")}
          aria-label={tx("提出したミッションをさがす", "Search submitted missions")}
          className="h-12 w-full rounded-2xl border border-[#e3e5e8] bg-white pl-10 pr-12 text-[16px] text-[#202124] outline-none placeholder:text-[14px] placeholder:text-[#80868b] focus:border-[#FF9600]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={tx("検索を消す", "Clear search")}
            className="absolute right-0.5 top-0.5 inline-flex h-11 w-11 items-center justify-center text-[#5f6368]"
          >
            <X className="h-[18px] w-[18px]" aria-hidden />
          </button>
        ) : null}
      </div>

      {kinds.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[{ id: null, label: tx("すべて", "All"), count: missions.length }, ...kinds].map((item) => (
            <button
              key={item.id ?? "all"}
              type="button"
              aria-pressed={activeKind === item.id}
              onClick={() => setKind(item.id)}
              className={`${MISSION_CHIP} ${activeKind === item.id ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
            >
              {item.label}
              <span className="tabular-nums opacity-70">{item.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="pt-3 text-sm font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}

      {groups.map((group) => (
        <section key={group.key} className="mt-5">
          <h3 className="mb-2 flex items-baseline gap-2 text-[12px] font-bold text-[#C76F00]">
            <span className="min-w-0 truncate">{group.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[#5f6368]">{group.rows.length}</span>
          </h3>
          <ul className="flex flex-col gap-2.5">
            {group.rows.map((mission) => (
              <SubmittedCard
                key={mission.issue.id}
                mission={mission}
                genre={genreOf(mission.issue)}
                genreLabel={genreLabelOf(mission.issue)}
                people={peopleOf(mission.issue)}
                stepLabel={group.key === "pinned" ? stepOf(mission.issue) : undefined}
                pinBusy={pinBusy}
                onOpen={(fileId) => onOpen(mission.issue, fileId)}
                onOpenPhoto={(itemId) => setViewer({ items: mission.photos, itemId })}
                onTogglePin={onTogglePin ? () => void togglePin(mission.issue) : undefined}
              />
            ))}
          </ul>
        </section>
      ))}

      {groups.length === 0 ? (
        <p className="py-10 text-center text-[13.5px] leading-relaxed text-[#5f6368]">
          {missions.length === 0
            ? tx("ミッションを提出すると、ここに残ります", "Missions you submit are kept here")
            : tx("見つからなかったよ。ほかのことばでさがしてみよう", "Nothing found. Try another word")}
        </p>
      ) : null}

      {/* スライドする画面の中に置くと fixed の基準がずれるので、body に出す */}
      {viewer
        ? createPortal(
            <IssuePhotoViewer
              items={viewer.items}
              initialItemId={viewer.itemId}
              canDelete={false}
              onClose={() => setViewer(null)}
              onDelete={async () => undefined}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
