"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { CITY, cellAt, chunkCoordsForCell, chunkIdFor, type AdminPlotDto, type ChunkPayload, type CityLayout, type PublicHouse } from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { buildScenery } from "@/game/world/scenery";
import { CityWorld } from "@/game/world/CityWorld";
import { Lighting, Sky } from "@/game/world/Environment";
import { prepareModel, useHouseGLTF } from "@/game/houses/loader";
import { ModelErrorBoundary } from "@/game/houses/ModelErrorBoundary";

export interface Placement {
  offsetX: number;
  offsetZ: number;
  positionY: number;
  rotationOffset: number;
  scale: number;
}

/**
 * The draft model standing on its plot inside the real city (same layout, scenery and
 * transform maths as the public city), with neighbouring published houses around it.
 */
export default function CityPlacementPreview({
  modelUrl,
  plot,
  placement,
  excludeHouseCode,
}: {
  modelUrl: string | null;
  plot: AdminPlotDto;
  placement: Placement;
  excludeHouseCode?: string;
}) {
  const [layout, setLayout] = useState<CityLayout | null>(null);
  const [neighbours, setNeighbours] = useState<PublicHouse[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<CityLayout>("/api/city/layout").then(setLayout, (e) => setError(errorMessage(e)));
  }, []);

  const chunkId = useMemo(() => {
    const cell = cellAt(plot.x, plot.z);
    const c = chunkCoordsForCell(cell.gridX, cell.gridZ);
    return chunkIdFor(c.chunkX, c.chunkZ);
  }, [plot.x, plot.z]);

  useEffect(() => {
    api<ChunkPayload>(`/api/city/chunks/${chunkId}`).then(
      (c) => setNeighbours(c.houses.filter((h) => h.id !== excludeHouseCode)),
      (e) => console.warn("[admin] neighbour houses not loaded:", errorMessage(e)),
    );
  }, [chunkId, excludeHouseCode]);

  const scenery = useMemo(() => (layout ? buildScenery(layout) : null), [layout]);

  if (error) return <div className="grid h-full place-items-center p-4 text-sm font-bold text-[#b42318]">City preview unavailable: {error}</div>;
  if (!scenery) return <div className="grid h-full place-items-center text-sm font-extrabold text-ink/50">Loading city…</div>;

  const focus = () => ({ x: plot.x, z: plot.z });
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 40, near: 0.5, far: 2000, position: [plot.x + 30, 26, plot.z + 38] }}>
      <Sky />
      <fog attach="fog" args={["#d4ecff", 260, 1100]} />
      <Lighting shadows={false} follow="walk" />
      <CityWorld scenery={scenery} quality="high" focus={focus} shadows={false} />
      {neighbours.map((h) => (
        <ModelErrorBoundary key={h.id} fallback={null}>
          <Suspense fallback={null}>
            <group position={[h.position.x, CITY.SIDEWALK_HEIGHT + h.position.y, h.position.z]} rotation={[0, h.rotationY, 0]} scale={h.scale}>
              <Model url={h.modelUrl} />
            </group>
          </Suspense>
        </ModelErrorBoundary>
      ))}
      {/* plot outline */}
      <group position={[plot.x, CITY.SIDEWALK_HEIGHT + 0.05, plot.z]} rotation={[0, plot.rotationY, 0]}>
        <PlotOutline width={plot.width} depth={plot.depth} />
        <group position={[placement.offsetX, placement.positionY, placement.offsetZ]} rotation={[0, placement.rotationOffset, 0]} scale={placement.scale}>
          {modelUrl && (
            <ModelErrorBoundary key={modelUrl} fallback={null}>
              <Suspense fallback={null}>
                <Model url={modelUrl} />
              </Suspense>
            </ModelErrorBoundary>
          )}
        </group>
      </group>
      <Target x={plot.x} z={plot.z} />
    </Canvas>
  );
}

function Model({ url }: { url: string }) {
  const gltf = useHouseGLTF(url);
  const obj = useMemo(() => prepareModel(gltf.scene, false), [gltf]);
  return <primitive object={obj} />;
}

function PlotOutline({ width, depth }: { width: number; depth: number }) {
  const line = useMemo(() => {
    const w = width / 2;
    const d = depth / 2;
    const g = new THREE.BufferGeometry().setFromPoints(
      [[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    );
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: "#ff6a3d" }));
  }, [width, depth]);
  useEffect(() => () => { line.geometry.dispose(); (line.material as THREE.Material).dispose(); }, [line]);
  return <primitive object={line} />;
}

function Target({ x, z }: { x: number; z: number }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const done = useRef(false);
  useEffect(() => {
    if (controls && !done.current) {
      controls.target.set(x, 3, z);
      controls.update();
      done.current = true;
    }
  }, [controls, x, z]);
  return <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2.1} minDistance={8} maxDistance={220} />;
}
