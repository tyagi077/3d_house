"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import type { CityLayout, PublicHouse } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { api, errorMessage } from "@/lib/api";
import { buildScenery } from "./world/scenery";
import { addBox, setBlockCells } from "./physics/colliders";
import { GameScene } from "./GameScene";
import { Hud } from "./ui/Hud";
import { useKeyboard } from "./controls/useKeyboard";
import { visitHouse } from "./navigation";
import { runtime } from "./runtime";

export default function GameRoot({ initialHouseId }: { initialHouseId?: string }) {
  const layout = useGame((s) => s.layout);
  const layoutError = useGame((s) => s.layoutError);
  const quality = useGame((s) => s.quality);
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);
  const focusSearch = useCallback(() => searchRef.current?.focus(), []);
  useKeyboard(focusSearch, showToast);

  // Graphics profile: phones and small screens get the light profile.
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const small = window.innerWidth < 820;
    useGame.getState().setQuality(coarse || small ? "low" : "high");
  }, []);

  // Load the city layout.
  useEffect(() => {
    const ctrl = new AbortController();
    useGame.getState().setLayoutError(null);
    api<CityLayout>("/api/city/layout", { signal: ctrl.signal })
      .then((l) => useGame.getState().setLayout(l))
      .catch((e) => {
        if ((e as Error).name !== "AbortError") useGame.getState().setLayoutError(errorMessage(e));
      });
    return () => ctrl.abort();
  }, [attempt]);

  // Count this browser session as one explorer (anonymous, salted hash server-side).
  useEffect(() => {
    if (sessionStorage.getItem("dc_explored")) return;
    sessionStorage.setItem("dc_explored", "1");
    api("/api/stats/explore", { method: "POST" }).catch(() => undefined);
  }, []);

  const scenery = useMemo(() => (layout ? buildScenery(layout) : null), [layout]);

  useEffect(() => {
    if (!layout || !scenery) return;
    setBlockCells(layout.blocks);
    for (const b of scenery.colliders) addBox(b);
  }, [layout, scenery]);

  // Deep link: /explore?house=DREAM-0001
  useEffect(() => {
    if (!ready || !initialHouseId) return;
    api<{ house: PublicHouse }>(`/api/houses/${encodeURIComponent(initialHouseId)}`)
      .then(({ house }) => visitHouse(house, "link"))
      .catch((e) => showToast(errorMessage(e)));
  }, [ready, initialHouseId, showToast]);

  useEffect(() => {
    return () => {
      runtime.input.keys.clear();
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#cfe8ff] select-none">
      {layout && scenery && (
        <Canvas
          shadows={quality === "high"}
          dpr={quality === "high" ? [1, 1.75] : [0.75, 1.1]}
          camera={{ fov: 55, near: 0.3, far: 2600, position: [0, 40, 110] }}
          gl={{ antialias: quality === "high", powerPreference: "high-performance" }}
          onCreated={() => setReady(true)}
          onPointerMissed={() => {
            if (runtime.input.dragDistance < 8) useGame.getState().selectHouse(null);
          }}
        >
          <Suspense fallback={null}>
            <GameScene layout={layout} scenery={scenery} />
          </Suspense>
        </Canvas>
      )}

      {layout && scenery && <Hud scenery={scenery} searchRef={searchRef} onToast={showToast} />}

      {!layout && !layoutError && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <div className="mx-auto mb-4 h-14 w-14 animate-spin rounded-full border-[6px] border-white border-t-[#ff6a3d]" />
            <p className="font-display text-2xl font-extrabold text-[#1d2433]">Building Dreamer City…</p>
          </div>
        </div>
      )}

      {layoutError && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            <p className="font-display text-xl font-extrabold">The city can&apos;t load right now</p>
            <p className="mt-2 text-sm text-slate-600">{layoutError}</p>
            <button className="btn-primary mt-4" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-50 -translate-x-1/2 rounded-full bg-[#1d2433]/90 px-4 py-2 text-sm font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
