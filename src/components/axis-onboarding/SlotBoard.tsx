"use client";

export type SlotBoardItem = {
  id: string;
  title: string;
  minutes: string;
  answered: boolean;
  preview: string;
  locked?: boolean;
};

type Props = {
  remainingLabel: string;
  items: SlotBoardItem[];
  ringWords: string[];
  onOpen: (id: string) => void;
};

/** 枠が縦に並ぶハブ。マス②〜④でも再利用する前提の共通部品 */
export function SlotBoard({ remainingLabel, items, ringWords, onOpen }: Props) {
  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      <p className="text-center text-[12px] text-[var(--why-muted)]">{remainingLabel}</p>
      <div className="mx-auto mt-1.5 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--why-line)]">
        <span
          key={ringWords.slice(-1)[0] ?? "empty"}
          className="px-0.5 text-center text-[9px] leading-tight text-[var(--why-muted)]"
        >
          {ringWords.length ? ringWords.slice(-1)[0] : ""}
        </span>
      </div>
      {ringWords.length ? (
        <p className="mt-1 line-clamp-1 text-center text-[11px] text-[var(--why-muted)]">
          {ringWords.join(" ・ ")}
        </p>
      ) : (
        <p className="mt-1 h-4" />
      )}
      <ul className="mt-2 min-h-0 flex-1 overflow-y-auto">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={item.locked}
              onClick={() => onOpen(item.id)}
              className="flex min-h-12 w-full items-center gap-3 border-t border-[var(--why-line)] px-1 py-2 text-left last:border-b disabled:opacity-40"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-[var(--why-text)]">{item.title}</span>
                <span className="mt-0.5 block truncate text-[12px] text-[var(--why-muted)]">
                  {item.locked ? "まだ開きません" : item.answered ? item.preview || "回答済み" : "未回答"}
                </span>
              </span>
              <span className="shrink-0 text-[11px] text-[var(--why-muted)]">{item.minutes}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
