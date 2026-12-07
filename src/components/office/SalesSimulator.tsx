"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  SALES_SIM,
  simulateSales,
  visibleCustomerCount,
  type SalesSimResult,
} from "@/lib/office/salesSim";
import { playOfficeSfx } from "@/lib/office/sfx";

type Phase = "idle" | "running" | "result";

type Walker = {
  id: string;
  emoji: string;
  lane: number;
  delay: number;
};

type Coin = {
  id: string;
  x: number;
  y: number;
};

const CUSTOMER_EMOJIS = ["🧑", "👩", "🧔", "👧", "🧒", "👵", "👨", "👱"];

type Props = {
  companyName: string;
  tutorialOpen: boolean;
  onTutorialOpenChange: (open: boolean) => void;
  onTutorialDismiss?: () => void;
};

export function SalesSimulator({
  companyName,
  tutorialOpen,
  onTutorialOpenChange,
  onTutorialDismiss,
}: Props) {
  const reduce = useReducedMotion();
  const priceId = useId();
  const adId = useId();
  const [price, setPrice] = useState<number>(SALES_SIM.priceDefault);
  const [adSpend, setAdSpend] = useState<number>(SALES_SIM.adDefault);
  const [phase, setPhase] = useState<Phase>("idle");
  const [displayRevenue, setDisplayRevenue] = useState(0);
  const [displayCustomers, setDisplayCustomers] = useState(0);
  const [walkers, setWalkers] = useState<Walker[]>([]);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [result, setResult] = useState<SalesSimResult | null>(null);
  const timers = useRef<number[]>([]);
  const phaseRef = useRef<Phase>("idle");
  const stageRef = useRef<HTMLDivElement | null>(null);

  const forecast = useMemo(() => simulateSales({ price, adSpend }), [price, adSpend]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, []);

  function clearTimers() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }

  function schedule(fn: () => void, ms: number) {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  }

  function startRun() {
    if (phaseRef.current === "running") return;
    clearTimers();
    const next = simulateSales({ price, adSpend });
    setResult(next);
    phaseRef.current = "running";
    setPhase("running");
    setDisplayRevenue(0);
    setDisplayCustomers(0);
    setCoins([]);
    playOfficeSfx("enter");
    stageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

    const n = reduce ? 0 : visibleCustomerCount(next.customers);
    const span = SALES_SIM.runMs * 0.72;
    const list: Walker[] = Array.from({ length: n }, (_, i) => ({
      id: `w-${i}-${Date.now()}`,
      emoji: CUSTOMER_EMOJIS[i % CUSTOMER_EMOJIS.length]!,
      lane: i % 3,
      delay: n <= 1 ? 0 : (i / (n - 1)) * span,
    }));
    setWalkers(list);

    if (reduce) {
      setDisplayCustomers(next.customers);
      setDisplayRevenue(next.revenue);
      schedule(() => {
        phaseRef.current = "result";
        setPhase("result");
        playOfficeSfx(next.profit >= 20_000 ? "level" : "coin");
      }, 400);
      return;
    }

    const purchaseTimes = list.map((w) => w.delay + 1100);
    purchaseTimes.forEach((at, i) => {
      schedule(() => {
        const progress = (i + 1) / Math.max(1, list.length);
        setDisplayCustomers(Math.max(1, Math.round(next.customers * progress)));
        setDisplayRevenue(Math.round(next.revenue * progress));
        setCoins((prev) => [
          ...prev.slice(-8),
          {
            id: `c-${i}-${Date.now()}`,
            x: 28 + (i % 5) * 14,
            y: 42 + (i % 3) * 10,
          },
        ]);
        playOfficeSfx("coin");
      }, at);
    });

    schedule(() => {
      setDisplayCustomers(next.customers);
      setDisplayRevenue(next.revenue);
      setWalkers([]);
      phaseRef.current = "result";
      setPhase("result");
      playOfficeSfx(next.profit >= 20_000 ? "level" : "coin");
    }, SALES_SIM.runMs);
  }

  function resetToIdle() {
    clearTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    setWalkers([]);
    setCoins([]);
    setResult(null);
    setDisplayRevenue(0);
    setDisplayCustomers(0);
    stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const busy = phase === "running";
  const showLive = phase === "running" || phase === "result";

  return (
    <div className="space-y-3">
      <div className="ob-panel overflow-hidden p-4">
        <p className="ob-title text-lg text-[var(--ob-gold)]">{companyName}</p>
        <p className="mt-1 text-xs text-[var(--ob-muted)]">売上シミュレーター · 売上＝客数×客単価</p>

        <details
          className="mt-3 rounded-xl border border-[var(--ob-border)] bg-black/15 px-3 py-2"
          open={tutorialOpen}
          onToggle={(e) => {
            const open = e.currentTarget.open;
            onTutorialOpenChange(open);
            if (!open) onTutorialDismiss?.();
          }}
        >
          <summary className="cursor-pointer list-none py-1 text-sm font-bold text-[var(--ob-text)] [&::-webkit-details-marker]:hidden">
            <span className="inline-flex w-full items-center justify-between gap-2">
              はじめての営業
              <span className="text-[11px] font-semibold text-[var(--ob-muted)]">
                {tutorialOpen ? "とじる" : "ひらく"}
              </span>
            </span>
          </summary>
          <ol className="mt-2 list-decimal space-y-1.5 pb-1 pl-4 text-sm leading-relaxed text-[var(--ob-muted)]">
            <li>スライダーで「価格」と「広告費」を決める</li>
            <li>価格を上げると客数が減る（需要曲線）</li>
            <li>「営業スタート」でお客さんが来店し、売上が積み上がる</li>
          </ol>
        </details>
      </div>

      <div className="ob-panel relative overflow-hidden p-4 pb-20">
        <div
          ref={stageRef}
          className="relative h-[148px] overflow-hidden rounded-2xl border border-[var(--ob-border)]"
          style={{
            background:
              "linear-gradient(180deg, var(--ob-sky) 0%, color-mix(in srgb, var(--ob-panel) 70%, #000) 58%, #1a1428 100%)",
          }}
        >
          {/* storefront */}
          <div className="absolute bottom-0 left-1/2 z-[1] w-[46%] max-w-[160px] -translate-x-1/2">
            <div className="rounded-t-xl border-x-2 border-t-2 border-[var(--ob-border)] bg-[var(--ob-panel)] px-2 pb-1 pt-2 text-center shadow-[0_-4px_20px_rgba(0,0,0,0.25)]">
              <p className="ob-title truncate text-[10px] text-[var(--ob-gold)]">SHOP</p>
              <div
                className="mx-auto mt-1 h-8 w-[70%] rounded-t-md ring-1 ring-[var(--ob-accent)]/40"
                style={{ background: "color-mix(in srgb, var(--ob-accent) 35%, transparent)" }}
              />
            </div>
          </div>

          {/* path */}
          <div
            className="absolute inset-x-0 bottom-0 h-10"
            style={{ background: "color-mix(in srgb, #5c4a32 55%, transparent)" }}
          />

          <AnimatePresence>
            {walkers.map((w) => (
              <motion.span
                key={w.id}
                className="pointer-events-none absolute z-[2] text-[28px] drop-shadow"
                style={{ bottom: 18 + w.lane * 10 }}
                initial={{ left: "-12%", opacity: 0, scale: 0.8 }}
                animate={{
                  left: ["-12%", "42%", "50%"],
                  opacity: [0, 1, 0],
                  scale: [0.8, 1, 0.9],
                }}
                transition={{
                  duration: 1.35,
                  delay: w.delay / 1000,
                  ease: "easeInOut",
                  times: [0, 0.72, 1],
                }}
                aria-hidden
              >
                {w.emoji}
              </motion.span>
            ))}
          </AnimatePresence>

          <AnimatePresence>
            {coins.map((c) => (
              <motion.span
                key={c.id}
                className="pointer-events-none absolute z-[3] text-xl"
                style={{ left: `${c.x}%`, top: `${c.y}%` }}
                initial={{ y: 0, opacity: 1, scale: 0.6 }}
                animate={{ y: -56, opacity: 0, scale: 1.15 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                onAnimationComplete={() => {
                  setCoins((prev) => prev.filter((x) => x.id !== c.id));
                }}
                aria-hidden
              >
                🪙
              </motion.span>
            ))}
          </AnimatePresence>

          <div className="absolute left-3 top-3 z-[2]">
            <p className="text-[10px] font-bold tracking-wide text-[var(--ob-muted)]">いまの売上</p>
            <motion.p
              key={showLive ? displayRevenue : forecast.revenue}
              className="ob-num text-2xl font-bold text-[var(--ob-accent)]"
              initial={phase === "running" ? { scale: 1.08 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
            >
              ¥{(showLive ? displayRevenue : forecast.revenue).toLocaleString("ja-JP")}
            </motion.p>
            <p className="mt-0.5 text-[11px] text-[var(--ob-muted)]">
              {showLive ? displayCustomers : forecast.customers}人 × ¥
              {forecast.unitPrice.toLocaleString("ja-JP")}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block" htmlFor={priceId}>
            <span className="flex items-end justify-between gap-2">
              <span className="text-sm font-bold text-[var(--ob-text)]">価格（客単価）</span>
              <span className="ob-num text-base font-bold text-[var(--ob-gold)]">
                ¥{price.toLocaleString("ja-JP")}
              </span>
            </span>
            <input
              id={priceId}
              type="range"
              min={SALES_SIM.priceMin}
              max={SALES_SIM.priceMax}
              step={SALES_SIM.priceStep}
              value={price}
              disabled={busy}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="mt-2 h-3 w-full cursor-pointer appearance-none rounded-full bg-[var(--ob-border)] accent-[var(--ob-accent)] disabled:opacity-50"
            />
            <span className="mt-1 flex justify-between text-[10px] text-[var(--ob-muted)]">
              <span>安い→客↑</span>
              <span>高い→客↓</span>
            </span>
          </label>

          <label className="block" htmlFor={adId}>
            <span className="flex items-end justify-between gap-2">
              <span className="text-sm font-bold text-[var(--ob-text)]">広告費</span>
              <span className="ob-num text-base font-bold text-[var(--ob-mint)]">
                ¥{adSpend.toLocaleString("ja-JP")}
              </span>
            </span>
            <input
              id={adId}
              type="range"
              min={SALES_SIM.adMin}
              max={SALES_SIM.adMax}
              step={SALES_SIM.adStep}
              value={adSpend}
              disabled={busy}
              onChange={(e) => setAdSpend(Number(e.target.value))}
              className="mt-2 h-3 w-full cursor-pointer appearance-none rounded-full bg-[var(--ob-border)] accent-[var(--ob-mint)] disabled:opacity-50"
            />
            <span className="mt-1 flex justify-between text-[10px] text-[var(--ob-muted)]">
              <span>0</span>
              <span>認知アップ→客↑</span>
            </span>
          </label>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Metric label="予想客数" value={`${forecast.customers}`} />
          <Metric label="客単価" value={`¥${forecast.unitPrice.toLocaleString("ja-JP")}`} />
          <Metric label="予想売上" value={`¥${forecast.revenue.toLocaleString("ja-JP")}`} accent />
        </div>
      </div>

      {phase !== "result" ? (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-1 px-1 pt-1">
          <button
            type="button"
            className="ob-btn min-h-[56px] w-full text-base shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
            disabled={busy}
            onClick={startRun}
          >
            {busy ? "営業中…" : "営業スタート"}
          </button>
        </div>
      ) : null}

      <AnimatePresence>
        {phase === "result" && result ? (
          <motion.div
            className="ob-panel space-y-3 p-4"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            <p className="ob-title text-center text-sm text-[var(--ob-gold)]">営業レポート</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Metric label="売上" value={`¥${result.revenue.toLocaleString("ja-JP")}`} accent />
              <Metric label="客数" value={`${result.customers}`} />
              <Metric label="客単価" value={`¥${result.unitPrice.toLocaleString("ja-JP")}`} />
            </div>
            <p className="rounded-xl bg-black/20 px-3 py-3 text-sm leading-relaxed text-[var(--ob-text)]">
              {result.feedback}
            </p>
            <p className="text-center text-[11px] text-[var(--ob-muted)]">
              利益めやす ¥{result.profit.toLocaleString("ja-JP")}（売上−広告費）
            </p>
            <button
              type="button"
              className="ob-btn min-h-[52px] w-full text-base"
              onClick={resetToIdle}
            >
              もう一度シミュレーション
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Metric({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[var(--ob-border)] bg-black/10 px-2 py-2.5">
      <p className="text-[10px] font-bold text-[var(--ob-muted)]">{label}</p>
      <p
        className={`ob-num mt-0.5 text-sm font-bold ${
          accent ? "text-[var(--ob-accent)]" : "text-[var(--ob-text)]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
