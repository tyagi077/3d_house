"use client";

import { useEffect, useState } from "react";
import type { PublicHouse } from "@dreamer/shared";
import { cellAt } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { focusPoint, runtime } from "../runtime";

export interface HudSnapshot {
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  nearest: { house: PublicHouse; distance: number } | null;
  districtName: string | null;
}

/** Samples the mutable game state ~8 times a second for the DOM HUD. */
export function useHudSnapshot(): HudSnapshot {
  const [snap, setSnap] = useState<HudSnapshot>({
    x: 0,
    z: 0,
    heading: 0,
    speedKmh: 0,
    nearest: null,
    districtName: null,
  });

  useEffect(() => {
    const id = setInterval(() => {
      const s = useGame.getState();
      const p = focusPoint(s.mode, s.cameraMode);
      const driving = s.mode === "drive";
      let nearest: HudSnapshot["nearest"] = null;
      for (const c of s.activeChunks) {
        for (const hid of s.chunks[c]?.houseIds ?? []) {
          const h = s.houses[hid];
          if (!h) continue;
          const d = Math.hypot(h.position.x - p.x, h.position.z - p.z);
          if (!nearest || d < nearest.distance) nearest = { house: h, distance: d };
        }
      }
      const { gridX, gridZ } = cellAt(p.x, p.z);
      const block = s.layout?.blocks.find((b) => b.gridX === gridX && b.gridZ === gridZ);
      const district = block ? s.layout?.districts.find((d) => d.slug === block.districtSlug) : null;
      setSnap({
        x: p.x,
        z: p.z,
        heading: s.cameraMode === "free" ? runtime.camera.freeYaw + Math.PI : driving ? runtime.car.heading : runtime.player.heading,
        speedKmh: driving ? Math.round(Math.abs(runtime.car.speed) * 3.6) : Math.round(runtime.player.speed * 3.6),
        nearest,
        districtName: district?.name ?? null,
      });
    }, 125);
    return () => clearInterval(id);
  }, []);

  return snap;
}
