"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { CityLayout } from "@dreamer/shared";
import { api } from "@/lib/api";
import { buildScenery } from "@/game/world/scenery";
import { CityWorld } from "@/game/world/CityWorld";
import { Lighting, Sky } from "@/game/world/Environment";

/** Slowly orbiting view of the real city layout (from the database) for the homepage hero. */
export default function CityPreview() {
  const [layout, setLayout] = useState<CityLayout | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    api<CityLayout>("/api/city/layout", { signal: ctrl.signal })
      .then(setLayout)
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setFailed(true);
      });
    return () => ctrl.abort();
  }, []);

  const scenery = useMemo(() => (layout ? buildScenery(layout) : null), [layout]);

  if (failed) {
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm font-bold text-ink/60">
        The 3D preview couldn&apos;t load right now.
      </div>
    );
  }
  if (!scenery) {
    return <div className="grid h-full place-items-center text-sm font-extrabold text-ink/50">Building the city…</div>;
  }
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 38, near: 1, far: 2400, position: [220, 150, 220] }}>
      <Sky />
      <fog attach="fog" args={["#d4ecff", 380, 1300]} />
      <Lighting shadows={false} follow="walk" />
      <Orbit />
      <CityWorld scenery={scenery} quality="low" focus={focusFar} shadows={false} />
    </Canvas>
  );
}

// Keeps chunk detail near the centre of the city.
const focusFar = () => ({ x: 0, z: 0 });

function Orbit() {
  const angle = useRef(0.7);
  const reduced = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame(({ camera }, dt) => {
    if (!reduced) angle.current += Math.min(dt, 0.05) * 0.06;
    const r = 250;
    camera.position.set(Math.sin(angle.current) * r, 150, Math.cos(angle.current) * r);
    camera.lookAt(0, 0, 0);
  });
  return null;
}
