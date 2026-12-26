"use client";

import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { HoldToConfirm } from "@/components/axis-onboarding/HoldToConfirm";
import { SlotBoard } from "@/components/axis-onboarding/SlotBoard";
import { SlotSheet } from "@/components/axis-onboarding/SlotSheet";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton } from "@/components/why/WhyShell";
import {
  axisRingBlurPx,
  changeLabelOf,
  chosenWordsForDraft,
  contributionLabelOf,
  copyWhyText,
  draftBlanksReady,
  draftUnlocked,
  overlapUnlocked,
  remainingMinutes,
  ringWords,
  scene12ContributionOverlap,
  scene23ChangeOverlap,
  slotFilled,
  slotPreview,
} from "@/lib/axis-onboarding/board";
import {
  CHANGE_OPTIONS,
  CONTRIBUTION_OPTIONS,
  FORGIVE_OPTIONS,
  MEANS_WORDS,
  SCENE1_OPTIONS,
  SCENE_LINES,
  STORY_CANT_REMEMBER_ID,
  STORY_RETRY_HINTS,
  WHO_OPTIONS,
  WHY_SLOT_META,
} from "@/lib/axis-onboarding/boardData";
import { clearMasu, confirmWhy, formatAxisLine, saveWhyDraft, setWhyPending } from "@/lib/axis-onboarding/storage";
import {
  changeTags,
  contributionTags,
  overlappingWords,
  recountOverlap,
} from "@/lib/axis-onboarding/themes";
import type { AxisOnboardingState, WhySlotId } from "@/lib/axis-onboarding/types";
import { postWhyLock } from "@/lib/axis-onboarding/whyLock";

type FlowId = "c1" | "c2" | "c3" | "c4" | "c5" | "means" | null;

type Props = {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  reduceMotion: boolean;
  onExit: () => void;
};

function axisHref(slot?: string | null, flow?: string | null): string {
  const url = new URL(window.location.href);
  url.searchParams.set("spark", "axis");
  if (slot) url.searchParams.set("slot", slot);
  else url.searchParams.delete("slot");
  if (flow) url.searchParams.set("flow", flow);
  else url.searchParams.delete("flow");
  return `${url.pathname}?${url.searchParams.toString()}`;
}

function readQuery(): { slot: string | null; flow: string | null } {
  const p = new URLSearchParams(window.location.search);
  return { slot: p.get("slot"), flow: p.get("flow") };
}

