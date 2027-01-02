"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminStatsPayload } from "@/lib/admin/types";
import type { Session } from "@supabase/supabase-js";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderKanban,
  Heart,
  LayoutDashboard,
  MessageCircle,
  Presentation,
  RefreshCw,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

type Props = {
  session: Session;
  language: "ja" | "en";
  /** 設定ページ用：KPI 3つだけ表示し、詳細は展開で見せる */
  compact?: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  child: "子ども",
  parent: "保護者",
  investor: "投資家/起業家",
  admin: "運営管理者",
};

function formatDateTime(iso: string | null, locale: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(locale, {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function AppAdminDashboard({ session, language, compact = false }: Props) {
  const [expanded, setExpanded] = useState(!compact);
  const locale = language === "ja" ? "ja-JP" : "en-US";
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false);
  const [purgeConfirmText, setPurgeConfirmText] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stats", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const body = (await res.json()) as AdminStatsPayload & { error?: string };
      if (!res.ok) {
        setError(body.error ?? `HTTP ${res.status}`);
        setStats(null);
        return;
      }
      setStats(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "読み込みに失敗しました");
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [session.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function deleteUsers(body: { userId?: string; purgeOthers?: boolean; deleteVirtualDemo?: boolean }) {
    setActionMessage("");
    const id = body.userId;
    if (id) setDeletingId(id);
    else setPurging(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        error?: string;
        deletedCount?: number;
        failed?: Array<{ id: string; message: string }>;
      };
      if (!res.ok) {
        setActionMessage(data.error ?? `HTTP ${res.status}`);
        return;
      }
      const failed = data.failed?.length ?? 0;
      const ok = data.deletedCount ?? 0;
      setActionMessage(
        language === "ja"
          ? `${ok} 件のユーザーを削除しました。${failed > 0 ? `（${failed} 件は失敗）` : ""}`
          : `Deleted ${ok} user(s).${failed > 0 ? ` (${failed} failed)` : ""}`,
      );
      setPurgeConfirmOpen(false);
      setPurgeConfirmText("");
      await load();
    } catch (e) {
      setActionMessage(e instanceof Error ? e.message : language === "ja" ? "削除に失敗しました" : "Delete failed");
    } finally {
      setDeletingId(null);
      setPurging(false);
    }
  }

  const ja = language === "ja";
  const title = ja ? "運営ダッシュボード" : "Admin dashboard";
  const subtitle = ja ? "登録ユーザー数・ロール内訳・直近の利用状況" : "User counts, roles, and recent activity";

  const statCards = stats
    ? [
        { label: ja ? "登録ユーザー" : "Users", value: stats.totals.authUsers, icon: Users, primary: true },
        { label: ja ? "7日以内ログイン" : "Active (7d)", value: stats.activeLast7Days, icon: Activity, primary: true },
        { label: ja ? "プロフィール" : "Profiles", value: stats.totals.profiles, icon: UserRound },
        { label: ja ? "プロジェクト" : "Projects", value: stats.totals.projects, icon: FolderKanban },
        { label: ja ? "記事" : "Articles", value: stats.totals.articles, icon: FileText },
        { label: ja ? "ピッチ" : "Pitches", value: stats.totals.pitches, icon: Presentation },
        { label: ja ? "チャット" : "Chat msgs", value: stats.totals.chatMessages, icon: MessageCircle },
        { label: ja ? "フォロー" : "Follows", value: stats.totals.follows, icon: Heart },
      ]
    : [];

  const roleTotal = stats ? stats.roleBreakdown.reduce((s, r) => s + r.count, 0) : 0;
  const signupMax = stats ? Math.max(1, ...stats.signupsLast14Days.map((r) => r.count)) : 1;
  const weekSignups = stats ? stats.signupsLast14Days.slice(-7).reduce((s, r) => s + r.count, 0) : 0;
  const signupSum = stats ? stats.signupsLast14Days.reduce((s, r) => s + r.count, 0) : 0;

  const sectionClass = "rounded-2xl border border-neutral-200 bg-white p-4";
  const sectionTitle = "text-sm font-bold text-neutral-900";

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 p-4 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold leading-tight">{title}</p>
              <p className="mt-0.5 text-xs text-white/80">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label={ja ? "再読み込み" : "Refresh"}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/20 px-3 text-xs font-semibold text-white transition hover:bg-white/30 disabled:opacity-60"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? (ja ? "更新中" : "Loading") : ja ? "更新" : "Refresh"}
          </button>
        </div>
        {stats && compact ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: ja ? "登録ユーザー" : "Users", value: stats.totals.authUsers.toLocaleString(locale) },
              { label: ja ? "7日アクティブ" : "Active 7d", value: stats.activeLast7Days.toLocaleString(locale) },
              { label: ja ? "今週の新規" : "New 7d", value: `+${weekSignups}` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white/15 px-2.5 py-2">
                <p className="truncate text-[11px] text-white/80">{k.label}</p>
                <p className="text-xl font-extrabold tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>
        ) : null}
        {compact && stats ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-white py-2.5 text-sm font-semibold text-violet-800 transition active:scale-[0.99]"
          >
            {expanded
              ? ja ? "詳細を閉じる" : "Hide details"
              : ja ? "詳細を見る（ロール・ユーザー管理）" : "Details (roles & users)"}
            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        ) : null}
        {stats && expanded ? (
          <p className="mt-3 text-[11px] text-white/70">
            {ja ? "集計時刻" : "Generated"}: {formatDateTime(stats.generatedAt, locale)}
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="flex gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">{error}</p>
            {error.includes("SERVICE_ROLE") ? (
              <p className="mt-1 text-xs">
                Vercel の環境変数に <code className="rounded bg-rose-100 px-1">SUPABASE_SERVICE_ROLE_KEY</code> を追加してください。
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {actionMessage ? (
        <div className="flex gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{actionMessage}</p>
        </div>
      ) : null}

      {!stats && loading && !error ? (
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-neutral-100" />
          ))}
        </div>
      ) : null}

      {stats && expanded ? (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className={`rounded-2xl border p-3 ${
                    card.primary ? "border-violet-200 bg-violet-50" : "border-neutral-200 bg-white"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Icon className={`h-3.5 w-3.5 ${card.primary ? "text-violet-600" : "text-neutral-400"}`} />
                    <p className="text-xs font-medium text-neutral-500">{card.label}</p>
                  </div>
                  <p
                    className={`mt-1 text-2xl font-bold tabular-nums ${
                      card.primary ? "text-violet-700" : "text-neutral-900"
                    }`}
                  >
                    {card.value.toLocaleString(locale)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Roles */}
          <div className={sectionClass}>
            <p className={sectionTitle}>{ja ? "ロール内訳" : "Roles"}</p>
            {stats.roleBreakdown.length === 0 ? (
              <p className="mt-2 text-sm text-neutral-400">—</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {stats.roleBreakdown.map((r) => {
                  const pct = roleTotal ? Math.round((r.count / roleTotal) * 100) : 0;
                  return (
                    <li key={r.role}>
                      <div className="flex justify-between text-sm">
                        <span className="text-neutral-700">{ROLE_LABELS[r.role] ?? r.role}</span>
                        <span className="tabular-nums font-semibold text-neutral-900">
                          {r.count}
                          <span className="ml-1 text-xs font-normal text-neutral-400">{pct}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Signups */}
          <div className={sectionClass}>
            <div className="flex items-baseline justify-between">
              <p className={sectionTitle}>{ja ? "新規登録（14日）" : "Signups (14d)"}</p>
              <p className="text-sm font-semibold tabular-nums text-violet-700">
                {ja ? `計 ${signupSum} 人` : `${signupSum} total`}
              </p>
            </div>
            <div className="mt-3 flex h-24 items-end gap-1">
              {stats.signupsLast14Days.map((row) => (
                <div key={row.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  {row.count > 0 ? (
                    <span className="text-[10px] tabular-nums text-neutral-500">{row.count}</span>
                  ) : null}
                  <div
                    className={`w-full rounded-t ${row.count > 0 ? "bg-violet-500" : "bg-neutral-100"}`}
                    style={{ height: row.count > 0 ? `${Math.max(8, (row.count / signupMax) * 72)}px` : "4px" }}
                    title={`${row.day}: ${row.count}`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-neutral-400">
              <span>{stats.signupsLast14Days[0]?.day.slice(5)}</span>
              <span>{stats.signupsLast14Days[stats.signupsLast14Days.length - 1]?.day.slice(5)}</span>
            </div>
          </div>

          {/* Users */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
              <p className={sectionTitle}>{ja ? "ユーザー一覧" : "Users"}</p>
              <span className="text-xs text-neutral-400">{ja ? "新しい順" : "Newest first"}</span>
            </div>
            <ul className="max-h-[420px] divide-y divide-neutral-100 overflow-auto">
              {stats.recentUsers.map((u) => {
                const isSelf = u.id === session.user.id;
                const name = u.displayName?.trim() || "—";
                return (
                  <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
                      {name === "—" ? "?" : name.slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-neutral-900">{name}</p>
                        {isSelf ? (
                          <span className="shrink-0 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                            {ja ? "自分" : "You"}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-neutral-500">{u.email ?? "—"}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-400">
                        <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-neutral-600">
                          {ROLE_LABELS[u.role] ?? u.role}
                        </span>
                        <span>PJ {u.projectCount}</span>
                        <span>
                          {ja ? "最終" : "Last"} {formatDateTime(u.lastSignInAt, locale)}
                        </span>
                      </div>
                    </div>
                    {!isSelf ? (
                      <button
                        type="button"
                        aria-label={ja ? "削除" : "Delete"}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-rose-500 transition hover:bg-rose-50 disabled:opacity-40"
                        disabled={Boolean(deletingId) || purging}
                        onClick={() => {
                          if (
                            !window.confirm(
                              ja
                                ? `${u.displayName || u.email || u.id} を削除しますか？\n投稿・プロジェクトも消えます。`
                                : `Delete ${u.displayName || u.email || u.id}?`,
                            )
                          ) {
                            return;
                          }
                          void deleteUsers({ userId: u.id });
                        }}
                      >
                        {deletingId === u.id ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Danger zone */}
          <div className="rounded-2xl border border-rose-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              <p className="text-sm font-bold text-rose-700">{ja ? "本番前のデータ整理" : "Pre-launch cleanup"}</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
              {ja
                ? "デモ仮想ユーザーだけ、または管理者以外をすべて削除できます。この操作は取り消せません。"
                : "Delete demo virtual users only, or all except your admin account. This cannot be undone."}
            </p>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50 disabled:opacity-50"
                disabled={purging || Boolean(deletingId)}
                onClick={() => {
                  if (
                    !window.confirm(
                      ja ? "ゆい・みさき等の仮想デモユーザーだけを削除しますか？" : "Delete virtual demo users (Yui, Misaki, etc.)?",
                    )
                  ) {
                    return;
                  }
                  void deleteUsers({ deleteVirtualDemo: true });
                }}
              >
                {ja ? "仮想デモユーザーだけ削除" : "Delete virtual demo users"}
              </button>
              {!purgeConfirmOpen ? (
                <button
                  type="button"
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  disabled={purging || Boolean(deletingId) || stats.totals.authUsers <= 1}
                  onClick={() => setPurgeConfirmOpen(true)}
                >
                  {ja ? "自分以外のユーザーをすべて削除" : "Delete all other users"}
                </button>
              ) : (
                <div className="space-y-2 rounded-xl bg-rose-50 p-3">
                  <p className="text-xs text-rose-800">
                    {ja
                      ? `確認のため「削除」と入力してください（対象: ${Math.max(0, stats.totals.authUsers - 1)} 人）`
                      : `Type 削除 to confirm (${Math.max(0, stats.totals.authUsers - 1)} users)`}
                  </p>
                  <input
                    className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-base text-rose-950 outline-none focus:border-rose-400"
                    value={purgeConfirmText}
                    onChange={(e) => setPurgeConfirmText(e.target.value)}
                    placeholder="削除"
                    autoComplete="off"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-700"
                      disabled={purging}
                      onClick={() => {
                        setPurgeConfirmOpen(false);
                        setPurgeConfirmText("");
                      }}
                    >
                      {ja ? "キャンセル" : "Cancel"}
                    </button>
                    <button
                      type="button"
                      className="rounded-xl bg-rose-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      disabled={purging || purgeConfirmText.trim() !== "削除"}
                      onClick={() => void deleteUsers({ purgeOthers: true })}
                    >
                      {purging ? (ja ? "削除中…" : "Deleting…") : ja ? "実行する" : "Confirm"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
