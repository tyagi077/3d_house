"use client";

import { memo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CITY } from "@dreamer/shared";
import type { ChunkScenery, Scenery } from "./scenery";
import { GEO, InstancedParts, MAT } from "./assets";
import { FerrisWheel, Fountain, Temple } from "./Landmarks";
import { Countryside, Ground } from "./Environment";

const DETAIL_DISTANCE = { high: 300, low: 190 };

const signCache = new Map<string, THREE.CanvasTexture>();
/** "AVAILABLE / plot-code" sign face drawn on a canvas (no font downloads). */
function signTexture(code: string) {
  let tex = signCache.get(code);
  if (tex) return tex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 120;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ff6a3d";
  g.fillRect(0, 0, 256, 120);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 6;
  g.strokeRect(6, 6, 244, 108);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.font = "800 36px system-ui, sans-serif";
  g.fillText("AVAILABLE", 128, 56);
  g.font = "600 24px system-ui, sans-serif";
  g.fillText(code, 128, 92);
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  signCache.set(code, tex);
  return tex;
}

interface Props {
  scenery: Scenery;
  quality: "high" | "low";
  /** Returns the current point of interest (player, car or camera). */
  focus: () => { x: number; z: number };
  shadows: boolean;
}

export function CityWorld({ scenery, quality, focus, shadows }: Props) {
  return (
    <group>
      <Ground bounds={scenery.bounds} />
      <Countryside bounds={scenery.bounds} />
      {[...scenery.chunks.values()].map((ch) => (
        <ChunkView key={ch.id} ch={ch} quality={quality} focus={focus} shadows={shadows} />
      ))}
    </group>
  );
}

const ChunkView = memo(function ChunkView({
  ch,
  quality,
  focus,
  shadows,
}: {
  ch: ChunkScenery;
  quality: "high" | "low";
  focus: () => { x: number; z: number };
  shadows: boolean;
}) {
  // Level of detail: small props are dropped for far-away chunks.
  const [detail, setDetail] = useState(true);
  const [near, setNear] = useState(false);
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.4) return;
    acc.current = 0;
    const f = focus();
    const d = Math.hypot(f.x - ch.center.x, f.z - ch.center.z);
    const wantDetail = d < DETAIL_DISTANCE[quality];
    if (wantDetail !== detail) setDetail(wantDetail);
    const wantNear = d < 110;
    if (wantNear !== near) setNear(wantNear);
  });

  const cs = shadows;
  return (
    <group>
      <InstancedParts parts={ch.roads} geometry={GEO.box} material={MAT.tinted} receiveShadow={cs} />
      <InstancedParts parts={ch.slabs} geometry={GEO.box} material={MAT.tinted} receiveShadow={cs} />
      <InstancedParts parts={ch.tops} geometry={GEO.box} material={MAT.tinted} receiveShadow={cs} />
      <InstancedParts parts={ch.paths} geometry={GEO.box} material={MAT.tinted} receiveShadow={cs} />
      <InstancedParts parts={ch.plotPatches} geometry={GEO.box} material={MAT.tinted} receiveShadow={cs} />
      <InstancedParts parts={ch.boxes} geometry={GEO.box} material={MAT.tinted} castShadow={cs} receiveShadow={cs} />
      <InstancedParts parts={ch.cones} geometry={GEO.cone4} material={MAT.tinted} castShadow={cs} />
      <InstancedParts parts={ch.trunks} geometry={GEO.trunk} material={MAT.trunk} castShadow={cs} />
      <InstancedParts parts={ch.canopies} geometry={GEO.canopy} material={MAT.tinted} castShadow={cs} />
      <InstancedParts parts={ch.pines} geometry={GEO.pine} material={MAT.tinted} castShadow={cs} />
      {detail && (
        <>
          <InstancedParts parts={ch.laneDashes} geometry={GEO.box} material={MAT.lane} />
          <InstancedParts parts={ch.crosswalks} geometry={GEO.box} material={MAT.crosswalk} />
          <InstancedParts parts={ch.hedges} geometry={GEO.box} material={MAT.hedge} castShadow={cs} receiveShadow={cs} />
          <InstancedParts parts={ch.lampPoles} geometry={GEO.pole} material={MAT.pole} castShadow={cs} />
          <InstancedParts parts={ch.lampArms} geometry={GEO.box} material={MAT.pole} />
          <InstancedParts parts={ch.lampHeads} geometry={GEO.box} material={MAT.lampHead} />
          <InstancedParts parts={ch.signalPoles} geometry={GEO.pole} material={MAT.pole} castShadow={cs} />
          <InstancedParts parts={ch.signalBoxes} geometry={GEO.box} material={MAT.signalBox} />
          <InstancedParts parts={ch.signalLights} geometry={GEO.box} material={MAT.tintedBasic} />
          <InstancedParts parts={ch.posts} geometry={GEO.box} material={MAT.post} />
          <InstancedParts parts={ch.mailboxes} geometry={GEO.box} material={MAT.mailbox} />
          <InstancedParts parts={ch.signBoards} geometry={GEO.box} material={MAT.signBoard} />
        </>
      )}
      {ch.fountains.map((f, i) => (
        <Fountain key={`f${i}`} x={f.x} z={f.z} />
      ))}
      {ch.temples.map((t, i) => (
        <Temple key={`t${i}`} x={t.x} z={t.z} />
      ))}
      {ch.wheels.map((w, i) => (
        <FerrisWheel key={`w${i}`} x={w.x} z={w.z} />
      ))}
      {near &&
        ch.plotSigns.map((s) => (
          <group key={s.code} position={[s.x, CITY.SIDEWALK_HEIGHT + 1.5, s.z]} rotation={[0, s.ry, 0]}>
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[1.8, 0.85]} />
              <meshBasicMaterial map={signTexture(s.code)} toneMapped={false} />
            </mesh>
          </group>
        ))}
    </group>
  );
});
