"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, Flag, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { moveItem } from "@/lib/roadmap/reorderRoad";

export type RoadmapCard = {
  id: string;
  title: string;
  goal?: string;
  description?: string;
  status: string;
  number: number;
};

type Props = {
  kind: "step" | "waypoint";
  cards: readonly RoadmapCard[];
  currentId?: string | null;
  canEdit: boolean;
  /** 着いた区間などでは並べ替えない */
  canReorder: boolean;
  busy?: boolean;
  onOpen: (card: RoadmapCard) => void;
  onDelete: (card: RoadmapCard) => void;
  onReorder: (ids: string[]) => void;
};

/** 長押しと見なすまでの時間。短すぎるとスクロールやタップとぶつかる */
const LONG_PRESS_MS = 250;

function Card({
  card,
  kind,
  isCurrent,
  canEdit,
  sortable,
  busy,
  onOpen,
  onDelete,
}: {
  card: RoadmapCard;
  kind: Props["kind"];
  isCurrent: boolean;
  canEdit: boolean;
  sortable: boolean;
  busy: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { tx } = useI18n();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: !sortable,
  });
  const done = isPhaseCompleted(card.status);
  const isWaypoint = kind === "waypoint";
  const goal = card.goal?.trim();
  const note = card.description?.trim();
  const name = isWaypoint
    ? tx(`中間地点 ${card.number}`, `Waypoint ${card.number}`)
    : tx(`ステップ ${card.number}`, `Step ${card.number}`);

  const body = (
    <>
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums ${
          done
            ? "bg-[#FF9600] text-white"
            : isCurrent
              ? "border-[2.5px] border-[#FF9600] bg-white text-[#B45309]"
              : "bg-[#F1F3F4] text-[#5F6368]"
        }`}
        aria-hidden
      >
        {isWaypoint ? (
          <Flag className="h-3.5 w-3.5" strokeWidth={2.4} />
        ) : done ? (
          <Check className="h-4 w-4" strokeWidth={3} />
        ) : (
          card.number
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold text-zinc-500">
          {name}
          {done ? (
            tx("・着いた", " · Reached")
          ) : isCurrent ? (
            <span className="text-[#B45309]">{tx("・いまここ", " · You’re here")}</span>
          ) : null}
        </span>
        <span className="mt-0.5 block break-words text-[15px] font-semibold leading-snug text-zinc-900">{card.title}</span>
        {goal ? (
          <span className="mt-1 block break-words text-[13px] leading-relaxed text-zinc-600">
            {tx("目印：", "Marker: ")}
            {goal}
          </span>
        ) : null}
        {!canEdit && note ? (
          <span className="mt-1 block whitespace-pre-wrap break-words text-[13px] leading-relaxed text-zinc-500">{note}</span>
        ) : null}
      </span>
    </>
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-stretch overflow-hidden rounded-2xl border bg-white ${
        isDragging ? "relative z-10 border-[#FF9600] shadow-[0_8px_24px_rgba(0,0,0,0.18)]" : "border-zinc-200"
      }`}
    >
      {canEdit ? (
        <>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...(sortable ? attributes : {})}
            {...(sortable ? listeners : {})}
            onClick={onOpen}
            onContextMenu={sortable ? (event) => event.preventDefault() : undefined}
            className="flex min-w-0 flex-1 touch-manipulation select-none items-start gap-3 py-3 pl-3.5 pr-1 text-left transition-colors [-webkit-touch-callout:none] hover:bg-zinc-50"
          >
            {body}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            aria-label={tx(`「${card.title}」を削除`, `Delete “${card.title}”`)}
            className="flex w-12 shrink-0 items-center justify-center text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
          >
            <Trash2 className="h-5 w-5" aria-hidden />
          </button>
        </>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-3 px-3.5 py-3">{body}</div>
      )}
    </li>
  );
}

/** 編集画面のカードの並び。押すと編集、右のボタンで削除、長押しで場所を動かす */
export function RoadmapCardList({
  kind,
  cards,
  currentId = null,
  canEdit,
  canReorder,
  busy = false,
  onOpen,
  onDelete,
  onReorder,
}: Props) {
  const { tx } = useI18n();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { delay: LONG_PRESS_MS, tolerance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: LONG_PRESS_MS, tolerance: 8 } }),
    // Enter は「開く」に残し、スペースだけでつかむ
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );
  const movable = cards.filter((card) => !isPhaseCompleted(card.status)).length > 1;
  const sortable = canEdit && canReorder && movable;

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = cards.map((card) => card.id);
    onReorder(moveItem(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  if (cards.length === 0) return null;

  return (
    <div>
      {sortable ? (
        <p className="mb-2 text-[12px] text-zinc-500">
          {tx("長押しすると、場所を動かせます", "Press and hold a card to move it")}
        </p>
      ) : null}
      <DndContext
        id={`roadmap-cards-${kind}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{
          screenReaderInstructions: {
            draggable: tx(
              "Enterキーで編集します。スペースキーでつかみ、上下の矢印キーで動かし、もう一度スペースキーで置きます。",
              "Press enter to edit. Press space to pick up, use the arrow keys to move, and press space again to drop.",
            ),
          },
        }}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
          <ol className="m-0 list-none space-y-2.5 p-0">
            {cards.map((card) => (
              <Card
                key={card.id}
                card={card}
                kind={kind}
                isCurrent={card.id === currentId}
                canEdit={canEdit}
                sortable={sortable && !busy && !isPhaseCompleted(card.status)}
                busy={busy}
                onOpen={() => onOpen(card)}
                onDelete={() => onDelete(card)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}
