"use client";

import { useState, type ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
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
import { Check, ChevronDown, ChevronRight, Flag, GripVertical, Plus, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { moveItem } from "@/lib/roadmap/reorderRoad";

export type RoadItem = {
  id: string;
  title: string;
  goal?: string;
  description?: string;
  status: string;
};

type Props = {
  /** 区間ごとのステップ（長さ = waypoints.length + 1） */
  segments: readonly (readonly RoadItem[])[];
  waypoints: readonly RoadItem[];
  activeSegment: number;
  goal: string;
  canEditSteps: boolean;
  /** 中間地点とゴールを直せるか */
  canEditPlan: boolean;
  busy?: boolean;
  onOpenStep: (id: string, number: number) => void;
  onOpenWaypoint: (id: string, number: number) => void;
  onOpenGoal: () => void;
  onAddStep: () => void;
  onAddWaypoint: () => void;
  onReorderSteps: (ids: string[]) => void;
  onReorderWaypoints: (ids: string[]) => void;
};

type RowProps = {
  item: RoadItem;
  number: number;
  kind: "step" | "waypoint";
  isCurrent?: boolean;
  /** 未設定なら見るだけ */
  onOpen?: () => void;
  handle?: ReactNode;
};

function Rail({ children, walked }: { children?: ReactNode; walked: boolean }) {
  return (
    <div className="relative flex w-9 shrink-0 justify-center pt-3">
      <span
        className={`absolute bottom-0 top-0 ${
          walked ? "w-[3px] bg-[#FFC266]" : "border-l-[3px] border-dotted border-[#DADCE0]"
        }`}
        aria-hidden
      />
      {children}
    </div>
  );
}

function Row({ item, number, kind, isCurrent = false, onOpen, handle }: RowProps) {
  const { tx } = useI18n();
  const done = isPhaseCompleted(item.status);
  const isWaypoint = kind === "waypoint";
  const goal = item.goal?.trim();
  const note = item.description?.trim();
  const name = isWaypoint ? tx(`中間地点 ${number}`, `Waypoint ${number}`) : tx(`ステップ ${number}`, `Step ${number}`);

  const badge = done
    ? "bg-[#FF9600] text-white"
    : isCurrent
      ? "border-[2.5px] border-[#FF9600] bg-white text-[#B45309]"
      : isWaypoint
        ? "border-[2.5px] border-[#FFC266] bg-white text-[#FF9600]"
        : "bg-[#F1F3F4] text-[#5F6368]";

  const text = (
    <span className="min-w-0 flex-1">
      <span className="block text-[12px] font-semibold text-zinc-500">
        {name}
        {done ? tx("・着いた", " · Reached") : isCurrent ? <span className="text-[#B45309]">{tx("・いまここ", " · You’re here")}</span> : null}
      </span>
      <span className="mt-0.5 block break-words text-[15px] font-semibold leading-snug text-zinc-900">{item.title}</span>
      {goal ? (
        <span className="mt-1 block break-words text-[13px] leading-relaxed text-zinc-600">
          {tx("目印：", "Marker: ")}
          {goal}
        </span>
      ) : onOpen && !done ? (
        <span className="mt-1 block text-[13px] text-[#B45309]">{tx("到達の目印を書く", "Add how you’ll know")}</span>
      ) : null}
      {!onOpen && note ? (
        <span className="mt-1 block whitespace-pre-wrap break-words text-[13px] leading-relaxed text-zinc-500">{note}</span>
      ) : null}
    </span>
  );

  return (
    <div className="flex gap-2">
      <Rail walked={done}>
        <span
          className={`relative flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold tabular-nums ${badge}`}
          aria-hidden
        >
          {isWaypoint ? (
            <Flag className="h-3.5 w-3.5" strokeWidth={2.4} />
          ) : done ? (
            <Check className="h-4 w-4" strokeWidth={3} />
          ) : (
            number
          )}
        </span>
      </Rail>
      <div className="min-w-0 flex-1 pb-2.5">
        <div
          className={`flex items-stretch overflow-hidden rounded-2xl border ${
            isWaypoint ? "border-orange-200 bg-orange-50" : "border-zinc-200 bg-white"
          }`}
        >
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className={`flex min-w-0 flex-1 items-center gap-2 py-3 pl-3.5 text-left transition-colors ${
                handle ? "pr-1" : "pr-3"
              } ${isWaypoint ? "hover:bg-orange-100/70" : "hover:bg-zinc-50"}`}
            >
              {text}
              {handle ? null : <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />}
              <span className="sr-only">{tx("を編集", "Edit")}</span>
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 px-3.5 py-3">{text}</div>
          )}
          {handle}
        </div>
      </div>
    </div>
  );
}