export function WhyBoardFlow({ state, setState, ownerId, reduceMotion }: Props) {
  const [slot, setSlot] = useState<WhySlotId | "extra" | null>(() => {
    if (typeof window === "undefined") return null;
    return (readQuery().slot as WhySlotId | "extra" | null) ?? null;
  });
  const [flow, setFlow] = useState<FlowId>(() => {
    if (typeof window === "undefined") return null;
    return (readQuery().flow as FlowId) ?? null;
  });
  const [intro, setIntro] = useState<string | null>(null);
  const [introOn, setIntroOn] = useState(false);
  const [retry, setRetry] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [blank, setBlank] = useState<"who" | "what" | "how" | null>(null);
  const [refOpen, setRefOpen] = useState(false);
  const [overlapPlayed, setOverlapPlayed] = useState(false);
  const [holdDone, setHoldDone] = useState(false);
  const [notify, setNotify] = useState(state.whyNotifyTomorrow);
  const [overlapHint, setOverlapHint] = useState(false);

  const applyQuery = useCallback(() => {
    const q = readQuery();
    setSlot((q.slot as WhySlotId | "extra" | null) ?? null);
    setFlow((q.flow as FlowId) ?? null);
  }, []);

  useEffect(() => {
    const onPop = () => applyQuery();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [applyQuery]);

  const writeSheetUrl = (nextSlot: string | null, nextFlow: string | null) => {
    const alreadyOpen = Boolean(slot || flow);
    const href = axisHref(nextSlot, nextFlow);
    if (alreadyOpen) window.history.replaceState({ axisSheet: true }, "", href);
    else window.history.pushState({ axisSheet: true }, "", href);
  };

  const openSlot = (id: WhySlotId | "extra") => {
    writeSheetUrl(id, null);
    setSlot(id);
    setFlow(null);
    setOverlapHint(false);
    setRetry(false);
    setNoteOpen(false);
    setBlank(null);
    if (id === "scene1" || id === "scene2" || id === "scene3" || id === "extra") {
      const line =
        id === "scene2"
          ? SCENE_LINES.scene2
          : id === "scene3"
            ? SCENE_LINES.scene3
            : id === "extra"
              ? SCENE_LINES.extra
              : SCENE_LINES.scene1;
      setIntro(line);
      setIntroOn(true);
      window.setTimeout(() => setIntroOn(false), reduceMotion ? 0 : 700);
      window.setTimeout(() => setIntro(null), reduceMotion ? 0 : 1000);
    }
  };

  const openFlow = (id: FlowId) => {
    writeSheetUrl(null, id);
    setFlow(id);
    setSlot(null);
  };

  const closeSheet = () => {
    const answeredScene2 = slot === "scene2" && slotFilled(state, "scene2");
    const answeredScene3 = slot === "scene3" && slotFilled(state, "scene3");
    const showHint =
      (answeredScene2 && scene12ContributionOverlap(state)) ||
      (answeredScene3 && scene23ChangeOverlap(state));
    setOverlapHint(showHint);
    if (window.history.state?.axisSheet) {
      window.history.back();
      return;
    }
    window.history.replaceState({}, "", axisHref(null, null));
    setSlot(null);
    setFlow(null);
  };

  const closeToBoard = () => {
    window.history.replaceState({}, "", axisHref(null, null));
    setSlot(null);
    setFlow(null);
  };

  const contribCounts = useMemo(() => contributionTags(state), [state]);
  const changeCounts = useMemo(() => changeTags(state), [state]);
  const contribOverlap = overlappingWords(contribCounts);
  const changeOverlap = overlappingWords(changeCounts);
  const contribFellBack = contribOverlap.length === 0;
  const changeFellBack = changeOverlap.length === 0;
  const contribPool = contribOverlap.length ? contribOverlap : contribCounts;
  const changePool = changeOverlap.length ? changeOverlap : changeCounts;

  const items = WHY_SLOT_META.map((m) => ({
    id: m.id,
    title: m.title,
    minutes: m.minutes,
    answered: slotFilled(state, m.id),
    preview: slotPreview(state, m.id),
    locked:
      (m.id === "overlap" && !overlapUnlocked(state)) ||
      (m.id === "draft" && !draftUnlocked(state)),
  }));

  const remain = remainingMinutes(state);
  const pending = state.why?.status === "pending";

  const patchBoard = (updater: (s: AxisOnboardingState) => AxisOnboardingState, recount = false) => {
    setState((s) => {
      const next = updater(s);
      return recount ? recountOverlap(next) : next;
    });
  };

  const saveDraftFields = (contribution: string, impact: string) => {
    const who = state.beneficiaries.optionIds
      .map((id) => WHO_OPTIONS.find((o) => o.id === id)?.label)
      .filter(Boolean)
      .join("・");
    const avoid =
      FORGIVE_OPTIONS.find((o) => o.id === state.board.scene3.forgiveOptionId)?.label ?? "";
    setState((s) =>
      saveWhyDraft(s, {
        contribution: contribution.slice(0, 80),
        impact: impact.slice(0, 80),
        who: s.board.draft.who || who,
        avoid: s.board.draft.avoid || avoid,
      }),
    );
    void postWhyLock({
      action: "draft",
      ownerKey: ownerId ?? "guest",
      contribution,
      impact,
    });
  };

  const refs = chosenWordsForDraft(state);
  const draftLine = formatAxisLine(state.board.draft.contribution, state.board.draft.impact);

  const refBlock = (
    <div className="space-y-2 text-[13px] text-[var(--why-text)]">
      <p>誰のため: {refs.who || "—"}</p>
      <p>夢中: {refs.scene1 || "—"}</p>
      <p>ありがとう: {refs.scene2 || "—"}</p>
      <p>許せなかったこと: {refs.avoid || "—"}</p>
      {refs.extra ? <p>足した場面: {refs.extra}</p> : null}
      <p>選んだ言葉: {[refs.contribution, refs.change].filter(Boolean).join(" / ") || "—"}</p>
      <p>下書き: {draftLine || "—"}</p>
    </div>
  );

  const confirmDraft = async () => {
    const fields = {
      contribution: state.board.draft.contribution.trim(),
      impact: state.board.draft.impact.trim(),
      who: state.board.draft.who,
      avoid: state.board.draft.avoid,
    };
    const lock = await postWhyLock({
      action: "confirm",
      ownerKey: ownerId ?? "guest",
      contribution: fields.contribution,
      impact: fields.impact,
    });
    if (lock.status === 409) return;
    setState((s) => {
      const withWhy = confirmWhy(s, fields);
      const mark =
        contributionLabelOf(s.theme.contributionWordId) || fields.contribution.slice(0, 8);
      return clearMasu(withWhy, 1, mark);
    });
    window.history.replaceState({}, "", axisHref(null, null));
    setSlot(null);
    setFlow(null);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {intro && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[95] flex items-center justify-center bg-[#1E2430] px-6"
              style={{
                opacity: introOn ? 1 : 0,
                transition: reduceMotion ? "none" : "opacity 280ms ease",
              }}
            >
              <p className="text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] leading-relaxed text-[#F2F0EA]">
                {intro}
              </p>
            </div>,
            document.body,
          )
        : null}

      {pending ? (
        <p className="pt-1 text-center text-[12px] text-[var(--why-muted)]">Whyの確定待ち</p>
      ) : (
        <p className="pt-1 text-center text-[12px] text-[var(--why-muted)]">書き直しは自由です</p>
      )}

      <SlotBoard
        remainingLabel={remain > 0 ? `あと約${remain}分` : "枠はすべて埋まっています"}
        items={items}
        ringWords={ringWords(state)}
        leadLines={["ここで決めるのは、これから作るものすべての軸です。", "4つの質問、約4分。"]}
        blurPx={axisRingBlurPx(state)}
        reduceMotion={reduceMotion}
        hint={overlapHint ? "もう1つ、重なっています" : null}
        onOpen={(id) => {
          if (id === "overlap" && !overlapUnlocked(state)) return;
          if (id === "draft" && !draftUnlocked(state)) return;
          openSlot(id as WhySlotId);
        }}
      />

      <div className="flex gap-2 py-2">
        <button
          type="button"
          className="min-h-12 flex-1 text-[13px] text-[var(--why-muted)]"
          onClick={() => {
            const text = copyWhyText(state);
            if (text) void navigator.clipboard.writeText(text);
          }}
        >
          テキストをコピー
        </button>
      </div>

      {pending && draftBlanksReady(state.board.draft) ? (
        <WhyPrimaryButton
          label="確定へ進む"
          onClick={() => openFlow("c1")}
        />
      ) : null}

      {state.board.overlapPrompt ? (
        <div className="absolute inset-x-0 bottom-24 z-[72] mx-4 rounded-xl border border-[var(--why-line)] bg-[var(--why-surface)] p-4">
          <p className="text-[14px]">重なった言葉が変わりました。軸の一文を見直しますか?</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="min-h-12 flex-1 text-[13px]"
              onClick={() => setState((s) => ({ ...s, board: { ...s.board, overlapPrompt: false } }))}
            >
              あとで
            </button>
            <button
              type="button"
              className="min-h-12 flex-1 text-[13px] font-medium"
              onClick={() => {
                setState((s) => ({ ...s, board: { ...s.board, overlapPrompt: false } }));
                openSlot("draft");
              }}
            >
              見直す
            </button>
          </div>
        </div>
      ) : null}

      <SlotSheet
        open={slot === "who"}
        position="場面 1/4"
        title="あなたは、誰のためになりたい？"
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="この枠を閉じる"
            disabled={!state.beneficiaries.optionIds.length}
            onClick={closeSheet}
          />
        }
      >
        <p className="mb-3 text-center text-[12px] text-[var(--why-muted)]">3つまで選べます。書き直しは自由です。</p>
        <WhyOptionList
          options={WHO_OPTIONS}
          selectedIds={state.beneficiaries.optionIds}
          multi
          maxSelect={3}
          labelSize="lg"
          onToggle={(id) =>
            setState((s) => {
              const base = s.beneficiaries.optionIds;
              if (id === "unsure") {
                return recountOverlap({ ...s, beneficiaries: { optionIds: ["unsure"], otherText: "" } });
              }
              const without = base.filter((x) => x !== "unsure");
              const next = without.includes(id)
                ? without.filter((x) => x !== id)
                : without.length >= 3
                  ? without
                  : [...without, id];
              return recountOverlap({ ...s, beneficiaries: { ...s.beneficiaries, optionIds: next } });
            })
          }
        />
        {state.beneficiaries.optionIds.includes("other") ? (
          <label className="mt-3 block">
            <span className="text-[12px] text-[var(--why-muted)]">ほかの相手（任意）</span>
            <input
              value={state.beneficiaries.otherText}
              onChange={(e) =>
                setState((s) => ({
                  ...s,
                  beneficiaries: { ...s.beneficiaries, otherText: e.target.value.slice(0, 80) },
                }))
              }
              className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] outline-none"
            />
          </label>
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={slot === "scene1" || slot === "extra"}
        position={slot === "extra" ? "追加の場面" : "場面 2/4"}
        title={
          slot === "extra"
            ? "時間を忘れて動いていた、あの日。あなたは何をしていた？"
            : "気づくと、つい手を出してしまうのは？"
        }
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="この枠を閉じる"
            disabled={
              slot === "extra"
                ? !(state.board.extraScene && (state.board.extraScene.wordIds.length || state.board.extraScene.skipped))
                : !(state.board.scene1.wordIds.length || state.board.scene1.skipped)
            }
            onClick={closeSheet}
          />
        }
      >
        {retry ? (
          <WhyOptionList
            options={STORY_RETRY_HINTS}
            selectedIds={[]}
            labelSize="lg"
            onToggle={(id) => {
              patchBoard((s) => {
                if (slot === "extra") {
                  return {
                    ...s,
                    board: {
                      ...s.board,
                      extraScene: { wordIds: [], note: "", skipped: false, retryHintId: id },
                    },
                  };
                }
                return {
                  ...s,
                  board: { ...s.board, scene1: { ...s.board.scene1, retryHintId: id, wordIds: [] } },
                };
              }, true);
              setRetry(false);
            }}
          />
        ) : (
          <>
          {slot === "scene1" ? (
            <p className="mb-3 text-center text-[12px] text-[var(--why-muted)]">1〜2個選ぶ</p>
          ) : null}
          <WhyOptionList
            options={SCENE1_OPTIONS}
            selectedIds={slot === "extra" ? state.board.extraScene?.wordIds ?? [] : state.board.scene1.wordIds}
            multi
            maxSelect={2}
            labelSize="lg"
            onToggle={(id) => {
              if (id === STORY_CANT_REMEMBER_ID) {
                setRetry(true);
                return;
              }
              patchBoard((s) => {
                const rec = slot === "extra" ? s.board.extraScene ?? { wordIds: [], note: "", skipped: false, retryHintId: null } : s.board.scene1;
                const has = rec.wordIds.includes(id);
                const wordIds = has
                  ? rec.wordIds.filter((x) => x !== id)
                  : rec.wordIds.length >= 2
                    ? rec.wordIds
                    : [...rec.wordIds, id];
                const nextRec = { ...rec, wordIds, skipped: false };
                if (slot === "extra") {
                  return { ...s, board: { ...s.board, extraScene: nextRec, extraUsed: true } };
                }
                return { ...s, board: { ...s.board, scene1: nextRec } };
              }, true);
            }}
          />
          </>
        )}
        {retry ? (
          <button
            type="button"
            className="mt-3 min-h-12 w-full text-[13px] text-[var(--why-muted)]"
            onClick={() => {
              patchBoard((s) => {
                if (slot === "extra") {
                  return {
                    ...s,
                    board: {
                      ...s.board,
                      extraScene: { wordIds: [], note: "", skipped: true, retryHintId: s.board.extraScene?.retryHintId ?? null },
                      extraUsed: true,
                    },
                  };
                }
                return { ...s, board: { ...s.board, scene1: { ...s.board.scene1, skipped: true, wordIds: [] } } };
              }, true);
              setRetry(false);
            }}
          >
            まだ思い出せない
          </button>
        ) : null}
        <button
          type="button"
          className="mt-2 min-h-12 text-[13px] text-[var(--why-muted)]"
          onClick={() => setNoteOpen(true)}
        >
          ひと言足す
        </button>
        {noteOpen ? (
          <input
            value={slot === "extra" ? state.board.extraScene?.note ?? "" : state.board.scene1.note}
            onChange={(e) => {
              const note = e.target.value.slice(0, 120);
              patchBoard((s) => {
                if (slot === "extra") {
                  const rec = s.board.extraScene ?? { wordIds: [], note: "", skipped: false, retryHintId: null };
                  return { ...s, board: { ...s.board, extraScene: { ...rec, note } } };
                }
                return { ...s, board: { ...s.board, scene1: { ...s.board.scene1, note } } };
              });
            }}
            className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] outline-none"
          />
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={slot === "scene2"}
        position="場面 3/4"
        title="一番うれしかった『ありがとう』を、文にしてください。"
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="この枠を閉じる"
            disabled={!slotFilled(state, "scene2")}
            onClick={closeSheet}
          />
        }
      >
        <p className="mb-4 font-[family-name:var(--font-noto-serif-jp),serif] text-[16px] leading-8">
          私は
          <Blank label="誰" value={whoBlankLabel(state)} onClick={() => setBlank("who")} />
          に
          <Blank
            label="何"
            value={contributionLabelOf(state.board.scene2.contributionId)}
            onClick={() => setBlank("what")}
          />
          をしていて、相手は
          <Blank
            label="どうなって"
            value={changeLabelOf(state.board.scene2.changeWordId)}
            onClick={() => setBlank("how")}
          />
          いた
        </p>
        {blank === "who" ? (
          <>
            <WhyOptionList
              options={WHO_OPTIONS.filter((o) => o.id !== "unsure")}
              selectedIds={state.board.scene2.whoOptionId ? [state.board.scene2.whoOptionId] : []}
              labelSize="lg"
              onToggle={(id) => {
                patchBoard(
                  (s) => ({ ...s, board: { ...s.board, scene2: { ...s.board.scene2, whoOptionId: id } } }),
                  true,
                );
                setBlank(null);
              }}
            />
            {state.board.scene2.whoOptionId === "other" ? (
              <input
                value={state.board.scene2.whoOther}
                onChange={(e) =>
                  patchBoard((s) => ({
                    ...s,
                    board: { ...s.board, scene2: { ...s.board.scene2, whoOther: e.target.value.slice(0, 80) } },
                  }))
                }
                className="mt-2 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent"
              />
            ) : null}
          </>
        ) : null}
        {blank === "what" ? (
          <WhyOptionList
            options={CONTRIBUTION_OPTIONS}
            selectedIds={state.board.scene2.contributionId ? [state.board.scene2.contributionId] : []}
            labelSize="lg"
            onToggle={(id) => {
              patchBoard(
                (s) => ({ ...s, board: { ...s.board, scene2: { ...s.board.scene2, contributionId: id } } }),
                true,
              );
              setBlank(null);
            }}
          />
        ) : null}
        {blank === "how" ? (
          <WhyOptionList
            options={CHANGE_OPTIONS}
            selectedIds={state.board.scene2.changeWordId ? [state.board.scene2.changeWordId] : []}
            labelSize="lg"
            onToggle={(id) => {
              patchBoard(
                (s) => ({ ...s, board: { ...s.board, scene2: { ...s.board.scene2, changeWordId: id } } }),
                true,
              );
              setBlank(null);
            }}
          />
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={slot === "scene3"}
        position="場面 4/4"
        title="これだけは、見過ごせない。どれ？"
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="この枠を閉じる"
            disabled={!slotFilled(state, "scene3")}
            onClick={closeSheet}
          />
        }
      >
        {retry ? (
          <WhyOptionList
            options={STORY_RETRY_HINTS}
            selectedIds={[]}
            labelSize="lg"
            onToggle={(id) => {
              patchBoard((s) => ({
                ...s,
                board: { ...s.board, scene3: { ...s.board.scene3, retryHintId: id } },
              }));
              setRetry(false);
            }}
          />
        ) : (
          <>
          {FORGIVE_OPTIONS.find((o) => o.id === state.board.scene3.forgiveOptionId)?.after ? (
            <p className="mb-3 text-[12px] leading-5 text-[var(--why-muted)]">
              → {FORGIVE_OPTIONS.find((o) => o.id === state.board.scene3.forgiveOptionId)?.after}
            </p>
          ) : null}
          <WhyOptionList
            options={FORGIVE_OPTIONS.map((o) => ({ id: o.id, label: o.label }))}
            selectedIds={
              state.board.scene3.forgiveOptionId ? [state.board.scene3.forgiveOptionId] : []
            }
            labelSize="lg"
            onToggle={(id) => {
              if (id === STORY_CANT_REMEMBER_ID) {
                setRetry(true);
                return;
              }
              const fg = FORGIVE_OPTIONS.find((o) => o.id === id);
              patchBoard(
                (s) => ({
                  ...s,
                  board: {
                    ...s.board,
                    scene3: {
                      ...s.board.scene3,
                      forgiveOptionId: id,
                      changeWordId: fg?.changeWordId || null,
                      skipped: false,
                    },
                  },
                }),
                true,
              );
            }}
          />
          </>
        )}
        <button type="button" className="mt-2 min-h-12 text-[13px] text-[var(--why-muted)]" onClick={() => setNoteOpen(true)}>
          ひと言足す
        </button>
        {noteOpen ? (
          <input
            value={state.board.scene3.note}
            onChange={(e) =>
              patchBoard((s) => ({
                ...s,
                board: { ...s.board, scene3: { ...s.board.scene3, note: e.target.value.slice(0, 120) } },
              }))
            }
            className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2"
          />
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={slot === "overlap"}
        position="言葉"
        title="重なった言葉"
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="この枠を閉じる"
            disabled={!slotFilled(state, "overlap")}
            onClick={closeSheet}
          />
        }
      >
        <OverlapStage
          contrib={contribCounts}
          change={changeCounts}
          contribOverlap={contribOverlap}
          changeOverlap={changeOverlap}
          reduceMotion={reduceMotion}
          played={overlapPlayed}
          onPlayed={() => setOverlapPlayed(true)}
        />
        {!contribFellBack && !changeFellBack ? (
          <p className="mt-3 text-center text-[13px] text-[var(--why-muted)]">
            重なった言葉です。それぞれ1つ選んでください。
          </p>
        ) : (
          <p className="mt-3 text-center text-[13px] text-[var(--why-muted)]">
            {contribFellBack && changeFellBack
              ? "重なりは見つかりませんでした。いちばん近いと感じるものを選んでください"
              : contribFellBack
                ? "貢献の言葉に重なりは見つかりませんでした。いちばん近いと感じるものを選んでください"
                : "変化の言葉に重なりは見つかりませんでした。いちばん近いと感じるものを選んでください"}
          </p>
        )}
        <p className="mt-4 text-[12px] text-[var(--why-muted)]">貢献の言葉</p>
        <WhyOptionList
          options={contribPool.map((w) => ({ id: w.wordId, label: w.label }))}
          selectedIds={state.theme.contributionWordId ? [state.theme.contributionWordId] : []}
          labelSize="lg"
          onToggle={(id) =>
            setState((s) => ({
              ...s,
              theme: { ...s.theme, contributionWordId: id, fellBack: contribFellBack },
            }))
          }
        />
        <p className="mt-4 text-[12px] text-[var(--why-muted)]">変化の言葉</p>
        <WhyOptionList
          options={changePool.map((w) => ({ id: w.wordId, label: w.label }))}
          selectedIds={state.theme.changeWordId ? [state.theme.changeWordId] : []}
          labelSize="lg"
          onToggle={(id) =>
            setState((s) => ({
              ...s,
              theme: { ...s.theme, changeWordId: id, fellBack: changeFellBack },
            }))
          }
        />
        {(contribFellBack || changeFellBack) && !state.board.extraUsed ? (
          <button
            type="button"
            className="mt-4 min-h-12 w-full text-[13px] text-[var(--why-text)]"
            onClick={() => openSlot("extra")}
          >
            場面を1つ足す
          </button>
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={slot === "draft"}
        position="一文"
        title="軸の一文を、自分の言葉で書いてください"
        tone="question"
        onClose={closeSheet}
        footer={
          <WhyPrimaryButton
            label="確定へ進む"
            disabled={!draftBlanksReady(state.board.draft)}
            onClick={() => openFlow("c1")}
          />
        }
      >
        <p className="mb-3 text-center text-[12px] text-[var(--why-muted)]">書き直しは自由です</p>
        <div className="md:grid md:grid-cols-[1fr_200px] md:gap-4">
          <div>
            <input
              value={state.board.draft.contribution}
              onChange={(e) => saveDraftFields(e.target.value, state.board.draft.impact)}
              className="min-h-12 w-full rounded-lg border border-[var(--why-line)] bg-[var(--why-surface)] px-3 py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] outline-none"
            />
            <p className="my-2 text-center text-[14px] text-[var(--why-muted)]">ことで、</p>
            <input
              value={state.board.draft.impact}
              onChange={(e) => saveDraftFields(state.board.draft.contribution, e.target.value)}
              className="min-h-12 w-full rounded-lg border border-[var(--why-line)] bg-[var(--why-surface)] px-3 py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] outline-none"
            />
            <p className="mt-2 text-center text-[14px] text-[var(--why-muted)]">になってほしい</p>
          </div>
          <aside className="mt-4 hidden md:block">
            <p className="mb-2 text-[12px] text-[var(--why-muted)]">これまでの回答</p>
            {refBlock}
          </aside>
        </div>
        <button
          type="button"
          className="mt-3 min-h-12 w-full text-[13px] text-[var(--why-muted)] md:hidden"
          onClick={() => setRefOpen(true)}
        >
          これまでの回答を見る
        </button>
      </SlotSheet>

      <SlotSheet open={refOpen} position="参照" title="これまでの回答" onClose={() => setRefOpen(false)}>
        {refBlock}
      </SlotSheet>

      <SlotSheet
        open={flow === "c1"}
        position="確定 1/5"
        title="この一文に、作るものの名前（アプリ、サービスなど）が入っていませんか？"
        onClose={closeSheet}
      >
        <p className="mb-4 text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">{draftLine}</p>
        <WhyOptionList
          options={[
            { id: "yes", label: "はい" },
            { id: "no", label: "いいえ" },
          ]}
          selectedIds={[]}
          onToggle={(id) => {
            if (id === "yes") openFlow("means");
            else openFlow("c2");
          }}
        />
      </SlotSheet>

      <SlotSheet
        open={flow === "means"}
        position="確定 1/5"
        title="それができたとき、誰がどうなっていますか？"
        onClose={closeSheet}
        footer={<WhyPrimaryButton label="下書きに戻る" onClick={() => openSlot("draft")} />}
      >
        <p className="text-[14px] text-[var(--why-muted)]">一文を書き直してから、もう一度確定へ進んでください。</p>
        {MEANS_WORDS.some((w) => `${state.board.draft.contribution}${state.board.draft.impact}`.includes(w)) ? (
          <p className="mt-3 text-[13px]">作るものの名前が含まれているかもしれません。</p>
        ) : null}
      </SlotSheet>

      <SlotSheet
        open={flow === "c2"}
        position="確定 2/5"
        title="この一文は、あなたの場面とつながっていますか？"
        onClose={closeSheet}
        footer={<WhyPrimaryButton label="次へ" onClick={() => openFlow("c3")} />}
      >
        {refBlock}
        <p className="mt-4 text-[14px]">この言葉を、一文のどこかで使いましたか？</p>
        <p className="mt-1 text-[13px] text-[var(--why-muted)]">
          {[refs.contribution, refs.change].filter(Boolean).join(" / ")}
        </p>
      </SlotSheet>

      <SlotSheet
        open={flow === "c3"}
        position="確定 3/5"
        title="しっくりきますか？"
        onClose={closeSheet}
      >
        <WhyOptionList
          options={[
            { id: "fit", label: "しっくりくる" },
            { id: "off", label: "少し違う" },
          ]}
          selectedIds={[]}
          onToggle={(id) => {
            if (id === "off") openSlot("draft");
            else openFlow("c4");
          }}
        />
      </SlotSheet>

      <SlotSheet
        open={flow === "c4"}
        position="確定 4/5"
        title="今日確定するか、一晩置くか"
        onClose={closeSheet}
      >
        <WhyOptionList
          options={[
            { id: "today", label: "今日確定する" },
            { id: "tomorrow", label: "下書きを保存して、明日確定する" },
          ]}
          selectedIds={[]}
          onToggle={(id) => {
            if (id === "today") {
              openFlow("c5");
              return;
            }
            setState((s) =>
              setWhyPending(
                s,
                {
                  contribution: s.board.draft.contribution.trim(),
                  impact: s.board.draft.impact.trim(),
                  who: s.board.draft.who,
                  avoid: s.board.draft.avoid,
                },
                notify,
              ),
            );
            closeToBoard();
          }}
        />
        <label className="mt-4 flex min-h-12 items-center gap-2 text-[13px] text-[var(--why-muted)]">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          明日、通知する（任意）
        </label>
      </SlotSheet>

      <SlotSheet open={flow === "c5"} position="確定 5/5" title="" onClose={closeSheet}>
        <p className="text-center text-[13px] text-[var(--why-muted)]">確定すると、この文は変更できません。</p>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">大事な決定なので、丁寧に確かめます。</p>
        <p className="mt-6 text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[22px] leading-relaxed">
          {draftLine}
        </p>
        <div className="mt-8">
          <HoldToConfirm
            disabled={holdDone}
            reduceMotion={reduceMotion}
            onConfirmed={() => {
              setHoldDone(true);
              void confirmDraft();
            }}
          />
        </div>
      </SlotSheet>
    </div>
  );
}

function whoBlankLabel(state: AxisOnboardingState): string {
  const id = state.board.scene2.whoOptionId;
  if (!id) return "";
  if (id === "other") return state.board.scene2.whoOther.trim() || "ほかの人";
  return WHO_OPTIONS.find((o) => o.id === id)?.label ?? "";
}

function Blank({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="mx-1 inline-flex min-h-12 min-w-[4.5rem] items-center justify-center border-b border-[var(--why-line)] px-1 text-[15px]"
    >
      {value || "選ぶ"}
    </button>
  );
}

function OverlapStage({
  contrib,
  change,
  contribOverlap,
  changeOverlap,
  reduceMotion,
  played,
  onPlayed,
}: {
  contrib: Array<{ wordId: string; label: string }>;
  change: Array<{ wordId: string; label: string }>;
  contribOverlap: Array<{ wordId: string; label: string }>;
  changeOverlap: Array<{ wordId: string; label: string }>;
  reduceMotion: boolean;
  played: boolean;
  onPlayed: () => void;
}) {
  const [hot, setHot] = useState(false);
  const glowing = reduceMotion || played || hot;
  useEffect(() => {
    if (played || reduceMotion) return;
    const t = window.setTimeout(() => {
      setHot(true);
      onPlayed();
    }, 600);
    return () => window.clearTimeout(t);
  }, [played, reduceMotion, onPlayed]);

  const overlapIds = new Set([...contribOverlap, ...changeOverlap].map((w) => w.wordId));
  const words = [...contrib, ...change];
  return (
    <div className="flex min-h-[5.5rem] flex-col items-center justify-center gap-1 py-1">
      {words.map((w) => {
        const overlap = overlapIds.has(w.wordId);
        const settled = glowing && overlap;
        return (
          <span
            key={`${w.wordId}-${w.label}`}
            className="font-[family-name:var(--font-noto-serif-jp),serif] text-[15px] leading-7"
            style={{
              color: settled ? "var(--why-text)" : "var(--why-muted)",
              opacity: glowing && !overlap ? 0.45 : 1,
              textShadow: settled ? "0 0 8px color-mix(in srgb, var(--why-accent) 42%, transparent)" : undefined,
              transition: reduceMotion ? "none" : "opacity 500ms ease, color 500ms ease, text-shadow 500ms ease",
            }}
          >
            {w.label}
          </span>
        );
      })}
    </div>
  );
}
