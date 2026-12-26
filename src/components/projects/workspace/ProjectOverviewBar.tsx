"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Lock } from "lucide-react";
import { ProjectOverviewSheet } from "@/components/projects/workspace/ProjectOverviewSheet";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  clearOverviewDraft,
  countRequiredProgress,
  daysUntilDue,
  dueDateOf,
  emptyOverviewFields,
  overviewGenreFromBusinessType,
  parseProjectOverview,
  readOverviewDraft,
  writeOverviewDraft,
  type OverviewFieldValue,
  type ProjectOverview,
} from "@/lib/projects/projectOverview";
import { featureLinesFromOverview } from "@/lib/projects/projectFeatures";
import {
  loadConfirmedProjectRoot,
  ROOT_MASU_HREF,
  type ConfirmedProjectRoot,
} from "@/lib/projects/projectOverviewRoot";

const SAVE_DELAY_MS = 800;

const EMPTY_ROOT: ConfirmedProjectRoot = {
  confirmed: false,
  text: "",
  confirmedAt: null,
  who: "",
};

let rootCacheKey = "";
let rootCache: ConfirmedProjectRoot = EMPTY_ROOT;

function subscribeRoot(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("focus", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("focus", onStoreChange);
  };
}

function rootSnapshot(userId: string | null): ConfirmedProjectRoot {
  const next = loadConfirmedProjectRoot(userId);
  const key = `${userId ?? ""}:${next.confirmed}:${next.text}:${next.confirmedAt ?? ""}:${next.who}`;
  if (key === rootCacheKey) return rootCache;
  rootCacheKey = key;
  rootCache = next;
  return rootCache;
}

