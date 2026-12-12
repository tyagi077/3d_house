"use client";

import { useCallback, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import type { CityLayout } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { DEV_PLACEHOLDERS } from "@/lib/config";
import { focusPoint } from "./runtime";
import type { Scenery } from "./world/scenery";
import { CityWorld } from "./world/CityWorld";
import { Lighting, Sky } from "./world/Environment";
import { HouseLayer } from "./houses/HouseLayer";
import { DevPlaceholderHouses } from "./houses/DevPlaceholderHouses";
import { ChunkStreamer } from "./chunks/ChunkStreamer";
import { Player } from "./player/Player";
import { PlayerCar } from "./vehicles/PlayerCar";
import { Traffic } from "./vehicles/Traffic";
import { Pedestrians } from "./npc/Pedestrians";
import { NavArrow } from "./NavArrow";
import { CameraRig } from "./camera/CameraRig";

function DevExpose() {
  const state = useThree();
  useEffect(() => {
    if (process.env.NODE_ENV === "development") (window as unknown as { __dc: unknown }).__dc = state;
  }, [state]);
  return null;
}

export function GameScene({ layout, scenery }: { layout: CityLayout; scenery: Scenery }) {
  const quality = useGame((s) => s.quality);
  const mode = useGame((s) => s.mode);
  const setQuality = useGame((s) => s.setQuality);
  const shadows = quality === "high";
  const focus = useCallback(() => {
    const s = useGame.getState();
    return focusPoint(s.mode, s.cameraMode);
  }, []);

  return (
    <>
      <DevExpose />
      <PerformanceMonitor onDecline={() => setQuality("low")} flipflops={2} />
      <Sky />
      <fog attach="fog" args={["#d4ecff", quality === "high" ? 260 : 170, quality === "high" ? 1100 : 650]} />
      <Lighting shadows={shadows} follow={mode} />
      <CityWorld scenery={scenery} quality={quality} focus={focus} shadows={shadows} />
      {DEV_PLACEHOLDERS && <DevPlaceholderHouses blocks={layout.blocks} />}
      <HouseLayer shadows={shadows} />
      <ChunkStreamer focus={focus} />
      <Player bounds={scenery.bounds} />
      <PlayerCar />
      <Traffic bounds={scenery.bounds} count={quality === "high" ? 14 : 7} />
      <Pedestrians blocks={layout.blocks} count={quality === "high" ? 36 : 14} focus={focus} />
      <NavArrow />
      <CameraRig />
    </>
  );
}
