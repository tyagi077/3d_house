"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PublicBlock } from "@dreamer/shared";
import { CITY, blockCenter } from "@dreamer/shared";
import { mulberry32 } from "../world/scenery";
import { CharacterMesh, type CharacterColors, type CharacterHandle } from "../player/CharacterMesh";

const SHIRTS = ["#e94f37", "#f6c90e", "#3cb4e5", "#7bd389", "#ff8fab", "#ffffff", "#f2994a", "#9b51e0"];
const PANTS = ["#2f3a4a", "#3b5b92", "#4a4a4a", "#6b4f3a", "#1f2a44"];
const SKIN = ["#f1c27d", "#c98b5a", "#8d5524", "#e0ac69"];
const HAIR = ["#1c1209", "#3b2416", "#2b2b2b", "#6a4e2e"];
const EDGE = CITY.BLOCK_SIZE / 2 - 2.4; // inner half of the sidewalk, clear of trees and lamps
const PERIM = EDGE * 8;

function pointOnLoop(t: number) {
  // t in [0, PERIM): walk clockwise round the block
  const s = ((t % PERIM) + PERIM) % PERIM;
  const side = Math.floor(s / (EDGE * 2));
  const u = (s % (EDGE * 2)) - EDGE;
  switch (side) {
    case 0:
      return { x: u, z: -EDGE, heading: Math.PI / 2 };
    case 1:
      return { x: EDGE, z: u, heading: 0 };
    case 2:
      return { x: -u, z: EDGE, heading: -Math.PI / 2 };
    default:
      return { x: -EDGE, z: -u, heading: Math.PI };
  }
}

/** Townspeople strolling around nearby blocks. */
export function Pedestrians({
  blocks,
  count,
  focus,
}: {
  blocks: PublicBlock[];
  count: number;
  focus: () => { x: number; z: number };
}) {
  const people = useMemo(() => {
    const rng = mulberry32(99);
    if (!blocks.length) return [];
    return Array.from({ length: count }, () => {
      const b = blocks[Math.floor(rng() * blocks.length)];
      const c = blockCenter(b.gridX, b.gridZ);
      const colors: CharacterColors = {
        skin: SKIN[Math.floor(rng() * SKIN.length)],
        hair: HAIR[Math.floor(rng() * HAIR.length)],
        shirt: SHIRTS[Math.floor(rng() * SHIRTS.length)],
        pants: PANTS[Math.floor(rng() * PANTS.length)],
        shoes: "#202020",
      };
      return {
        cx: c.x,
        cz: c.z,
        t: rng() * PERIM,
        speed: (1.1 + rng() * 0.6) * (rng() < 0.5 ? 1 : -1),
        colors,
        phase: rng() * 10,
      };
    });
  }, [blocks, count]);

  const groups = useRef<(THREE.Group | null)[]>([]);
  const chars = useRef<(CharacterHandle | null)[]>([]);
  const [visible, setVisible] = useState<boolean[]>(() => people.map(() => false));
  const acc = useRef(1);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    acc.current += dt;
    if (acc.current > 0.5) {
      acc.current = 0;
      const f = focus();
      const next = people.map((p) => Math.hypot(p.cx - f.x, p.cz - f.z) < 150);
      if (next.some((v, i) => v !== visible[i])) setVisible(next);
    }
    people.forEach((p, i) => {
      if (!visible[i]) return;
      p.t += p.speed * dt;
      p.phase += (Math.abs(p.speed) * dt) / 0.5;
      const pt = pointOnLoop(p.t);
      const g = groups.current[i];
      if (g) {
        g.position.set(p.cx + pt.x, CITY.SIDEWALK_HEIGHT, p.cz + pt.z);
        g.rotation.y = pt.heading + (p.speed < 0 ? Math.PI : 0);
      }
      chars.current[i]?.animate(p.phase, 0.8);
    });
  });

  return (
    <group>
      {people.map((p, i) =>
        visible[i] ? (
          <group
            key={i}
            ref={(el) => {
              groups.current[i] = el;
            }}
          >
            <CharacterMesh
              colors={p.colors}
              castShadow={false}
              ref={(el) => {
                chars.current[i] = el;
              }}
            />
          </group>
        ) : null,
      )}
    </group>
  );
}
