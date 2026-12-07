"use client";

import { useCallback, useEffect, useState } from "react";
import { AppBottomNav } from "@/components/AppBottomNav";
import { CodexScreen } from "@/components/office/build/CodexScreen";
import { RankingScreen } from "@/components/office/build/RankingScreen";
import { SettingsScreen } from "@/components/office/build/SettingsScreen";
import { TopBar } from "@/components/office/build/TopBar";
import { SalesSimulator } from "@/components/office/SalesSimulator";
import {
  localGameState,
  localMarkTutorialDone,
  localSetOwnerName,
  localSetSfxMuted,
} from "@/lib/office/build/buildClient";
import type { OfficeMood } from "@/lib/office/build/mood";
import { setOfficeSfxMuted } from "@/lib/office/sfx";

type Props = {
  embedded?: boolean;
  hideChrome?: boolean;
  active?: boolean;
};

type Panel = "home" | "rank" | "codex" | "settings";

const COL = "mx-auto w-full max-w-[480px] px-4 sm:px-5";

function readInitialTutorialOpen() {
  const c = localGameState().company;
  return Boolean(c && !c.tutorialDone);
}

export function OfficeApp({ embedded, hideChrome, active = true }: Props) {
  const [panel, setPanel] = useState<Panel>("home");
  const [rankMode, setRankMode] = useState<"daily" | "season">("daily");
  const [state, setState] = useState(() => localGameState());
  const [tutorialOpen, setTutorialOpen] = useState(readInitialTutorialOpen);

  const refresh = useCallback(() => {
    setState(localGameState());
  }, []);

  useEffect(() => {
    if (!active) return;
    setOfficeSfxMuted(localGameState().company?.sfxMuted !== false);
  }, [active]);

  const company = state.company;
  const mood = (company?.mood ?? "good") as OfficeMood;

  let body: React.ReactNode = null;
  if (panel === "rank") {
    body = (
      <RankingScreen
        mode={rankMode}
        rows={
          company
            ? [
                {
                  place: 1,
                  name: company.name,
                  revenue: state.daily?.revenue ?? 0,
                  mood,
                },
              ]
            : []
        }
        onMode={setRankMode}
        onClose={() => setPanel("home")}
      />
    );
  } else if (panel === "codex") {
    body = (
      <CodexScreen unlocked={company?.termIds ?? []} onClose={() => setPanel("home")} />
    );
  } else if (panel === "settings") {
    body = (
      <SettingsScreen
        ownerName={company?.ownerName ?? ""}
        sfxMuted={company?.sfxMuted !== false}
        onOwnerName={(v) => {
          localSetOwnerName(v);
          refresh();
        }}
        onToggleSfx={() => {
          const next = !(company?.sfxMuted !== false);
          localSetSfxMuted(next);
          setOfficeSfxMuted(next);
          refresh();
        }}
        onClose={() => setPanel("home")}
      />
    );
  } else if (company) {
    body = (
      <SalesSimulator
        companyName={company.name}
        tutorialOpen={tutorialOpen}
        onTutorialOpenChange={setTutorialOpen}
        onTutorialDismiss={() => {
          if (!company.tutorialDone) {
            localMarkTutorialDone();
            refresh();
          }
        }}
      />
    );
  } else {
    body = <p className="text-sm">読み込み中…</p>;
  }

  return (
    <div className="office-build" data-mood={mood}>
      {!hideChrome ? (
        <header className="sticky top-0 z-30 border-b border-[var(--ob-border)] bg-[var(--ob-bg)]/95 backdrop-blur">
          <div className={`${COL} py-2`}>
            <p className="ob-title text-center text-[11px] tracking-[0.16em] text-[var(--ob-muted)]">
              moni オフィス
            </p>
          </div>
        </header>
      ) : null}

      <main className={`${COL} space-y-3 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-3`}>
        {company ? (
          <TopBar
            dateKey={state.dateKey ?? ""}
            coins={company.coins}
            stamina={company.stamina}
            mood={mood}
            onOpenRank={() => setPanel("rank")}
            onOpenCodex={() => setPanel("codex")}
            onOpenSettings={() => setPanel("settings")}
          />
        ) : null}
        {body}
      </main>

      {!hideChrome && !embedded ? <AppBottomNav /> : null}
    </div>
  );
}
