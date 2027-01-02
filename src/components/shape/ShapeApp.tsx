"use client";

import { pullCloudState } from "@/lib/cloudState";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import { exampleById } from "@/lib/shape/examples";
import {
  SHAPE_DISLIKE_REASONS,
  SHAPE_FORM_LABEL,
  SHAPE_FORM_OPTIONS,
  SHAPE_FORM_REAL_EXAMPLE,
  SHAPE_LIKE_REASONS,
  SHAPE_PROMPTS,
} from "@/lib/shape/options";
import { selectExamples } from "@/lib/shape/selectExamples";
import { HOW_PROMPTS, HOW_STYLE_OPTIONS } from "@/lib/shape/howOptions";
import {
  deferSeed,
  domainIdsFromWhy,
  emptyShapeState,
  freshShapeState,
  hasIncompleteShape,
  loadShapeState,
  saveSeed,
  saveShapeState,
  upsertReaction,
} from "@/lib/shape/storage";
import {
  findResumeStepId,
  nextStepId,
  prevStepId,
  progressRatio,
  stepById,
} from "@/lib/shape/steps";
import { buildSeedLineFromSelections, seedReferenceLines } from "@/lib/shape/seedLine";
import { strengthLabels, strengthOptionsFromWhy } from "@/lib/shape/strengthsFromWhy";
import type { ShapeForm, ShapePersistedState, ShapeReactionKind } from "@/lib/shape/types";
import { formatAxisLine } from "@/lib/why/steps";
import type { WhyPersistedState } from "@/lib/why/types";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  why: WhyPersistedState;
  onExit: () => void;
};

function formLabelJa(form: Exclude<ShapeForm, "unknown">): string {
  if (form === "app") return "アプリ";
  if (form === "object") return "モノ";
  if (form === "place") return "場";
  return "仕組み";
}

function SeedReference({
  why,
  shape,
  compact,
}: {
  why: WhyPersistedState;
  shape: ShapePersistedState;
  compact?: boolean;
}) {
  const rows = seedReferenceLines(why, shape);
  return (
    <div className={compact ? "space-y-3 text-[13px]" : "space-y-4 text-[13px]"}>
      {rows.map((row) => (
        <div key={row.label}>
          <p className="text-[11px] font-medium text-[var(--why-muted)]">{row.label}</p>
          <p className="mt-0.5 whitespace-pre-wrap text-[var(--why-text)]">{row.value}</p>
        </div>
      ))}
    </div>
  );
}

function SelectionStrip({ parts }: { parts: string[] }) {
  if (!parts.length) return null;
  return (
    <p className="mb-2 text-[11px] leading-snug text-[var(--why-muted)]">
      これまでの選択: {parts.join(" / ")}
    </p>
  );
}

