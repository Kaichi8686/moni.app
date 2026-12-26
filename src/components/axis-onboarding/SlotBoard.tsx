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
  leadLines?: string[];
  blurPx?: number;
  reduceMotion?: boolean;
  hint?: string | null;
};

/** 枠が縦に並ぶハブ。マス②〜④でも再利用する前提の共通部品 */
export function SlotBoard({
  remainingLabel,
  items,
  ringWords,
  onOpen,
  leadLines,
  blurPx = 0,
  reduceMotion = false,
  hint = null,
}: Props) {
  const shown = [...new Set(ringWords)].slice(-6);
  const top = shown.slice(0, 2);
  const left = shown[2] ? [shown[2]] : [];
  const right = shown[3] ? [shown[3]] : [];
  const bottom = shown.slice(4);

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      <style>{`
        @keyframes why-ring-in {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: none; }
        }
      `}</style>
      {leadLines?.length ? (
        <div className="px-2 text-center">
          {leadLines.map((line) => (
            <p
              key={line}
              className="text-[12px] leading-5 text-[var(--why-text)]"
            >
              {line}
            </p>
          ))}
        </div>
      ) : null}
      <p className="mt-1 text-center text-[12px] text-[var(--why-muted)]">{remainingLabel}</p>
      <div className="mx-auto mt-2 w-full max-w-[340px]">
        <WordRow words={top} reduceMotion={reduceMotion} />
        <div className="flex items-center justify-center gap-2">
          <WordCol words={left} reduceMotion={reduceMotion} />
          <div
            className="flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full border-2 border-[var(--why-muted)]"
            style={{
              filter: `blur(${blurPx}px)`,
              transition: reduceMotion ? "none" : "filter 300ms ease",
            }}
            aria-hidden
          >
            <span className="px-1 text-center text-[10px] leading-tight text-[var(--why-muted)]">
              軸の一文
            </span>
          </div>
          <WordCol words={right} reduceMotion={reduceMotion} />
        </div>
        <WordRow words={bottom} reduceMotion={reduceMotion} />
      </div>
      {hint ? (
        <p className="mt-1 text-center text-[12px] text-[var(--why-muted)]">{hint}</p>
      ) : (
        <p className="mt-1 h-4" />
      )}
      <ul className="mt-1 min-h-0 flex-1 overflow-y-auto">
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

function WordRow({ words, reduceMotion }: { words: string[]; reduceMotion: boolean }) {
  return (
    <div className="flex min-h-[16px] flex-wrap items-center justify-center gap-x-2">
      {words.map((word, index) => (
        <RingWord key={`${word}-${index}`} word={word} reduceMotion={reduceMotion} />
      ))}
    </div>
  );
}

function WordCol({ words, reduceMotion }: { words: string[]; reduceMotion: boolean }) {
  return (
    <div className="flex min-w-[3.5rem] max-w-[5.5rem] flex-col items-center">
      {words.map((word, index) => (
        <RingWord key={`${word}-${index}`} word={word} reduceMotion={reduceMotion} />
      ))}
    </div>
  );
}

function RingWord({ word, reduceMotion }: { word: string; reduceMotion: boolean }) {
  return (
    <span
      className="max-w-full truncate text-center text-[10px] leading-4 text-[var(--why-muted)]"
      style={
        reduceMotion
          ? undefined
          : { animation: "why-ring-in 280ms ease" }
      }
    >
      {word}
    </span>
  );
}