function SortableRow({ disabled, ...row }: RowProps & { disabled: boolean }) {
  const { tx } = useI18n();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: row.item.id,
    disabled,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-90 drop-shadow-lg" : undefined}
    >
      <Row
        {...row}
        handle={
          disabled ? undefined : (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={tx(`「${row.item.title}」を並べ替える`, `Reorder “${row.item.title}”`)}
              className="flex w-11 shrink-0 cursor-grab touch-none items-center justify-center text-zinc-400 hover:text-zinc-600 active:cursor-grabbing"
            >
              <GripVertical className="h-5 w-5" aria-hidden />
            </button>
          )
        }
      />
    </div>
  );
}

function AddRow({ label, hint, disabled, onClick }: { label: string; hint?: string; disabled: boolean; onClick: () => void }) {
  return (
    <div className="flex gap-2">
      <Rail walked={false} />
      <div className="min-w-0 flex-1 pb-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className="flex min-h-[48px] w-full items-center gap-2 rounded-2xl border border-dashed border-orange-300 px-3.5 py-2.5 text-left text-[#B45309] transition-colors hover:bg-orange-50 disabled:opacity-40"
        >
          <Plus className="h-5 w-5 shrink-0" strokeWidth={2.4} aria-hidden />
          <span className="min-w-0">
            <span className="block text-[14px] font-bold">{label}</span>
            {hint ? <span className="block text-[12px] leading-snug text-zinc-500">{hint}</span> : null}
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * 編集画面の道。ステップ → 中間地点 → ゴールを、概要と同じ順に1本で並べる。
 * 行を押すとすぐ直せて、つまみで並べ替えられる。着いたところまでは畳んでおく。
 */
export function RoadmapEditRoad({
  segments,
  waypoints,
  activeSegment,
  goal,
  canEditSteps,
  canEditPlan,
  busy = false,
  onOpenStep,
  onOpenWaypoint,
  onOpenGoal,
  onAddStep,
  onAddWaypoint,
  onReorderSteps,
  onReorderWaypoints,
}: Props) {
  const { tx } = useI18n();
  const [pastOpen, setPastOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const stepNumbers = new Map(segments.flat().map((step, i) => [step.id, i + 1]));
  const activeSteps = segments[activeSegment] ?? [];
  const nextWaypoints = waypoints.slice(activeSegment);
  const currentId = (
    activeSteps.find((step) => step.status === "in_progress") ?? activeSteps.find((step) => !isPhaseCompleted(step.status))
  )?.id;
  const pastStepCount = segments.slice(0, activeSegment).reduce((sum, steps) => sum + steps.length, 0);
  const openStepCount = activeSteps.filter((step) => !isPhaseCompleted(step.status)).length;
  const goalText = goal.trim();

  const stepRow = (step: RoadItem): RowProps => {
    const number = stepNumbers.get(step.id) ?? 1;
    return {
      item: step,
      number,
      kind: "step",
      isCurrent: step.id === currentId,
      onOpen: canEditSteps ? () => onOpenStep(step.id, number) : undefined,
    };
  };
  const waypointRow = (waypoint: RoadItem): RowProps => {
    const number = waypoints.indexOf(waypoint) + 1;
    return {
      item: waypoint,
      number,
      kind: "waypoint",
      onOpen: canEditPlan ? () => onOpenWaypoint(waypoint.id, number) : undefined,
    };
  };

  const dropHandler = (items: readonly RoadItem[], apply: (ids: string[]) => void) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = items.map((item) => item.id);
    apply(moveItem(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  const accessibility = {
    screenReaderInstructions: {
      draggable: tx(
        "スペースキーでつかみ、上下の矢印キーで動かし、もう一度スペースキーで置きます。Escキーでやめます。",
        "Press space to pick up, use the arrow keys to move, and press space again to drop. Press escape to cancel.",
      ),
    },
  };

  return (
    <div>
      {activeSegment > 0 ? (
        <>
          <div className="flex gap-2">
            <Rail walked />
            <button
              type="button"
              aria-expanded={pastOpen}
              onClick={() => setPastOpen((value) => !value)}
              className="mb-2.5 flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-2xl bg-zinc-100 px-3.5 text-left text-[14px] font-semibold text-zinc-700 hover:bg-zinc-200/70"
            >
              {tx(
                `ここまでの道（ステップ${pastStepCount}・中間地点${activeSegment}）`,
                `The road so far (${pastStepCount} steps, ${activeSegment} waypoints)`,
              )}
              <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${pastOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </div>
          {pastOpen
            ? waypoints.slice(0, activeSegment).map((waypoint, k) => (
                <div key={waypoint.id}>
                  {(segments[k] ?? []).map((step) => (
                    <Row key={step.id} {...stepRow(step)} />
                  ))}
                  <Row {...waypointRow(waypoint)} />
                </div>
              ))
            : null}
        </>
      ) : null}

      <DndContext
        id="roadmap-edit-steps"
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={accessibility}
        onDragEnd={dropHandler(activeSteps, onReorderSteps)}
      >
        <SortableContext items={activeSteps.map((step) => step.id)} strategy={verticalListSortingStrategy}>
          {activeSteps.map((step) => (
            <SortableRow
              key={step.id}
              {...stepRow(step)}
              disabled={!canEditSteps || busy || isPhaseCompleted(step.status) || openStepCount < 2}
            />
          ))}
        </SortableContext>
      </DndContext>
      {canEditSteps ? (
        <AddRow
          label={tx("ステップを追加", "Add a step")}
          hint={activeSteps.length === 0 ? tx("まずは今週できる小さな一歩から", "Start with something small for this week") : undefined}
          disabled={busy}
          onClick={onAddStep}
        />
      ) : null}

      <DndContext
        id="roadmap-edit-waypoints"
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={accessibility}
        onDragEnd={dropHandler(nextWaypoints, onReorderWaypoints)}
      >
        <SortableContext items={nextWaypoints.map((waypoint) => waypoint.id)} strategy={verticalListSortingStrategy}>
          {nextWaypoints.map((waypoint) => (
            <SortableRow
              key={waypoint.id}
              {...waypointRow(waypoint)}
              disabled={!canEditPlan || busy || isPhaseCompleted(waypoint.status) || nextWaypoints.length < 2}
            />
          ))}
        </SortableContext>
      </DndContext>
      {canEditPlan ? (
        <AddRow
          label={tx("中間地点を追加", "Add a waypoint")}
          hint={
            waypoints.length === 0
              ? tx("ゴールまでが遠いときの、途中の目印", "A marker along the way when the goal feels far")
              : undefined
          }
          disabled={busy}
          onClick={onAddWaypoint}
        />
      ) : null}

      {goalText || canEditPlan ? (
        <div className="flex gap-2">
          <div className="relative flex w-9 shrink-0 justify-center pt-4">
            <span className="absolute top-0 h-4 border-l-[3px] border-dotted border-[#DADCE0]" aria-hidden />
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#FF9600] text-white" aria-hidden>
              <Star className="h-[18px] w-[18px]" strokeWidth={2.4} />
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenGoal}
            disabled={!goalText && !canEditPlan}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 border-[#FF9600] bg-white px-3.5 py-3.5 text-left transition-colors hover:bg-orange-50"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-bold text-[#B45309]">{tx("ゴール", "Goal")}</span>
              <span className="mt-0.5 block whitespace-pre-wrap break-words text-[17px] font-bold leading-snug text-zinc-950">
                {goalText || tx("ゴールを書く", "Write your goal")}
              </span>
              {goalText ? null : (
                <span className="mt-1 block text-[13px] text-zinc-500">
                  {tx("いつまでに、何ができていたらうれしい？", "By when, and what would you love to have done?")}
                </span>
              )}
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
