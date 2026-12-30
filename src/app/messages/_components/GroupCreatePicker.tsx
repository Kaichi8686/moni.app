"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Search, Users, X } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { PeopleListSkeleton } from "@/components/ui/Skeleton";
import { createGroupConversation } from "@/lib/messages/api";
import { clearMailProjectScope, conversationHref } from "@/lib/messages/mailScope";
import { closeProjectCluster } from "@/lib/navigation/projectCluster";
import {
  loadFollowingListRecent,
  loadPeopleByIds,
  type PersonSummary,
} from "@/lib/profile/followActions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";

type Props = {
  currentUserId: string;
  /** プロジェクト側から開いたとき: 選べるのはそのプロジェクトのメンバーだけ */
  project?: { id: string; memberIds: ReadonlySet<string> } | null;
  onClose: () => void;
  onCreated: () => void;
};

const MAX_GROUP_NAME = 40;

/** メッセージタブ: フォロー中の人（プロジェクト側ではそのメンバー）を選んでグループチャットを作成 */
export function GroupCreatePicker({ currentUserId, project, onClose, onCreated }: Props) {
  const { tx } = useI18n();
  const router = useRouter();
  const [peers, setPeers] = useState<PersonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  // 一覧の定期更新で Set が作り直されても読み直さないよう、文字列で比べる
  const projectMemberKey = project ? [...project.memberIds].sort().join(",") : null;

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let cancelled = false;
    void (async () => {
      const list = await (
        projectMemberKey === null
          ? loadFollowingListRecent(client, currentUserId, 200)
          : loadPeopleByIds(client, projectMemberKey.split(",").filter(Boolean))
      ).catch(() => [] as PersonSummary[]);
      if (!cancelled) {
        setPeers(list);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId, projectMemberKey]);

  const peerById = useMemo(() => new Map(peers.map((u) => [u.id, u])), [peers]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedUsers = useMemo(
    () => selected.map((id) => peerById.get(id)).filter((u): u is PersonSummary => Boolean(u)),
    [selected, peerById],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return peers;
    return peers.filter(
      (u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q),
    );
  }, [peers, query]);

  const toggle = (id: string) => {
    setError("");
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const defaultName = useMemo(() => {
    const names = selectedUsers.map((u) => u.displayName);
    if (names.length === 0) return "";
    return names.length <= 3
      ? names.join("、")
      : tx(`${names.slice(0, 3).join("、")} ほか${names.length - 3}人`, `${names.slice(0, 3).join(", ")} +${names.length - 3}`);
  }, [selectedUsers, tx]);

  async function create() {
    if (!supabase || creating || selected.length === 0) return;
    setCreating(true);
    setError("");
    const name = (groupName.trim() || defaultName).slice(0, MAX_GROUP_NAME);
    const convId = await createGroupConversation(supabase, name, selected);
    setCreating(false);
    if (!convId) {
      setError(tx("グループを作成できませんでした", "Could not create the group"));
      return;
    }
    if (!project) {
      clearMailProjectScope();
      closeProjectCluster();
    }
    onCreated();
    router.push(conversationHref(convId, project?.id));
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-create-title"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <h2 id="group-create-title" className="text-base font-semibold text-zinc-900">
            {tx("グループを作成", "Create a group")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2 border-b border-zinc-100 px-4 py-3">
          <label className="block text-xs font-semibold text-zinc-500" htmlFor="group-create-name">
            {tx("グループ名", "Group name")}
          </label>
          <input
            id="group-create-name"
            value={groupName}
            maxLength={MAX_GROUP_NAME}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder={defaultName || tx("例: 週末チーム", "e.g. Weekend team")}
            className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-base outline-none focus:border-zinc-400 sm:text-sm"
          />
          {selectedUsers.length > 0 ? (
            <ul className="flex gap-3 overflow-x-auto pb-1 pt-1" aria-label={tx("選択中のメンバー", "Selected members")}>
              {selectedUsers.map((u) => (
                <li key={u.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => toggle(u.id)}
                    className="relative flex w-14 flex-col items-center gap-1"
                    aria-label={tx(`${u.displayName} を外す`, `Remove ${u.displayName}`)}
                  >
                    <MemberAvatarBubble userId={u.id} name={u.displayName} avatarUrl={u.avatarUrl} size="sm" />
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-zinc-700 text-white">
                      <X className="h-2.5 w-2.5" aria-hidden />
                    </span>
                    <span className="w-full truncate text-center text-[10px] text-zinc-600">{u.displayName}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="border-b border-zinc-100 px-4 py-2">
          <div className="flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                project
                  ? tx("メンバーを検索", "Search members")
                  : tx("フォロー中の人を検索", "Search people you follow")
              }
              className="flex-1 bg-transparent text-base outline-none sm:text-sm"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <PeopleListSkeleton count={8} />
          ) : filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-zinc-500">
              {peers.length === 0 && project
                ? tx("まだ他のメンバーがいません。", "No other members yet.")
                : peers.length === 0
                ? tx(
                    "まだ誰もフォローしていません。探すタブから友達をフォローするとグループに招待できます。",
                    "You’re not following anyone yet. Follow friends in Discover to add them to a group.",
                  )
                : tx("一致する人がいません", "No matches")}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-50">
              {filtered.map((u) => {
                const isSelected = selectedSet.has(u.id);
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      disabled={creating}
                      onClick={() => toggle(u.id)}
                      aria-pressed={isSelected}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-zinc-50 disabled:opacity-50"
                    >
                      <MemberAvatarBubble userId={u.id} name={u.displayName} avatarUrl={u.avatarUrl} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-zinc-900">{u.displayName}</span>
                        <span className="block truncate text-xs text-zinc-500">@{u.username}</span>
                      </span>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          isSelected ? "border-sky-500 bg-sky-500 text-white" : "border-zinc-300 text-transparent"
                        }`}
                        aria-hidden
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error ? <p className="border-t border-zinc-100 px-4 py-2 text-xs text-rose-600">{error}</p> : null}

        <div className="border-t border-zinc-100 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={creating || selected.length === 0}
            onClick={() => void create()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Users className="h-4 w-4" aria-hidden />
            {creating
              ? tx("作成中…", "Creating…")
              : selected.length === 0
                ? tx("メンバーを選んでください", "Select members")
                : tx(`グループを作成（${selected.length + 1}人）`, `Create group (${selected.length + 1})`)}
          </button>
        </div>
      </div>
    </div>
  );
}
