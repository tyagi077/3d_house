"use client";

import { forwardRef } from "react";
import * as THREE from "three";

/** Boxy low-poly car (≈2 × 4 m), front faces +Z. */
export const CarMesh = forwardRef<
  THREE.Group,
  { color: string; boosting?: boolean; castShadow?: boolean; wheelSpin?: number }
>(function CarMesh({ color, boosting = false, castShadow = true }, ref) {
  return (
    <group ref={ref}>
      <mesh position={[0, 0.72, 0]} castShadow={castShadow}>
        <boxGeometry args={[2.05, 0.8, 4.1]} />
        <meshLambertMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, 1.42, -0.25]} castShadow={castShadow}>
        <boxGeometry args={[1.8, 0.62, 2.2]} />
        <meshLambertMaterial color="#5b7083" flatShading />
      </mesh>
      <mesh position={[0, 1.77, -0.25]} castShadow={castShadow}>
        <boxGeometry args={[1.86, 0.1, 2.26]} />
        <meshLambertMaterial color={color} flatShading />
      </mesh>
      {[
        [-0.95, 1.3],
        [0.95, 1.3],
        [-0.95, -1.3],
        [0.95, -1.3],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.38, z]} rotation={[0, 0, Math.PI / 2]} castShadow={castShadow}>
          <cylinderGeometry args={[0.38, 0.38, 0.32, 10]} />
          <meshLambertMaterial color="#1f1f22" flatShading />
        </mesh>
      ))}
      {[-0.65, 0.65].map((x) => (
        <mesh key={`h${x}`} position={[x, 0.82, 2.06]}>
          <boxGeometry args={[0.42, 0.2, 0.04]} />
          <meshBasicMaterial color="#fff8d6" />
        </mesh>
      ))}
      {[-0.65, 0.65].map((x) => (
        <mesh key={`t${x}`} position={[x, 0.82, -2.06]}>
          <boxGeometry args={[0.42, 0.18, 0.04]} />
          <meshBasicMaterial color="#ff3030" />
        </mesh>
      ))}
      {boosting &&
        [-0.55, 0.55].map((x) => (
          <group key={`b${x}`} position={[x, 0.75, -2.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh>
              <coneGeometry args={[0.38, 1.6, 8]} />
              <meshBasicMaterial color="#ff7a1a" transparent opacity={0.9} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -0.15, 0]}>
              <coneGeometry args={[0.2, 1.1, 8]} />
              <meshBasicMaterial color="#fff2a8" />
            </mesh>
          </group>
        ))}
    </group>
  );
});
