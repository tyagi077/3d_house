"use client";

import { useEffect, useRef } from "react";
import { CITY, blockCenter } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import type { HudSnapshot } from "./useHudSnapshot";

const SIZE = 168;
const RANGE = 130; // metres from centre to edge

/** North-up round minimap centred on the player. Click to open the full map. */
export function Minimap({ snap }: { snap: HudSnapshot }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layout = useGame((s) => s.layout);
  const houses = useGame((s) => s.houses);
  const destination = useGame((s) => s.destination);
  const setPanel = useGame((s) => s.setPanel);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !layout) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = SIZE * dpr;
    c.height = SIZE * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = SIZE / 2 / RANGE;
    const toX = (x: number) => SIZE / 2 + (x - snap.x) * scale;
    const toY = (z: number) => SIZE / 2 + (z - snap.z) * scale;

    g.clearRect(0, 0, SIZE, SIZE);
    g.save();
    g.beginPath();
    g.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#3b3f47"; // roads / background
    g.fillRect(0, 0, SIZE, SIZE);

    const bs = CITY.BLOCK_SIZE * scale;
    const districtColor = new Map(layout.districts.map((d) => [d.slug, d.color]));
    for (const b of layout.blocks) {
      const c0 = blockCenter(b.gridX, b.gridZ);
      const x = toX(c0.x) - bs / 2;
      const y = toY(c0.z) - bs / 2;
      if (x > SIZE || y > SIZE || x + bs < 0 || y + bs < 0) continue;
      g.fillStyle = b.type === "PARK" || b.type === "TEMPLE" ? "#9fdc7c" : "#fbe9c6";
      g.fillRect(x, y, bs, bs);
      if (b.type === "DOWNTOWN" || b.type === "ENTERTAINMENT" || b.type === "TEMPLE") {
        g.fillStyle = districtColor.get(b.districtSlug) ?? "#ff6a3d";
        g.globalAlpha = 0.55;
        g.fillRect(x + bs * 0.15, y + bs * 0.15, bs * 0.7, bs * 0.7);
        g.globalAlpha = 1;
      }
    }
    for (const h of Object.values(houses)) {
      g.fillStyle = "#ff4f8b";
      g.beginPath();
      g.arc(toX(h.position.x), toY(h.position.z), 3, 0, Math.PI * 2);
      g.fill();
    }
    if (destination) {
      const dx = toX(destination.x);
      const dy = toY(destination.z);
      const r = SIZE / 2 - 6;
      const ang = Math.atan2(dy - SIZE / 2, dx - SIZE / 2);
      const dist = Math.hypot(dx - SIZE / 2, dy - SIZE / 2);
      const px = dist > r ? SIZE / 2 + Math.cos(ang) * r : dx;
      const py = dist > r ? SIZE / 2 + Math.sin(ang) * r : dy;
      g.fillStyle = "#2fbf71";
      g.strokeStyle = "#fff";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();

    // player arrow (heading: forward = (sin h, cos h); canvas y is +z)
    g.save();
    g.translate(SIZE / 2, SIZE / 2);
    g.rotate(-snap.heading + Math.PI);
    g.fillStyle = "#e5322d";
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(6.5, 7);
    g.lineTo(0, 3.5);
    g.lineTo(-6.5, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }, [snap, layout, houses, destination]);

  return (
    <button
      type="button"
      onClick={() => setPanel("map")}
      className="relative block h-[168px] w-[168px] overflow-hidden rounded-full border-4 border-white shadow-xl max-sm:h-[120px] max-sm:w-[120px]"
      aria-label="Open city map"
      title="Open map (M)"
    >
      <canvas ref={canvas} style={{ width: "100%", height: "100%" }} />
      <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-black text-white drop-shadow">N</span>
    </button>
  );
}
