"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "@/stores/gameStore";
import { runtime } from "./runtime";

/** Big orange guide arrow above the player pointing at the destination. */
export function NavArrow() {
  const destination = useGame((s) => s.destination);
  const mode = useGame((s) => s.mode);
  const ref = useRef<THREE.Group>(null);

  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.6);
    s.lineTo(1.1, 0.2);
    s.lineTo(0.4, 0.2);
    s.lineTo(0.4, -1.2);
    s.lineTo(-0.4, -1.2);
    s.lineTo(-0.4, 0.2);
    s.lineTo(-1.1, 0.2);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false });
  }, []);

  useFrame(({ clock }) => {
    if (!ref.current || !destination) return;
    const p = mode === "drive" ? runtime.car.pos : runtime.player.pos;
    const angle = Math.atan2(destination.x - p.x, destination.z - p.z);
    ref.current.position.set(p.x, p.y + (mode === "drive" ? 4.2 : 3.6) + Math.sin(clock.elapsedTime * 3) * 0.15, p.z);
    ref.current.rotation.set(0, angle, 0);
  });

  if (!destination) return null;
  return (
    <group ref={ref}>
      {/* lay the arrow flat, pointing along +Z */}
      <mesh geometry={shape} rotation={[Math.PI / 2, 0, 0]} scale={0.9}>
        <meshBasicMaterial color="#ff6a3d" />
      </mesh>
    </group>
  );
}
