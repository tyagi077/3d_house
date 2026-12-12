"use client";

// DEVELOPMENT ONLY (NEXT_PUBLIC_DEV_PLACEHOLDER_HOUSES=true).
// Simple coloured boxes on EMPTY plots so streets, scale and camera can be
// judged before real houses exist. They are not clickable, carry no username,
// are never drawn on a plot that has a house, and are not a substitute for
// any uploaded model.

import { useMemo } from "react";
import { CITY, type PublicBlock } from "@dreamer/shared";
import { mulberry32, type Part } from "../world/scenery";
import { GEO, InstancedParts, MAT } from "../world/assets";

const ROOFS = ["#e94f37", "#3d7be0", "#f2c230", "#7b5ce1", "#2fa36b", "#ff8a3d", "#22a6b3"];

export function DevPlaceholderHouses({ blocks }: { blocks: PublicBlock[] }) {
  const { walls, roofs } = useMemo(() => {
    const walls: Part[] = [];
    const roofs: Part[] = [];
    const rng = mulberry32(5);
    for (const b of blocks)
      for (const p of b.plots) {
        if (p.status !== "AVAILABLE") continue;
        const w = Math.min(p.width - 4, 10);
        const d = Math.min(p.depth - 8, 9);
        const h = 3.2 * (1 + Math.floor(rng() * 2));
        const y = CITY.SIDEWALK_HEIGHT;
        // shift back from the street a little
        const back = -1.5;
        const x = p.x + Math.sin(p.rotationY) * back;
        const z = p.z + Math.cos(p.rotationY) * back;
        walls.push({ x, y: y + h / 2, z, sx: w, sy: h, sz: d, ry: p.rotationY, color: "#f4efe6" });
        roofs.push({ x, y: y + h + 1.1, z, sx: w * 0.78, sy: 2.2, sz: d * 0.78, ry: p.rotationY + Math.PI / 4, color: ROOFS[Math.floor(rng() * ROOFS.length)] });
      }
    return { walls, roofs };
  }, [blocks]);

  return (
    <group>
      <InstancedParts parts={walls} geometry={GEO.box} material={MAT.tinted} castShadow receiveShadow />
      <InstancedParts parts={roofs} geometry={GEO.cone4} material={MAT.tinted} castShadow />
    </group>
  );
}
