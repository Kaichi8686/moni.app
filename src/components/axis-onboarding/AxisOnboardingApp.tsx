"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AxisClearCeremony } from "@/components/axis-onboarding/AxisClearCeremony";
import { WhyBoardFlow } from "@/components/axis-onboarding/WhyBoardFlow";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import { RoadmapPathNode } from "@/components/projects/workspace/roadmap/RoadmapPathNode";
import {
  axisLineOf,
  clearMasu,
  emptyAxisState,
  loadBestAxisState,
  recordWhyReview,
  saveAxisState,
} from "@/lib/axis-onboarding/storage";
import { isWhyConfirmed, rereadDue } from "@/lib/axis-onboarding/whyLock";
import {
  HEARING_QUESTIONS,
  HEARING_REQUEST_TEMPLATE,
  PAIN_CATEGORIES,
  RESEARCH_METHODS,
  TARGET_ATTRIBUTES,
  aggregatePainCategories,
} from "@/lib/axis-onboarding/research";
import {
  HOW_PROCESS,
  contributionLabel,
  methodsForForm,
} from "@/lib/axis-onboarding/howFixed";
import {
  AXIS_MASU_META,
  type AxisMasuId,
  type AxisOnboardingState,
  type AxisWhatCandidate,
} from "@/lib/axis-onboarding/types";
import { pickFixedWhatCandidates } from "@/lib/axis-onboarding/whatFixed";
import { CONTRIBUTION_WORDS } from "@/lib/why/words";
import { SHAPE_FORM_LABEL } from "@/lib/shape/options";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  onExit: () => void;
};

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

function FreeText({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <label className="mt-4 block">
      <span className="text-[12px] font-medium text-[var(--why-muted)]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 200))}
        className="mt-1.5 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
      />
    </label>
  );
}

