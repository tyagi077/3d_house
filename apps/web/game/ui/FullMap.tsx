"use client";

import { useMemo } from "react";
import { CITY, blockCenter, type PublicHouse } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import type { Scenery } from "../world/scenery";
import { navigateToHouse, teleportTo, visitHouse } from "../navigation";
import type { HudSnapshot } from "./useHudSnapshot";

/** Whole-city map: districts, landmarks, loaded houses, your position. */
export function FullMap({ scenery, snap, onClose }: { scenery: Scenery; snap: HudSnapshot; onClose: () => void }) {
  const layout = useGame((s) => s.layout)!;
  const houses = useGame((s) => s.houses);
  const setDestination = useGame((s) => s.setDestination);
  const { minX, maxX, minZ, maxZ } = scenery.bounds;
  const pad = 20;
  const vb = `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
  const bs = CITY.BLOCK_SIZE;

  const districtLabels = useMemo(() => {
    return layout.districts
      .map((d) => {
        const blocks = layout.blocks.filter((b) => b.districtSlug === d.slug);
        if (!blocks.length) return null;
        const pts = blocks.map((b) => blockCenter(b.gridX, b.gridZ));
        return {
          d,
          x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
          z: pts.reduce((a, p) => a + p.z, 0) / pts.length,
        };
      })
      .filter(Boolean) as { d: (typeof layout.districts)[number]; x: number; z: number }[];
  }, [layout]);

  const go = (h: PublicHouse) => {
    visitHouse(h);
    onClose();
  };

  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/40 p-3" onClick={onClose}>
      <div
        className="relative flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#fff8ec] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="font-display text-2xl font-extrabold">🗺️ City map</h2>
          <button className="rounded-full bg-white px-3 py-1 text-sm font-bold shadow" onClick={onClose}>
            ✕ Close
          </button>
        </div>
        <p className="px-5 text-sm text-slate-600">Tap a pink house marker to visit, or a district to fly there.</p>
        <div className="m-3 overflow-hidden rounded-2xl bg-[#3b3f47]">
          <svg viewBox={vb} className="block h-auto max-h-[62vh] w-full">
            {layout.blocks.map((b) => {
              const c = blockCenter(b.gridX, b.gridZ);
              const color = layout.districts.find((d) => d.slug === b.districtSlug)?.color ?? "#999";
              const green = b.type === "PARK" || b.type === "TEMPLE";
              return (
                <g key={b.id}>
                  <rect x={c.x - bs / 2} y={c.z - bs / 2} width={bs} height={bs} rx={2} fill={green ? "#9fdc7c" : "#fbe9c6"} />
                  <rect x={c.x - bs / 2} y={c.z - bs / 2} width={bs} height={4} fill={color} />
                  {b.plots.map((p) => (
                    <rect
                      key={p.id}
                      x={p.x - p.width / 2 + 0.6}
                      y={p.z - p.depth / 2 + 0.6}
                      width={p.width - 1.2}
                      height={p.depth - 1.2}
                      fill={p.status === "AVAILABLE" ? "#d8f2c2" : "#f3d2a2"}
                    />
                  ))}
                </g>
              );
            })}
            {districtLabels.map(({ d, x, z }) => (
              <g
                key={d.slug}
                className="cursor-pointer"
                onClick={() => {
                  teleportTo(x, z + CITY.CELL_SIZE / 2);
                  onClose();
                }}
              >
                <rect x={x - 46} y={z - 9} width={92} height={18} rx={9} fill={d.color} opacity={0.92} />
                <text x={x} y={z + 4.5} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">
                  {d.name}
                </text>
              </g>
            ))}
            {scenery.landmarks.map((l) => (
              <text key={l.id} x={l.x} y={l.z - 34} textAnchor="middle" fontSize={16}>
                {l.icon}
              </text>
            ))}
            {Object.values(houses).map((h) => (
              <circle
                key={h.id}
                cx={h.position.x}
                cy={h.position.z}
                r={4}
                fill="#ff4f8b"
                stroke="#fff"
                strokeWidth={1.5}
                className="cursor-pointer"
                onClick={() => go(h)}
              >
                <title>@{h.instagramUsername} — {h.houseName}</title>
              </circle>
            ))}
            <circle cx={snap.x} cy={snap.z} r={5} fill="#e5322d" stroke="#fff" strokeWidth={2} />
          </svg>
        </div>
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          {Object.values(houses)
            .slice(0, 8)
            .map((h) => (
              <button
                key={h.id}
                className="rounded-full bg-white px-3 py-1 text-xs font-bold shadow hover:bg-orange-50"
                onClick={() => {
                  navigateToHouse(h);
                  onClose();
                }}
              >
                🧭 @{h.instagramUsername}
              </button>
            ))}
          {Object.keys(houses).length === 0 && (
            <span className="text-xs text-slate-500">
              Houses appear on the map as you explore their neighbourhoods. Use search to find anyone.
            </span>
          )}
          <button className="ml-auto text-xs font-semibold text-slate-500 underline" onClick={() => setDestination(null)}>
            Clear route
          </button>
        </div>
      </div>
    </div>
  );
}