function subscribeMotion(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function motionSnapshot(): boolean {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function subscribeNoop() {
  return () => {};
}

function hydrateOverview(
  projectId: string,
  genre: ReturnType<typeof overviewGenreFromBusinessType>,
  raw: unknown,
): ProjectOverview {
  const saved = parseProjectOverview(projectId, genre, raw ?? null);
  const draft = readOverviewDraft(projectId);
  if (draft && draft.genre === genre && draft.updatedAt && draft.updatedAt >= saved.updatedAt) {
    return parseProjectOverview(projectId, genre, draft);
  }
  return saved;
}

export function ProjectOverviewBar({
  hideUntilRoot = false,
}: {
  /** 根っこが未設定なら出さない（Why をまだ書いていない人に、同じようなことを二重に聞かない） */
  hideUntilRoot?: boolean;
}) {
  const { tx } = useI18n();
  const router = useRouter();
  const {
    projectId,
    projectMeta,
    coachingContext,
    canEdit,
    uid,
    saveCoachingContext,
    features,
    featureLogs,
    featuresAvailable,
    issues,
    addFeature,
    editFeature,
    setFeatureStatus,
    reorderFeatures,
    changeFeatureRoute,
  } = useProjectWorkspace();
  const genre = overviewGenreFromBusinessType(projectMeta?.business_type);
  const root = useSyncExternalStore(
    subscribeRoot,
    () => rootSnapshot(uid),
    () => EMPTY_ROOT,
  );
  const reduceMotion = useSyncExternalStore(subscribeMotion, motionSnapshot, () => false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const clientReady = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [overview, setOverview] = useState<ProjectOverview>(() =>
    parseProjectOverview(projectId, genre, coachingContext.projectOverview ?? null),
  );
  const [draftReady, setDraftReady] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const overviewRef = useRef(overview);
  const timerRef = useRef<number | null>(null);
  const lastScrollY = useRef(0);
  const sourceKey = `${projectId}:${genre}:${coachingContext.projectOverview?.updatedAt ?? ""}`;
  const [seenKey, setSeenKey] = useState(sourceKey);

  useEffect(() => {
    overviewRef.current = overview;
  }, [overview]);

  if (clientReady && !draftReady) {
    setDraftReady(true);
    const incoming = hydrateOverview(projectId, genre, coachingContext.projectOverview);
    if (!overview.updatedAt || incoming.updatedAt >= overview.updatedAt) setOverview(incoming);
  } else if (sourceKey !== seenKey) {
    setSeenKey(sourceKey);
    const incoming = hydrateOverview(projectId, genre, coachingContext.projectOverview);
    if (!(overview.updatedAt && overview.updatedAt > incoming.updatedAt)) {
      setOverview(incoming);
    }
  }

  useEffect(() => {
    lastScrollY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      if (delta > 6 && y > 24) setCompact(true);
      else if (delta < -6) setCompact(false);
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const featureCount = featuresAvailable
    ? features.length
    : featureLinesFromOverview(String(overview.fields.features ?? "")).length;
  const progress = countRequiredProgress(genre, overview.fields, featureCount);
  const due = dueDateOf(overview.fields);
  const dueDays = due ? daysUntilDue(due) : null;
  const incomplete = progress.filled < progress.required;

  let status = tx("概要", "Overview");
  let statusWarn = false;
  if (incomplete) {
    status = tx(`概要 ${progress.filled}/${progress.required}`, `Overview ${progress.filled}/${progress.required}`);
  } else if (dueDays != null) {
    if (dueDays < 0) {
      status = tx(`${Math.abs(dueDays)}日超過`, `${Math.abs(dueDays)} days overdue`);
      statusWarn = true;
    } else {
      status = tx(`あと${dueDays}日`, `${dueDays} days left`);
    }
  }

  function scheduleSave(next: ProjectOverview) {
    writeOverviewDraft(next);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void persist(overviewRef.current);
    }, SAVE_DELAY_MS);
  }

  async function persist(next: ProjectOverview) {
    if (!canEdit) return;
    setSaveState("saving");
    setSaveError("");
    try {
      await saveCoachingContext({ projectOverview: next });
      clearOverviewDraft(projectId);
      setSaveState("saved");
    } catch (error) {
      setSaveState("error");
      setSaveError(error instanceof Error ? error.message : tx("保存に失敗しました", "Couldn’t save"));
    }
  }

  function handleChange(fields: Record<string, OverviewFieldValue>) {
    const next: ProjectOverview = {
      projectId,
      genre,
      fields,
      updatedAt: new Date().toISOString(),
    };
    setOverview(next);
    if (canEdit) scheduleSave(next);
  }

  function handleBarClick() {
    if (!root.confirmed) {
      router.push(ROOT_MASU_HREF);
      return;
    }
    setSaveError("");
    if (saveState === "error") setSaveState("idle");
    setSheetOpen(true);
  }

  const heightClass = compact ? "h-8" : "h-11";
  const motionClass = reduceMotion ? "" : "transition-[height] duration-200";

  if (hideUntilRoot && !root.confirmed) return null;

  return (
    <>
      <div
        className="sticky z-20 -mx-4 -mt-4 md:-mx-6 md:-mt-5"
        style={{ top: "var(--project-workspace-header-offset, 3.75rem)" }}
      >
        <button
          type="button"
          onClick={handleBarClick}
          className={`flex w-full items-center gap-2 border-b border-zinc-200 bg-white px-4 text-left ${heightClass} ${motionClass}`}
          aria-label={
            root.confirmed ? tx("概要を開く", "Open overview") : tx("根っこをつくる", "Create the root")
          }
        >
          {root.confirmed ? <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden /> : null}
          <span className="min-w-0 flex-1 truncate text-[13px] text-zinc-800">
            {root.confirmed ? root.text : tx("根っこが未設定です", "The root is not set")}
          </span>
          {compact ? null : (
            <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-zinc-500">
              <span className={statusWarn ? "text-rose-700" : undefined}>{status}</span>
              <ChevronDown className="h-4 w-4" aria-hidden />
            </span>
          )}
        </button>
      </div>
      {/* 既存のロードマップ先頭が負の上余白で引き上がっても、バーに重ならないようにする */}
      <div className="h-4 md:h-5" aria-hidden />

      <ProjectOverviewSheet
        open={sheetOpen && root.confirmed}
        onClose={() => {
          setSheetOpen(false);
          if (timerRef.current) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
            void persist(overviewRef.current);
          }
        }}
        genre={genre}
        overview={
          overview.genre === genre
            ? overview
            : { projectId, genre, fields: emptyOverviewFields(genre), updatedAt: overview.updatedAt }
        }
        root={root}
        canEdit={canEdit}
        saveState={saveState}
        saveError={saveError}
        onChange={handleChange}
        features={featuresAvailable ? features : undefined}
        featureLogs={featureLogs}
        featureIssues={issues.map((issue) => ({
          id: issue.id,
          title: issue.title,
          status: issue.status,
          featureId: issue.featureId ?? null,
        }))}
        onAddFeature={featuresAvailable ? addFeature : undefined}
        onEditFeature={featuresAvailable ? editFeature : undefined}
        onFeatureStatus={featuresAvailable ? setFeatureStatus : undefined}
        onReorderFeatures={featuresAvailable ? reorderFeatures : undefined}
        onFeatureRouteChange={featuresAvailable ? changeFeatureRoute : undefined}
        onFilterFeature={(featureId) => {
          setSheetOpen(false);
          router.push(`/projects/${projectId}/issues?feature=${encodeURIComponent(featureId)}`);
        }}
      />
    </>
  );
}
