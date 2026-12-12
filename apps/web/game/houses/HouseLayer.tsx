"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Label } from "../labels";
import * as THREE from "three";
import { CITY, type PublicHouse } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { runtime } from "../runtime";
import { prepareModel, useHouseGLTF } from "./loader";
import { ModelErrorBoundary } from "./ModelErrorBoundary";

const LABEL_DISTANCE = { high: 150, low: 90 };

/** Renders every published house in the active chunks from its own GLB. */
export function HouseLayer({ shadows }: { shadows: boolean }) {
  const activeChunks = useGame((s) => s.activeChunks);
  const chunks = useGame((s) => s.chunks);
  const houses = useGame((s) => s.houses);
  const selected = useGame((s) => s.selectedHouseId);

  const ids = useMemo(() => {
    const set = new Set<string>();
    for (const c of activeChunks) for (const id of chunks[c]?.houseIds ?? []) set.add(id);
    if (selected && houses[selected]) set.add(selected);
    return [...set];
  }, [activeChunks, chunks, houses, selected]);

  return (
    <group>
      {ids.map((id) =>
        houses[id] ? <HouseInstance key={id} house={houses[id]} selected={selected === id} shadows={shadows} /> : null,
      )}
    </group>
  );
}

export function houseTopY(h: PublicHouse) {
  const top = h.bounds ? h.bounds.max[1] : 8;
  return CITY.SIDEWALK_HEIGHT + h.position.y + top * h.scale;
}

function HouseInstance({ house, selected, shadows }: { house: PublicHouse; selected: boolean; shadows: boolean }) {
  const selectHouse = useGame((s) => s.selectHouse);
  const quality = useGame((s) => s.quality);
  const [hovered, setHovered] = useState(false);
  const base: [number, number, number] = [house.position.x, CITY.SIDEWALK_HEIGHT + house.position.y, house.position.z];

  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (runtime.input.dragDistance > 8) return; // it was a camera drag
    selectHouse(house.id);
  };

  return (
    <group>
      <group
        position={base}
        rotation={[0, house.rotationY, 0]}
        scale={house.scale}
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
      >
        <ModelErrorBoundary key={house.modelUrl} fallback={<ModelStatusBox house={house} kind="error" />}>
          <Suspense fallback={<ModelStatusBox house={house} kind="loading" />}>
            <HouseModel url={house.modelUrl} shadows={shadows} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      {(selected || hovered) && <SelectionRing house={house} strong={selected} />}
      <HouseLabel house={house} selected={selected} maxDistance={LABEL_DISTANCE[quality]} />
    </group>
  );
}

function HouseModel({ url, shadows }: { url: string; shadows: boolean }) {
  const gltf = useHouseGLTF(url);
  const object = useMemo(() => prepareModel(gltf.scene, shadows), [gltf, shadows]);
  return <primitive object={object} />;
}

/**
 * Shown while a model downloads, or if it fails. It is a status marker drawn
 * from the model's real bounds — never a stand-in house.
 */
function ModelStatusBox({ house, kind }: { house: PublicHouse; kind: "loading" | "error" }) {
  const b = house.bounds ?? { min: [-5, 0, -5], max: [5, 8, 5] };
  const size: [number, number, number] = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  const center: [number, number, number] = [(b.max[0] + b.min[0]) / 2, (b.max[1] + b.min[1]) / 2, (b.max[2] + b.min[2]) / 2];
  return (
    <group position={center}>
      <mesh>
        <boxGeometry args={size} />
        <meshBasicMaterial color={kind === "error" ? "#ff5a5f" : "#ffffff"} wireframe transparent opacity={0.55} />
      </mesh>
      <Label
        spec={{ lines: [{ text: kind === "loading" ? "Loading house…" : "House model unavailable", size: 13, color: "#334155" }], bg: "rgba(255,255,255,0.92)" }}
        position={[0, size[1] / 2 + 1, 0]}
        height={0.9}
      />
    </group>
  );
}

function SelectionRing({ house, strong }: { house: PublicHouse; strong: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const r = useMemo(() => {
    if (!house.bounds) return 9;
    const { min, max } = house.bounds;
    return (Math.hypot(max[0] - min[0], max[2] - min[2]) / 2) * house.scale + 1.2;
  }, [house]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = 1 + Math.sin(clock.elapsedTime * 3) * 0.04;
    ref.current.scale.set(s, s, 1);
  });
  return (
    <mesh
      ref={ref}
      position={[house.position.x, CITY.SIDEWALK_HEIGHT + 0.08, house.position.z]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[r - 0.5, r, 48]} />
      <meshBasicMaterial color={strong ? "#ff6a3d" : "#ffffff"} transparent opacity={strong ? 0.95 : 0.6} />
    </mesh>
  );
}

function HouseLabel({ house, selected, maxDistance }: { house: PublicHouse; selected: boolean; maxDistance: number }) {
  const [visible, setVisible] = useState(false);
  const acc = useRef(Math.random());
  const pos = useMemo(() => new THREE.Vector3(house.position.x, houseTopY(house) + 2.2, house.position.z), [house]);
  useFrame(({ camera }, dt) => {
    acc.current += dt;
    if (acc.current < 0.3) return;
    acc.current = 0;
    const v = selected || camera.position.distanceTo(pos) < maxDistance;
    if (v !== visible) setVisible(v);
  });
  if (!visible) return null;
  return (
    <Label
      position={pos}
      height={selected ? 2.4 : 2}
      renderOrder={selected ? 12 : 11}
      spec={{
        bg: selected ? "#ff6a3d" : "#ffffff",
        lines: [
          { text: `@${house.instagramUsername}`, size: 17, color: selected ? "#ffffff" : "#20232a" },
          { text: house.houseName, size: 11, weight: 700, color: selected ? "#fff1e8" : "#64748b" },
        ],
      }}
    />
  );
}