export function AxisOnboardingApp({ onExit }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<AxisOnboardingState>(() => emptyAxisState());
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [draftText, setDraftText] = useState("");
  const [draftContribution, setDraftContribution] = useState("");
  const [draftImpact, setDraftImpact] = useState("");
  const [draftWho, setDraftWho] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [rejectReasons, setRejectReasons] = useState<string[]>([]);
  const [rereadNote, setRereadNote] = useState("");
  const [rereadPick, setRereadPick] = useState<"yes" | "different" | null>(null);

  useEffect(() => {
    setState(loadBestAxisState(null));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      setState(loadBestAxisState(uid));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAxisState(state, ownerId);
  }, [state, ownerId, hydrated]);

  const masuId = state.currentMasu;
  const stepId = state.masu[masuId].stepId;
  const stickyWhy = masuId >= 2 && isWhyConfirmed(state) ? axisLineOf(state) : "";

  const setStep = useCallback((masu: AxisMasuId, step: string) => {
    setState((s) => ({
      ...s,
      currentMasu: masu,
      masu: {
        ...s.masu,
        [masu]: {
          ...s.masu[masu],
          stepId: step,
          status: s.masu[masu].status === "cleared" ? "cleared" : "in_progress",
        },
      },
      phase: "in_progress",
    }));
  }, []);

  const pause = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: "paused",
      resumeMasu: s.currentMasu,
      resumeStepId: s.masu[s.currentMasu].stepId,
    }));
  }, []);

  const resume = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: "in_progress",
      currentMasu: s.resumeMasu ?? s.currentMasu,
      masu: {
        ...s.masu,
        [s.resumeMasu ?? s.currentMasu]: {
          ...s.masu[s.resumeMasu ?? s.currentMasu],
          stepId: s.resumeStepId ?? s.masu[s.resumeMasu ?? s.currentMasu].stepId,
          status: "in_progress",
        },
      },
    }));
  }, []);

  const finishClear = useCallback(() => {
    setState((s) => {
      if (!s.clearingMasu) return s;
      const cleared = s.clearingMasu;
      const allDone = [1, 2, 3, 4].every((id) => s.masu[id as AxisMasuId].status === "cleared");
      if (allDone) {
        return {
          ...s,
          clearingMasu: null,
          currentMasu: 4,
          phase: "complete",
          masu: {
            ...s.masu,
            4: { ...s.masu[4], stepId: "circles", status: "cleared" },
          },
        };
      }
      const next = (cleared + 1) as AxisMasuId;
      const entryStep = next === 2 ? "target" : next === 3 ? "candidates" : "process";
      return {
        ...s,
        clearingMasu: null,
        currentMasu: next,
        masu: {
          ...s.masu,
          [next]: {
            ...s.masu[next],
            stepId: entryStep,
            status: "in_progress",
          },
        },
      };
    });
  }, []);

  let body: ReactNode = null;
  let footer: ReactNode = null;
  let onBack: (() => void) | undefined;
  let hideChrome = false;

  if (state.phase === "paused") {
    hideChrome = true;
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>ここまで保存しました</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">続きから、いつでも戻れます。</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label="続きから再開" onClick={resume} />
        <button type="button" onClick={onExit} className="min-h-12 text-[13px] text-[var(--why-muted)]">
          閉じる
        </button>
      </div>
    );
  } else if (!state.overviewSeen || stepId === "overview") {
    hideChrome = true;
    body = (
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto py-6">
        <WhyQuestionTitle>軸づくりロードマップ</WhyQuestionTitle>
        <p className="mt-3 text-center text-[13px] text-[var(--why-muted)]">
          まず①で軸の一文を確定します。下書きの書き直しは自由です。
        </p>
        <div className="mt-8 flex flex-col items-center gap-5">
          {AXIS_MASU_META.map((m) => (
            <div key={m.id} className="flex flex-col items-center">
              <RoadmapPathNode
                tone={m.id === 1 ? "active" : "upcoming"}
                sparkle={m.id === 1 && !reduceMotion}
              >
                <span className="text-[12px] font-bold text-white">{m.id}</span>
              </RoadmapPathNode>
              <p className="mt-2 text-[13px] font-medium text-[var(--why-text)]">{m.title}</p>
              <p className="text-[11px] text-[var(--why-muted)]">{m.minutes}</p>
            </div>
          ))}
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="① Why を始める"
        onClick={() =>
          setState((s) => ({
            ...s,
            overviewSeen: true,
            currentMasu: 1,
            masu: { ...s.masu, 1: { ...s.masu[1], stepId: "board", status: "in_progress" } },
          }))
        }
      />
    );
  } else if (masuId === 1 && !isWhyConfirmed(state)) {
    hideChrome = false;
    body = (
      <WhyBoardFlow
        state={state}
        setState={setState}
        ownerId={ownerId}
        reduceMotion={Boolean(reduceMotion)}
        onExit={onExit}
      />
    );
  } else if (masuId >= 2 && !isWhyConfirmed(state)) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>先に軸の一文を確定してください</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">マス①が確定するまで、次のマスは開けません。</p>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="マス①へ戻る"
        onClick={() =>
          setState((s) => ({
            ...s,
            currentMasu: 1,
            masu: { ...s.masu, 1: { ...s.masu[1], stepId: "board", status: "in_progress" } },
          }))
        }
      />
    );
  } else if (masuId === 2 && (stepId === "target" || state.masu[2].status === "available")) {
    if (stepId === "target" || state.masu[2].stepId === "target") {
      body = (
        <div className="flex min-h-0 flex-1 flex-col pt-2">
          <WhyQuestionTitle>あなたが向き合いたいのは、どんな人？</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            選択肢で下書きをつくり、自分の言葉で一文にします（AIなし）。
          </p>
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
            <WhyOptionList
              options={TARGET_ATTRIBUTES}
              selectedIds={draftMulti}
              multi
              maxSelect={4}
              onToggle={(id) =>
                setDraftMulti((prev) =>
                  prev.includes(id)
                    ? prev.filter((x) => x !== id)
                    : prev.length >= 4
                      ? prev
                      : [...prev, id],
                )
              }
            />
            <FreeText
              label="ターゲットの一文"
              value={draftText}
              onChange={setDraftText}
            />
          </div>
        </div>
      );
      footer = (
        <WhyPrimaryButton
          label="次へ"
          disabled={!draftText.trim()}
          onClick={() => {
            setState((s) => ({
              ...s,
              target: {
                sentence: draftText.trim(),
                attributeIds: draftMulti,
                isDraft: false,
              },
            }));
            setDraftMulti([]);
            setDraftText("");
            setStep(2, "methods");
          }}
        />
      );
    }
  }

  // Masu 2 continued + 3 + 4 handled below if body still null
  if (!body && masuId === 2 && stepId === "methods") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>調べ方を選ぶ</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
          机上調査を最低1つ（最大3）。ヒアリングは任意です。
        </p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={RESEARCH_METHODS.map((m) => ({
              id: m.id,
              label: `${m.label}${m.optional ? "（任意）" : ""}`,
              scene: `${m.minutes} / ${m.difficulty} — ${m.scene}`,
            }))}
            selectedIds={draftMulti.length ? draftMulti : state.researchMethods}
            multi
            maxSelect={3}
            onToggle={(id) =>
              setDraftMulti((prev) => {
                const base = prev.length ? prev : state.researchMethods;
                if (base.includes(id)) return base.filter((x) => x !== id);
                if (base.length >= 3) return base;
                return [...base, id];
              })
            }
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="調べる"
        disabled={
          !(draftMulti.length || state.researchMethods.length) ||
          !(draftMulti.length ? draftMulti : state.researchMethods).some(
            (id) => id !== "hearing",
          )
        }
        onClick={() => {
          const ids = (draftMulti.length ? draftMulti : state.researchMethods).filter(Boolean);
          setState((s) => ({ ...s, researchMethods: ids }));
          setDraftMulti([]);
          setStep(2, "record");
        }}
      />
    );
  } else if (!body && masuId === 2 && stepId === "record") {
    const method = RESEARCH_METHODS.find((m) => m.id === state.researchMethods[0]) ?? RESEARCH_METHODS[0];
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
        <WhyQuestionTitle>調べて記録する</WhyQuestionTitle>
        <p className="mt-2 text-[13px] text-[var(--why-muted)]">{method.label}</p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-[13px] text-[var(--why-text)]">
          {method.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {method.links.map((l) => (
          <a
            key={l.url}
            href={l.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block text-[12px] text-[var(--why-muted)] underline"
          >
            {l.label}（取得日 {l.retrievedAt}）
          </a>
        ))}
        {method.id === "hearing" ? (
          <div className="mt-4 rounded-xl border border-[var(--why-line)] p-3 text-[12px] text-[var(--why-muted)]">
            <p className="whitespace-pre-wrap">{HEARING_REQUEST_TEMPLATE}</p>
            <ul className="mt-2 list-disc pl-4">
              {HEARING_QUESTIONS.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="mt-2">個人が特定できる情報は書かないでください。</p>
          </div>
        ) : null}
        <FreeText label="分かったこと" value={draftContribution} onChange={setDraftContribution} />
        <FreeText label="意外だったこと" value={draftImpact} onChange={setDraftImpact} />
        <FreeText label="まだ分からないこと" value={draftWho} onChange={setDraftWho} />
        <p className="mt-4 text-[12px] text-[var(--why-muted)]">困りごとカテゴリ（最大2）</p>
        <WhyOptionList
          options={PAIN_CATEGORIES}
          selectedIds={draftMulti}
          multi
          maxSelect={2}
          onToggle={(id) =>
            setDraftMulti((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? prev : [...prev, id],
            )
          }
        />
        <button
          type="button"
          disabled={loadingAi}
          onClick={async () => {
            setLoadingAi(true);
            try {
              const res = await fetch("/api/axis/research-sources", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  axisLine: axisLineOf(state),
                  targetSentence: state.target?.sentence,
                  methodIds: state.researchMethods,
                }),
              });
              const data = (await res.json()) as {
                sources?: Array<{
                  id?: string;
                  title: string;
                  url: string;
                  note: string;
                  retrievedAt: string;
                  needsReview: boolean;
                }>;
              };
              setState((s) => ({
                ...s,
                researchSources: (data.sources ?? []).map((src, i) => ({
                  id: src.id ?? `src-${i}`,
                  title: src.title,
                  url: src.url,
                  note: src.note,
                  retrievedAt: src.retrievedAt,
                  needsReview: src.needsReview,
                })),
              }));
            } finally {
              setLoadingAi(false);
            }
          }}
          className="mt-4 min-h-12 text-[13px] font-medium text-[var(--why-accent)]"
        >
          {loadingAi ? "探しています…" : "調べ物を手伝ってもらう（任意）"}
        </button>
        {state.researchSources.length ? (
          <ul className="mt-3 space-y-2 text-[12px]">
            {state.researchSources.map((s) => (
              <li key={s.id} className="border-t border-[var(--why-line)] pt-2">
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                  {s.title}
                </a>
                <p className="text-[var(--why-muted)]">
                  {s.note} / {s.retrievedAt}
                  {s.needsReview ? " / 要確認" : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="記録して整理へ"
        disabled={!draftContribution.trim() || !draftMulti.length}
        onClick={() => {
          setState((s) => ({
            ...s,
            researchRecords: [
              ...s.researchRecords,
              {
                id: crypto.randomUUID(),
                methodId: method.id,
                learned: draftContribution.trim(),
                surprised: draftImpact.trim(),
                unknown: draftWho.trim(),
                categories: draftMulti,
                createdAt: new Date().toISOString(),
              },
            ],
          }));
          setDraftContribution("");
          setDraftImpact("");
          setDraftWho("");
          setDraftMulti([]);
          setStep(2, "pain");
        }}
      />
    );
  } else if (!body && masuId === 2 && stepId === "pain") {
    const ranked = aggregatePainCategories(state.researchRecords);
    const pool =
      ranked.filter((r) => r.count >= 2).slice(0, 3).length > 0
        ? ranked.filter((r) => r.count >= 2).slice(0, 3)
        : ranked;
    const options =
      pool.length > 0
        ? pool.map((p) => ({
            id: p.categoryId,
            label: PAIN_CATEGORIES.find((c) => c.id === p.categoryId)?.label ?? p.categoryId,
            scene: `${p.count}件の記録`,
          }))
        : PAIN_CATEGORIES;
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>いちばん向き合いたい困りごとは？</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
          仮でOKです。記録が少なくても選べます。
        </p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={options}
            selectedIds={draftMulti}
            onToggle={(id) => setDraftMulti([id])}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="情報収集を終える"
        disabled={!draftMulti.length}
        onClick={() => {
          const selected = draftMulti[0];
          const label =
            PAIN_CATEGORIES.find((c) => c.id === selected)?.label ?? selected;
          setState((s) => {
            const pains = aggregatePainCategories(s.researchRecords).map((p) => ({
              categoryId: p.categoryId,
              count: p.count,
              selected: p.categoryId === selected,
            }));
            return clearMasu({ ...s, painPoints: pains }, 2, label);
          });
          setDraftMulti([]);
        }}
      />
    );
  } else if (!body && masuId === 3) {
    if (stepId === "candidates" || state.masu[3].status === "available") {
      const ensureCandidates = async () => {
        if (state.whatCandidates.length >= 3) return;
        setLoadingAi(true);
        try {
          const res = await fetch("/api/axis/what-candidates", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              axisLine: axisLineOf(state),
              targetSentence: state.target?.sentence,
              painLabel: PAIN_CATEGORIES.find(
                (c) => c.id === state.painPoints.find((p) => p.selected)?.categoryId,
              )?.label,
              rejectReasons,
            }),
          });
          const data = (await res.json()) as { candidates?: AxisWhatCandidate[] };
          setState((s) => ({
            ...s,
            whatCandidates: data.candidates?.length
              ? data.candidates
              : pickFixedWhatCandidates(),
            masu: { ...s.masu, 3: { ...s.masu[3], stepId: "candidates", status: "in_progress" } },
          }));
        } finally {
          setLoadingAi(false);
        }
      };
      if (!state.whatCandidates.length && !loadingAi) {
        void ensureCandidates();
      }
      body = (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <WhyQuestionTitle>作るものの種（仮）を選ぶ</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            今の仮の答えでOKです。試しながら変えていきます。
          </p>
          <p className="mt-3 text-[12px] text-[var(--why-muted)]">
            困りごと:{" "}
            {PAIN_CATEGORIES.find(
              (c) => c.id === state.painPoints.find((p) => p.selected)?.categoryId,
            )?.label ?? "—"}
          </p>
          {loadingAi ? (
            <p className="mt-8 text-center text-[13px] text-[var(--why-muted)]">候補を用意しています…</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {state.whatCandidates.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setState((s) => ({
                        ...s,
                        what: {
                          form: c.form,
                          name: c.name,
                          text: c.summary,
                          baseCandidateId: c.id,
                          isDraft: true,
                        },
                      }));
                      setStep(3, "edit");
                    }}
                    className="min-h-12 w-full border-t border-[var(--why-line)] px-1 py-3 text-left"
                  >
                    <span className="block text-[11px] text-[var(--why-muted)]">
                      {SHAPE_FORM_LABEL[c.form]}
                      {c.needsReview ? " ・要確認" : ""}
                    </span>
                    <span className="mt-1 block font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">
                      {c.name}
                    </span>
                    <span className="mt-1 block text-[13px] text-[var(--why-muted)]">{c.summary}</span>
                    <a
                      href={c.exampleUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1 block text-[12px] underline"
                    >
                      近い実在例: {c.exampleName}
                    </a>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="mt-4 min-h-12 text-[13px] text-[var(--why-muted)]"
            disabled={state.whatRejectRounds >= 3 || loadingAi}
            onClick={() => {
              setRejectReasons(["wrong_way"]);
              setState((s) => ({
                ...s,
                whatCandidates: [],
                whatRejectRounds: s.whatRejectRounds + 1,
              }));
            }}
          >
            どれも違う（最大3回）
          </button>
        </div>
      );
    } else if (stepId === "edit" && state.what) {
      body = (
        <div className="flex min-h-0 flex-1 flex-col pt-2">
          <WhyQuestionTitle>自分の言葉に直す（任意）</WhyQuestionTitle>
          <FreeText
            label="名前"
            value={draftText || state.what.name}
            onChange={setDraftText}
          />
          <label className="mt-4 block">
            <span className="text-[12px] text-[var(--why-muted)]">一言</span>
            <textarea
              value={draftContribution || state.what.text}
              onChange={(e) => setDraftContribution(e.target.value.slice(0, 300))}
              rows={4}
              className="mt-1.5 min-h-[6rem] w-full rounded-xl border border-[var(--why-line)] bg-[var(--why-surface)] px-3 py-2 text-[15px]"
            />
          </label>
        </div>
      );
      footer = (
        <WhyPrimaryButton
          label="What（仮）を保存"
          onClick={() => {
            const name = (draftText || state.what!.name).trim();
            const text = (draftContribution || state.what!.text).trim();
            setState((s) =>
              clearMasu(
                {
                  ...s,
                  what: { ...s.what!, name, text, isDraft: true },
                },
                3,
                name.slice(0, 10),
              ),
            );
            setDraftText("");
            setDraftContribution("");
          }}
        />
      );
    }
  } else if (!body && masuId === 4) {
    if (stepId === "circles" || ([1, 2, 3, 4].every((id) => state.masu[id as AxisMasuId].status === "cleared") && stepId === "circles")) {
      body = (
        <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto pt-4">
          <WhyQuestionTitle>あなたの3つの輪</WhyQuestionTitle>
          <div className="mt-6 space-y-5 text-center">
            <div>
              <p className="text-[11px] text-[var(--why-accent)]">Why</p>
              <p className="mt-1 font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">
                {axisLineOf(state) || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--why-muted)]">What</p>
              <p className="mt-1 text-[14px]">
                {state.what?.name || "—"}
                {state.what?.isDraft ? "（仮）" : ""}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--why-muted)]">How</p>
              <p className="mt-1 text-[14px]">
                {state.how?.label || "—"}
                {state.how?.isDraft ? "（仮）" : ""}
              </p>
            </div>
          </div>
          <p className="mt-8 text-[12px] text-[var(--why-muted)]">
            診断ではありません。あなたが選んだ言葉、書いた言葉です。
          </p>
        </div>
      );
      footer = (
        <div className="flex flex-col gap-2">
          <WhyPrimaryButton label="プロジェクトへ進む" onClick={onExit} />
          <button type="button" onClick={onExit} className="min-h-12 text-[13px] text-[var(--why-muted)]">
            閉じる
          </button>
        </div>
      );
    } else {
      const form = state.what?.form ?? "app";
      const process = HOW_PROCESS[form];
      const methods = methodsForForm(form);
      const hint = contributionLabel(state.theme.contributionWordId);
      body = (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <WhyQuestionTitle>最初の一手を選ぶ</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            {process.label}: {process.stages.join(" → ")}
          </p>
          <ul className="mt-4">
            {methods.map((m) => {
              const near =
                hint &&
                m.contributionHints.some(
                  (h) => CONTRIBUTION_WORDS.find((w) => w.id === h)?.label === hint || h === state.theme.contributionWordId,
                );
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setState((s) =>
                        clearMasu(
                          {
                            ...s,
                            how: {
                              stageId: process.stageId,
                              optionId: m.id,
                              label: m.label,
                              steps: m.steps,
                              isDraft: false,
                            },
                          },
                          4,
                          m.label.slice(0, 12),
                        ),
                      );
                    }}
                    className="min-h-12 w-full border-t border-[var(--why-line)] px-1 py-3 text-left"
                  >
                    <span className="block text-[15px] font-medium">{m.label}</span>
                    {near ? (
                      <span className="mt-1 block text-[11px] text-[var(--why-accent)]">
                        あなたが選んだ「{hint}」に近い方法
                      </span>
                    ) : null}
                    <span className="mt-1 block text-[12px] text-[var(--why-muted)]">
                      {m.minutes} / {m.difficulty} / {m.cost}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
  }

  if (!body) {
    // default: jump into current masu entry step
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>{AXIS_MASU_META[masuId - 1]?.title}</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">続きから進めます。</p>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="進む"
        onClick={() => {
          if (masuId === 2) setStep(2, "target");
          else if (masuId === 3) setStep(3, "candidates");
          else if (masuId === 4) setStep(4, "process");
          else setStep(1, "board");
        }}
      />
    );
  }

  const progress =
    ([1, 2, 3, 4].filter((id) => state.masu[id as AxisMasuId].status === "cleared").length +
      (state.masu[masuId].status === "in_progress" ? 0.35 : 0)) /
    4;

  return (
    <>
      <WhyShell
        progress={Math.min(1, progress)}
        hideChrome={hideChrome}
        onBack={
          hideChrome
            ? undefined
            : () => {
                const params = new URLSearchParams(window.location.search);
                if (params.get("slot") || params.get("flow")) {
                  window.history.back();
                  return;
                }
                if (masuId === 1) onExit();
                else onBack?.();
              }
        }
        onPause={hideChrome || state.clearingMasu ? undefined : pause}
        footer={footer}
      >
        {stickyWhy ? (
          <p className="shrink-0 pt-1 text-center text-[11px] leading-snug text-[var(--why-muted)]">
            軸: {stickyWhy}
          </p>
        ) : null}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${masuId}-${stepId}`}
            className="flex min-h-0 flex-1 flex-col"
            {...(reduceMotion ? {} : fade)}
          >
            {body}
          </motion.div>
        </AnimatePresence>
      </WhyShell>
      {state.clearingMasu ? (
        <AxisClearCeremony
          state={state}
          clearingMasu={state.clearingMasu}
          onDone={finishClear}
        />
      ) : null}
      {rereadDue(state) && !state.clearingMasu ? (
        <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-[520px] rounded-2xl bg-[var(--why-bg,#F8F8F5)] p-5">
            <WhyQuestionTitle>今も本当ですか?</WhyQuestionTitle>
            <p className="mt-3 text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">
              {axisLineOf(state)}
            </p>
            <div className="mt-4">
              <WhyOptionList
                options={[
                  { id: "yes", label: "はい" },
                  { id: "different", label: "少し違う" },
                ]}
                selectedIds={rereadPick ? [rereadPick] : []}
                onToggle={(id) => setRereadPick(id === "yes" ? "yes" : "different")}
              />
            </div>
            {rereadPick === "different" ? (
              <label className="mt-3 block">
                <span className="text-[12px] text-[var(--why-muted)]">補足メモ（任意）</span>
                <input
                  value={rereadNote}
                  onChange={(e) => setRereadNote(e.target.value.slice(0, 200))}
                  className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] outline-none"
                />
              </label>
            ) : null}
            <div className="mt-4">
              <WhyPrimaryButton
                label="記録する"
                disabled={!rereadPick}
                onClick={() => {
                  if (!rereadPick) return;
                  setState((s) => recordWhyReview(s, rereadPick, rereadNote));
                  setRereadPick(null);
                  setRereadNote("");
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
