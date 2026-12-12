"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CITY } from "@dreamer/shared";

const TOP = CITY.SIDEWALK_HEIGHT;

export function Fountain({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, TOP, z]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[4.2, 4.4, 0.7, 12]} />
        <meshLambertMaterial color="#d8d1c3" flatShading />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[3.7, 3.7, 0.06, 12]} />
        <meshLambertMaterial color="#62c4f5" />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.6, 1.6, 8]} />
        <meshLambertMaterial color="#d8d1c3" flatShading />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[1.4, 0.5, 0.4, 10]} />
        <meshLambertMaterial color="#e6dfd2" flatShading />
      </mesh>
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.08, 10]} />
        <meshLambertMaterial color="#7fd3fb" />
      </mesh>
    </group>
  );
}

/** Stepped shikhara-style temple on a raised platform. */
export function Temple({ x, z }: { x: number; z: number }) {
  const tiers = [10, 8.6, 7.2, 5.8, 4.4, 3];
  const colors = ["#f28c28", "#f7a83a", "#f28c28", "#f7a83a", "#f28c28", "#f7a83a"];
  let y = 0.5 + 5;
  return (
    <group position={[x, TOP, z]}>
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[26, 0.5, 26]} />
        <meshLambertMaterial color="#ecd9b0" flatShading />
      </mesh>
      <mesh position={[0, 0.5 + 2.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[12, 5, 12]} />
        <meshLambertMaterial color="#f8e8c9" flatShading />
      </mesh>
      {tiers.map((s, i) => {
        const h = 2.1 - i * 0.12;
        const cy = y + h / 2;
        y += h;
        return (
          <mesh key={i} position={[0, cy, 0]} castShadow>
            <boxGeometry args={[s, h, s]} />
            <meshLambertMaterial color={colors[i]} flatShading />
          </mesh>
        );
      })}
      <mesh position={[0, y + 1.2, 0]} castShadow>
        <coneGeometry args={[1.4, 2.4, 8]} />
        <meshLambertMaterial color="#f28c28" flatShading />
      </mesh>
      <mesh position={[0, y + 2.7, 0]}>
        <sphereGeometry args={[0.55, 8, 6]} />
        <meshLambertMaterial color="#ffd23f" flatShading />
      </mesh>
      <mesh position={[0, y + 4, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 2.6, 4]} />
        <meshLambertMaterial color="#6b5a40" />
      </mesh>
      <mesh position={[0.65, y + 4.8, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.45, 1.3, 3]} />
        <meshLambertMaterial color="#ff8c1a" side={THREE.DoubleSide} />
      </mesh>
      {/* porch (mandapa) */}
      <mesh position={[0, 0.5 + 0.2, 8.5]} receiveShadow>
        <boxGeometry args={[8, 0.4, 5]} />
        <meshLambertMaterial color="#f3e2c0" flatShading />
      </mesh>
      {[-3.4, 3.4].flatMap((px) =>
        [6.6, 10.4].map((pz) => (
          <mesh key={`${px}${pz}`} position={[px, 0.9 + 1.5, pz]} castShadow>
            <boxGeometry args={[0.5, 3, 0.5]} />
            <meshLambertMaterial color="#f8e8c9" flatShading />
          </mesh>
        )),
      )}
      <mesh position={[0, 4.2, 8.5]} castShadow>
        <boxGeometry args={[8.6, 0.5, 5.4]} />
        <meshLambertMaterial color="#f28c28" flatShading />
      </mesh>
    </group>
  );
}

export function FerrisWheel({ x, z }: { x: number; z: number }) {
  const wheel = useRef<THREE.Group>(null);
  const cabins = useRef<THREE.Group[]>([]);
  const R = 12.5;
  const HUB = 15;
  const N = 12;
  const colors = ["#ff5a5f", "#ffb400", "#3cb4e5", "#8e5cf7", "#2ec27e", "#ff7ab6"];

  useFrame((_, dt) => {
    if (!wheel.current) return;
    wheel.current.rotation.z += dt * 0.12;
    // keep cabins upright
    for (const c of cabins.current) if (c) c.rotation.z = -wheel.current.rotation.z;
  });

  return (
    <group position={[x, TOP, z]}>
      {[-1.6, 1.6].map((lz) =>
        [-1, 1].map((side) => (
          <mesh
            key={`${lz}${side}`}
            position={[side * 3.3, HUB / 2, lz]}
            rotation={[0, 0, side * 0.42]}
            castShadow
          >
            <boxGeometry args={[0.6, HUB + 1.2, 0.6]} />
            <meshLambertMaterial color="#e9eef5" flatShading />
          </mesh>
        )),
      )}
      <group ref={wheel} position={[0, HUB, 0]}>
        <mesh>
          <torusGeometry args={[R, 0.32, 6, 32]} />
          <meshLambertMaterial color="#ff5fa2" flatShading />
        </mesh>
        <mesh>
          <torusGeometry args={[R * 0.68, 0.2, 6, 28]} />
          <meshLambertMaterial color="#ffffff" flatShading />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.9, 0.9, 3.6, 8]} />
          <meshLambertMaterial color="#c9ced6" flatShading />
        </mesh>
        {Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2;
          return (
            <group key={i}>
              <mesh position={[(Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, 0]} rotation={[0, 0, a]}>
                <boxGeometry args={[R, 0.15, 0.15]} />
                <meshLambertMaterial color="#ffffff" />
              </mesh>
              <group
                position={[Math.cos(a) * R, Math.sin(a) * R, 0]}
                ref={(el) => {
                  if (el) cabins.current[i] = el;
                }}
              >
                <mesh position={[0, -1.1, 0]} castShadow>
                  <boxGeometry args={[1.6, 1.5, 1.6]} />
                  <meshLambertMaterial color={colors[i % colors.length]} flatShading />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
}