export function ShapeApp({ why, onExit }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [state, setState] = useState<ShapePersistedState>(() => {
    if (typeof window === "undefined") return emptyShapeState();
    const loaded = loadShapeState(null);
    if (loaded && (hasIncompleteShape(loaded) || loaded.seed)) {
      if (loaded.phase === "paused") return { ...loaded, currentStepId: "paused" };
      if (loaded.phase === "complete" && loaded.seed?.text.trim()) {
        return { ...loaded, currentStepId: "circles" };
      }
      return loaded;
    }
    const ids = selectExamples({
      audienceIds: why.beneficiaries.optionIds,
      domainIds: domainIdsFromWhy(why),
    }).map((e) => e.id);
    return emptyShapeState(ids);
  });
  const [draftStrengths, setDraftStrengths] = useState<string[]>([]);
  const [draftStyles, setDraftStyles] = useState<string[]>([]);
  const [draftNote, setDraftNote] = useState("");
  const [draftSeed, setDraftSeed] = useState("");
  const [reaction, setReaction] = useState<ShapeReactionKind | null>(null);
  const [reasonIds, setReasonIds] = useState<string[]>([]);
  const [draftSynced, setDraftSynced] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [flyName, setFlyName] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth
      .getSession()
      .then(async (res) => {
        await pullCloudState(res.data.session?.user?.id ?? null);
        return res;
      })
      .then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      const loaded = loadShapeState(uid);
      if (loaded && (hasIncompleteShape(loaded) || loaded.seed)) {
        setState(loaded.phase === "paused" ? { ...loaded, currentStepId: "paused" } : loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveShapeState(state, ownerId);
  }, [state, ownerId]);

  // 事例が空のままなら選び直す（本番0件なら空のまま intro→combine）
  if (
    !state.exampleIds.length &&
    state.phase === "in_progress" &&
    !Object.keys(state.reactions).length
  ) {
    const ids = selectExamples({
      audienceIds: why.beneficiaries.optionIds,
      domainIds: domainIdsFromWhy(why),
    }).map((e) => e.id);
    if (ids.length) {
      setState((s) => ({ ...s, exampleIds: ids }));
    }
  }

  const step = stepById(state.exampleIds, state.currentStepId) ?? {
    id: "intro",
    kind: "intro" as const,
  };
  const progress = progressRatio(state);

  if (draftSynced !== step.id) {
    setDraftSynced(step.id);
    setDraftStrengths(state.how?.strengths ?? state.strengths);
    setDraftStyles(state.how?.styles ?? []);
    setDraftNote(state.how?.note ?? state.strengthNote);
    setDraftSeed(state.seed?.text ?? "");
    setReaction(null);
    setReasonIds([]);
    setHistoryOpen(false);
    if (step.kind === "example" && step.exampleIndex != null) {
      const eid = state.exampleIds[step.exampleIndex];
      const prev = eid ? state.reactions[eid] : undefined;
      setReaction(prev?.reaction ?? null);
      setReasonIds(prev?.reasons ?? []);
    }
  }

  const go = useCallback((stepId: string) => {
    setState((s) => ({
      ...s,
      currentStepId: stepId,
      phase: s.phase === "paused" ? "in_progress" : s.phase,
    }));
  }, []);

  const goNext = useCallback(() => {
    setState((s) => {
      const nid = nextStepId(s);
      if (!nid) return s;
      return { ...s, currentStepId: nid, phase: "in_progress" };
    });
  }, []);

  const goBack = useCallback(() => {
    if (step.kind === "intro" || step.kind === "paused") {
      onExit();
      return;
    }
    const pid = prevStepId(state);
    if (pid) go(pid);
    else onExit();
  }, [go, onExit, state, step.kind]);

  const pauseSession = useCallback(() => {
    setState((s) => ({
      ...s,
      resumeStepId: s.currentStepId === "paused" ? s.resumeStepId : s.currentStepId,
      currentStepId: "paused",
      phase: "paused",
    }));
  }, []);

  const resumeSession = useCallback(() => {
    setState((s) => ({
      ...s,
      currentStepId: findResumeStepId(s),
      phase: "in_progress",
      resumeStepId: null,
    }));
  }, []);

  const restartFromIntro = useCallback(() => {
    const next = freshShapeState(why);
    setDraftSynced(null);
    setReaction(null);
    setReasonIds([]);
    setFlyName(null);
    setHistoryOpen(false);
    setState(next);
  }, [why]);

  const chipParts = useMemo(() => {
    const parts: string[] = [];
    for (const id of state.exampleIds) {
      const r = state.reactions[id];
      if (!r) continue;
      const name = exampleById(id)?.name ?? id;
      if (r.reaction === "like") parts.push(`好き:${name}`);
      else if (r.reaction === "dislike") parts.push(`違う:${name}`);
    }
    const strengths = strengthLabels(state.how?.strengths ?? state.strengths, why);
    if (strengths.length) parts.push(strengths.join("・"));
    const styles = (state.how?.styles ?? [])
      .map((id) => HOW_STYLE_OPTIONS.find((o) => o.id === id)?.label ?? id)
      .filter(Boolean);
    if (styles.length) parts.push(styles.join("・"));
    if (state.form) parts.push(SHAPE_FORM_LABEL[state.form]);
    return parts;
  }, [state, why]);

  const strengthSets = useMemo(() => strengthOptionsFromWhy(why), [why]);
  const axisText = why.statement
    ? formatAxisLine(why.statement.contribution, why.statement.impact)
    : "";
  const whoText = why.statement?.who?.trim() || "（まだ書かれていません）";

  const hideChrome = step.kind === "intro" || step.kind === "paused";
  const canPause = !hideChrome && step.kind !== "circles";

  let body: ReactNode = null;
  let footer: ReactNode = null;
  let footerNote: ReactNode =
    chipParts.length && step.kind !== "intro" && step.kind !== "paused" && step.kind !== "circles" ? (
      <SelectionStrip parts={chipParts} />
    ) : null;

  if (step.kind === "intro") {
    body = (
      <div className="flex flex-1 flex-col justify-center overflow-y-auto pb-8 pt-[max(2rem,env(safe-area-inset-top))]">
        <WhyQuestionTitle>{SHAPE_PROMPTS.intro_title}</WhyQuestionTitle>
        <p className="mt-6 text-center text-[13px] text-[var(--why-muted)]">
          {SHAPE_PROMPTS.intro_who_prefix}
        </p>
        <p className="mt-3 whitespace-pre-wrap text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] font-medium leading-relaxed text-[var(--why-text)]">
          {axisText || whoText}
        </p>
        <p className="mt-6 text-center text-[13px] leading-relaxed text-[var(--why-muted)]">
          {SHAPE_PROMPTS.intro_note}
        </p>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">{HOW_PROMPTS.intro_meta}</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label={SHAPE_PROMPTS.intro_cta} onClick={() => go("how_strengths")} />
        {state.seed?.text.trim() || Object.keys(state.reactions).length || state.how?.strengths.length ? (
          <button
            type="button"
            onClick={restartFromIntro}
            className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
          >
            回答を消して最初から
          </button>
        ) : null}
      </div>
    );
    footerNote = null;
  } else if (step.kind === "paused") {
    body = (
      <div className="flex flex-1 flex-col justify-center pb-8 pt-[max(2rem,env(safe-area-inset-top))]">
        <WhyQuestionTitle>{SHAPE_PROMPTS.paused_title}</WhyQuestionTitle>
        <p className="mt-4 text-center text-[14px] text-[var(--why-muted)]">{SHAPE_PROMPTS.paused_note}</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label="続きから始める" onClick={resumeSession} />
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
        >
          閉じる
        </button>
      </div>
    );
    footerNote = null;
  } else if (step.kind === "example" && step.exampleIndex != null) {
    const eid = state.exampleIds[step.exampleIndex]!;
    const ex = exampleById(eid);
    if (!ex) {
      body = <p className="pt-8 text-center text-[var(--why-muted)]">事例が見つかりません</p>;
      footer = <WhyPrimaryButton label="次へ" onClick={goNext} />;
    } else {
      const reasonOpts = reaction === "like" ? SHAPE_LIKE_REASONS : SHAPE_DISLIKE_REASONS;
      const advanceWith = (nextReaction: ShapeReactionKind, reasons: string[]) => {
        const commit = () => {
          setState((s) => {
            const patched = upsertReaction(s, eid, nextReaction, reasons);
            const nid = nextStepId(patched);
            return nid
              ? { ...patched, currentStepId: nid, phase: "in_progress" }
              : patched;
          });
        };
        if (nextReaction === "like" && !reduceMotion) {
          setFlyName(ex.name);
          window.setTimeout(() => {
            setFlyName(null);
            commit();
          }, 400);
        } else {
          commit();
        }
      };

      body = (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
          <h1 className="font-[family-name:var(--font-noto-serif-jp),serif] text-[clamp(22px,5.5vw,28px)] font-medium leading-snug text-[var(--why-text)]">
            {flyName === ex.name ? (
              <motion.span layoutId={`shape-like-${ex.id}`}>{ex.name}</motion.span>
            ) : (
              ex.name
            )}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[var(--why-text)]">{ex.summary}</p>
          <p className="mt-3 text-[14px] leading-relaxed text-[var(--why-muted)]">{ex.problem}</p>
          <p className="mt-4 text-[13px] font-medium text-[var(--why-text)]">
            作る形: {formLabelJa(ex.form)}
          </p>
          <a
            href={ex.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 text-[12px] text-[var(--why-muted)] underline underline-offset-2"
          >
            出典: {ex.sourceTitle}
          </a>

          <div className="mt-8 grid grid-cols-2 gap-3">
            {(["like", "dislike"] as const).map((kind) => {
              const selected = reaction === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    setReaction(kind);
                    setReasonIds([]);
                  }}
                  className={`flex min-h-14 items-center justify-center rounded-xl border text-[17px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)] ${
                    selected
                      ? "border-[var(--why-accent)] bg-[var(--why-surface)] text-[var(--why-text)]"
                      : "border-[var(--why-line)] text-[var(--why-text)]"
                  }`}
                >
                  {kind === "like" ? "好き" : "違う"}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setReaction("neutral");
              setReasonIds([]);
              advanceWith("neutral", []);
            }}
            className="mt-3 min-h-12 text-[13px] text-[var(--why-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
          >
            どちらでもない
          </button>

          {reaction === "like" || reaction === "dislike" ? (
            <div className="mt-6">
              <p className="text-[12px] font-medium text-[var(--why-muted)]">
                理由（任意・2つまで）
              </p>
              <div className="mt-2">
                <WhyOptionList
                  options={reasonOpts}
                  selectedIds={reasonIds}
                  multi
                  maxSelect={2}
                  onToggle={(id) => {
                    setReasonIds((prev) => {
                      if (prev.includes(id)) return prev.filter((x) => x !== id);
                      if (prev.length >= 2) return prev;
                      return [...prev, id];
                    });
                  }}
                />
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <WhyPrimaryButton
                  label="次へ"
                  onClick={() => advanceWith(reaction, reasonIds)}
                />
                <button
                  type="button"
                  onClick={() => advanceWith(reaction, [])}
                  className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
                >
                  スキップ
                </button>
              </div>
            </div>
          ) : null}
        </div>
      );
    }
  } else if (step.kind === "how_strengths") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{HOW_PROMPTS.strengths_title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">{HOW_PROMPTS.strengths_sub}</p>
        {strengthSets.prior.length ? (
          <>
            <p className="mt-6 text-[12px] font-medium text-[var(--why-muted)]">
              {SHAPE_PROMPTS.combine_prior_label}
            </p>
            <div className="mt-2">
              <WhyOptionList
                options={strengthSets.prior}
                selectedIds={draftStrengths}
                multi
                maxSelect={3}
                onToggle={(id) => {
                  setDraftStrengths((prev) => {
                    if (prev.includes(id)) return prev.filter((x) => x !== id);
                    if (prev.length >= 3) return prev;
                    return [...prev, id];
                  });
                }}
              />
            </div>
          </>
        ) : null}
        <p className="mt-6 text-[12px] font-medium text-[var(--why-muted)]">
          {SHAPE_PROMPTS.combine_more_label}
        </p>
        <div className="mt-2">
          <WhyOptionList
            options={strengthSets.extra}
            selectedIds={draftStrengths}
            multi
            maxSelect={3}
            onToggle={(id) => {
              setDraftStrengths((prev) => {
                if (prev.includes(id)) return prev.filter((x) => x !== id);
                if (prev.length >= 3) return prev;
                return [...prev, id];
              });
            }}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftStrengths.length}
        onClick={() => {
          setState((s) => ({
            ...s,
            how: { ...s.how, strengths: draftStrengths },
            strengths: draftStrengths,
            currentStepId: "how_styles",
            phase: "in_progress",
          }));
        }}
      />
    );
  } else if (step.kind === "how_styles") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{HOW_PROMPTS.styles_title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">{HOW_PROMPTS.styles_sub}</p>
        <div className="mt-6">
          <WhyOptionList
            options={HOW_STYLE_OPTIONS}
            selectedIds={draftStyles}
            multi
            maxSelect={2}
            onToggle={(id) => {
              setDraftStyles((prev) => {
                if (prev.includes(id)) return prev.filter((x) => x !== id);
                if (prev.length >= 2) return prev;
                return [...prev, id];
              });
            }}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftStyles.length}
        onClick={() => {
          setState((s) => ({
            ...s,
            how: { ...s.how, styles: draftStyles },
            currentStepId: "how_note",
            phase: "in_progress",
          }));
        }}
      />
    );
  } else if (step.kind === "how_note") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{HOW_PROMPTS.note_title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">{HOW_PROMPTS.note_optional}</p>
        <label className="mt-8 block">
          <span className="sr-only">{HOW_PROMPTS.note_title}</span>
          <input
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value.slice(0, 200))}
            className="min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[16px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
          />
        </label>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="実例を見る"
        onClick={() => {
          setState((s) => {
            const next = {
              ...s,
              how: { ...s.how, note: draftNote.trim() },
              strengthNote: draftNote.trim(),
              phase: "in_progress" as const,
            };
            const first = s.exampleIds[0];
            return {
              ...next,
              currentStepId: first ? `example:${first}` : "form",
            };
          });
        }}
      />
    );
  } else if (step.kind === "form") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{SHAPE_PROMPTS.form_title}</WhyQuestionTitle>
        <ul className="mt-8 w-full">
          {SHAPE_FORM_OPTIONS.map((opt, index) => {
            const selected = state.form === opt.form;
            const isLast = index === SHAPE_FORM_OPTIONS.length - 1;
            const real = SHAPE_FORM_REAL_EXAMPLE[opt.form];
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  onClick={() => {
                    const form = opt.form;
                    window.setTimeout(
                      () => {
                        setState((s) => ({
                          ...s,
                          form,
                          currentStepId: "seed",
                          phase: "in_progress",
                        }));
                      },
                      reduceMotion ? 0 : 350,
                    );
                  }}
                  className={`flex min-h-12 w-full items-start gap-3 border-t border-[var(--why-line)] px-1 py-3.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--why-accent)] ${
                    isLast ? "border-b" : ""
                  } ${selected ? "bg-[var(--why-surface)]/60" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                      selected
                        ? "border-[var(--why-accent)] bg-[var(--why-accent)]"
                        : "border-[var(--why-line)]"
                    }`}
                  >
                    {selected ? (
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--why-bg)]" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-medium text-[var(--why-text)]">
                      {opt.label}
                    </span>
                    {opt.scene ? (
                      <span className="mt-1 block text-[13px] text-[var(--why-muted)]">{opt.scene}</span>
                    ) : null}
                    {real ? (
                      <span className="mt-1 block text-[12px] text-[var(--why-muted)]">{real}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  } else if (step.kind === "seed") {
    const shapeForSeed: ShapePersistedState = {
      ...state,
      how: {
        ...state.how,
        strengths: draftStrengths.length ? draftStrengths : state.how.strengths,
      },
      strengths: draftStrengths.length ? draftStrengths : state.strengths,
    };
    const assembled = buildSeedLineFromSelections(why, shapeForSeed);
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2 md:pr-[260px]">
        <WhyQuestionTitle>{SHAPE_PROMPTS.seed_title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">{SHAPE_PROMPTS.seed_note}</p>
        <button
          type="button"
          onClick={() => setDraftSeed(assembled.slice(0, 500))}
          className="mt-4 min-h-12 w-full rounded-xl border border-[var(--why-line)] px-3 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
        >
          <span className="block text-[13px] font-medium text-[var(--why-text)]">
            {SHAPE_PROMPTS.seed_assemble}
          </span>
          <span className="mt-1 block text-[12px] leading-snug text-[var(--why-muted)]">
            {SHAPE_PROMPTS.seed_assemble_hint}
          </span>
          <span className="mt-2 block font-[family-name:var(--font-noto-serif-jp),serif] text-[14px] leading-relaxed text-[var(--why-text)]">
            {assembled}
          </span>
        </button>
        <label className="mt-4 flex min-h-0 flex-1 flex-col">
          <span className="sr-only">種</span>
          <textarea
            value={draftSeed}
            onChange={(e) => setDraftSeed(e.target.value.slice(0, 500))}
            rows={4}
            className="relative z-20 min-h-[8.5rem] w-full flex-1 resize-none rounded-xl border border-[var(--why-line)] bg-[var(--why-surface)] px-4 py-3 text-[16px] leading-relaxed text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
            aria-label={SHAPE_PROMPTS.seed_title}
          />
        </label>
        <button
          type="button"
          className="mt-3 min-h-12 text-left text-[13px] font-medium text-[var(--why-muted)] md:hidden"
          onClick={() => setHistoryOpen(true)}
        >
          これまでの回答を見る
        </button>
        <aside className="pointer-events-none absolute bottom-0 right-0 top-2 hidden w-[240px] overflow-y-auto md:pointer-events-auto md:block">
          <p className="text-[11px] font-medium text-[var(--why-muted)]">これまでの回答</p>
          <div className="mt-2">
            <SeedReference why={why} shape={shapeForSeed} />
          </div>
        </aside>
        {historyOpen ? (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/30 md:hidden">
            <button
              type="button"
              className="min-h-12 flex-1"
              aria-label="閉じる"
              onClick={() => setHistoryOpen(false)}
            />
            <div className="max-h-[70vh] overflow-y-auto rounded-t-2xl bg-[var(--why-bg)] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
              <p className="text-[13px] font-medium text-[var(--why-text)]">これまでの回答</p>
              <div className="mt-3">
                <SeedReference why={why} shape={shapeForSeed} compact />
              </div>
              <button
                type="button"
                className="mt-4 min-h-12 w-full text-[14px] text-[var(--why-muted)]"
                onClick={() => setHistoryOpen(false)}
              >
                閉じる
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton
          label={SHAPE_PROMPTS.seed_save}
          disabled={!draftSeed.trim()}
          onClick={() => {
            setState((s) => saveSeed(s, draftSeed));
          }}
        />
        <button
          type="button"
          onClick={() => {
            setState((s) => deferSeed(s));
            onExit();
          }}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
        >
          {SHAPE_PROMPTS.seed_defer}
        </button>
      </div>
    );
  } else if (step.kind === "circles") {
    const howText = [
      ...strengthLabels(state.how.strengths, why),
      ...state.how.styles.map((id) => HOW_STYLE_OPTIONS.find((o) => o.id === id)?.label ?? id),
    ]
      .filter(Boolean)
      .join("・");
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{HOW_PROMPTS.circles_title}</WhyQuestionTitle>
        <div className="mx-auto mt-6 flex h-52 w-52 items-center justify-center" aria-hidden>
          <svg viewBox="0 0 160 160" className="h-full w-full">
            <motion.circle
              cx="80"
              cy="80"
              r="22"
              fill="none"
              stroke="var(--why-accent)"
              strokeWidth="2.5"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.4 }}
            />
            <motion.circle
              cx="80"
              cy="80"
              r="44"
              fill="none"
              stroke="var(--why-text)"
              strokeWidth="1.5"
              initial={reduceMotion ? false : { pathLength: 0, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 0.7 }}
              transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.25 }}
            />
            <motion.circle
              cx="80"
              cy="80"
              r="66"
              fill="none"
              stroke="var(--why-line)"
              strokeWidth="1.5"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.5 }}
            />
          </svg>
        </div>
        <div className="mt-4 space-y-4 text-center">
          <div>
            <p className="text-[11px] font-medium text-[var(--why-accent)]">Why</p>
            <p className="mt-1 font-[family-name:var(--font-noto-serif-jp),serif] text-[16px] leading-relaxed text-[var(--why-text)]">
              {axisText || "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--why-muted)]">How</p>
            <p className="mt-1 text-[14px] text-[var(--why-text)]">{howText || "—"}</p>
            {state.how.note ? (
              <p className="mt-1 text-[13px] text-[var(--why-muted)]">{state.how.note}</p>
            ) : null}
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--why-muted)]">What</p>
            <p className="mt-1 text-[14px] text-[var(--why-text)]">{state.seed?.text || "—"}</p>
          </div>
        </div>
        <p className="mt-6 text-center text-[12px] text-[var(--why-muted)]">{HOW_PROMPTS.circles_note}</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label={HOW_PROMPTS.circles_cta} onClick={onExit} />
        <button
          type="button"
          onClick={restartFromIntro}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
        >
          最初からやり直す
        </button>
      </div>
    );
    footerNote = null;
  }

  return (
    <WhyShell
      progress={progress}
      hideChrome={hideChrome}
      onBack={hideChrome ? undefined : goBack}
      onPause={canPause ? pauseSession : undefined}
      footer={footer}
      footerNote={footerNote}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          className="flex min-h-0 flex-1 flex-col"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.25 }}
        >
          {body}
        </motion.div>
      </AnimatePresence>
      {flyName ? (
        <motion.div
          className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center"
          initial={{ opacity: 1, y: 0 }}
          animate={{ opacity: 0.85, y: 40 }}
          transition={{ duration: 0.4 }}
        >
          <span className="rounded-full bg-[var(--why-surface)] px-3 py-1 text-[12px] text-[var(--why-text)] shadow-sm">
            好き: {flyName}
          </span>
        </motion.div>
      ) : null}
    </WhyShell>
  );
}
