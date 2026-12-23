"use client";

import { PreventZoom } from "@/components/PreventZoom";
import { LoginGate } from "@/components/auth/LoginGate";
import { AxisGate } from "@/components/axis-onboarding/AxisGate";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { StaleAssetReload } from "@/components/StaleAssetReload";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <StaleAssetReload />
      <PreventZoom />
      <LoginGate>
        <OnboardingGate>
          <AxisGate>{children}</AxisGate>
        </OnboardingGate>
      </LoginGate>
    </I18nProvider>
  );
}
