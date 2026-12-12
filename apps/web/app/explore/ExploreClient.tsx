"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser.
const GameRoot = dynamic(() => import("@/game/GameRoot"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 grid place-items-center bg-[#cfe8ff]">
      <p className="font-display text-2xl font-extrabold text-ink">Loading Dreamer City…</p>
    </div>
  ),
});

export default function ExploreClient({ initialHouseId }: { initialHouseId?: string }) {
  return <GameRoot initialHouseId={initialHouseId} />;
}
