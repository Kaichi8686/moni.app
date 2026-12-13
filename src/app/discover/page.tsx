"use client";

import { Suspense } from "react";
import { ExploreSearchApp } from "@/components/explore/ExploreSearchApp";

export default function DiscoverPage() {
  return (
    <Suspense fallback={<main className="min-h-[100dvh] bg-white" aria-busy="true" />}>
      <ExploreSearchApp />
    </Suspense>
  );
}
