"use client";

import { useMemo, useState } from "react";
import { CITY, blockCenter, type AdminBlockDto, type AdminPlotDto } from "@dreamer/shared";
import { PLOT_COLOR } from "./ui";

/**
 * Top-down map of every block and plot (world coordinates, north up).
 * Click a plot to select it; `canSelect` decides which plots are clickable.
 * Click an empty grid cell (when `onCellClick` is given) to add a block.
 */
export function PlotMap({
  blocks,
  plots,
  selectedPlotId,
  highlightPlotId,
  canSelect = () => true,
  onSelect,
  onCellClick,
  selectedBlockId,
  onBlockClick,
  className,
}: {
  blocks: AdminBlockDto[];
  plots: AdminPlotDto[];
  selectedPlotId?: string | null;
  highlightPlotId?: string | null;
  canSelect?: (p: AdminPlotDto) => boolean;
  onSelect?: (p: AdminPlotDto) => void;
  onCellClick?: (gridX: number, gridZ: number) => void;
  selectedBlockId?: string | null;
  onBlockClick?: (b: AdminBlockDto) => void;
  className?: string;
}) {
  const [hover, setHover] = useState<AdminPlotDto | null>(null);
  const C = CITY.CELL_SIZE;

  const bounds = useMemo(() => {
    let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
    for (const b of blocks) {
      minX = Math.min(minX, b.gridX); maxX = Math.max(maxX, b.gridX);
      minZ = Math.min(minZ, b.gridZ); maxZ = Math.max(maxZ, b.gridZ);
    }
    // One extra ring of empty cells so new blocks can be added around the edge.
    const pad = onCellClick ? 1 : 0;
    return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
  }, [blocks, onCellClick]);

  const occupied = useMemo(() => new Set(blocks.map((b) => `${b.gridX},${b.gridZ}`)), [blocks]);
  const vb = {
    x: (bounds.minX - 0.5) * C,
    y: (bounds.minZ - 0.5) * C,
    w: (bounds.maxX - bounds.minX + 1) * C,
    h: (bounds.maxZ - bounds.minZ + 1) * C,
  };

  const cells: [number, number][] = [];
  if (onCellClick)
    for (let gx = bounds.minX; gx <= bounds.maxX; gx++)
      for (let gz = bounds.minZ; gz <= bounds.maxZ; gz++) if (!occupied.has(`${gx},${gz}`)) cells.push([gx, gz]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="h-auto w-full rounded-2xl bg-[#4a4d55]" role="img" aria-label="City plot map">
        {cells.map(([gx, gz]) => {
          const c = blockCenter(gx, gz);
          return (
            <g key={`cell-${gx},${gz}`} className="cursor-pointer" onClick={() => onCellClick?.(gx, gz)}>
              <rect x={c.x - CITY.BLOCK_SIZE / 2} y={c.z - CITY.BLOCK_SIZE / 2} width={CITY.BLOCK_SIZE} height={CITY.BLOCK_SIZE} rx={4} fill="#5b5f69" stroke="#8b909b" strokeDasharray="4 4" />
              <text x={c.x} y={c.z + 6} textAnchor="middle" fontSize={18} fontWeight={800} fill="#c9cdd5">+</text>
            </g>
          );
        })}
        {blocks.map((b) => {
          const c = blockCenter(b.gridX, b.gridZ);
          const selected = b.id === selectedBlockId;
          return (
            <g key={b.id} onClick={onBlockClick ? () => onBlockClick(b) : undefined} className={onBlockClick ? "cursor-pointer" : undefined}>
              <rect
                x={c.x - CITY.BLOCK_SIZE / 2}
                y={c.z - CITY.BLOCK_SIZE / 2}
                width={CITY.BLOCK_SIZE}
                height={CITY.BLOCK_SIZE}
                rx={4}
                fill="#cfe9b8"
                stroke={selected ? "#ffffff" : b.districtColor}
                strokeWidth={selected ? 4 : 3}
              />
              <text x={c.x} y={c.z - CITY.BLOCK_SIZE / 2 + 9} textAnchor="middle" fontSize={7} fontWeight={800} fill="#1d2433" opacity={0.7}>
                {b.code} · {b.type.toLowerCase()}
              </text>
            </g>
          );
        })}
        {plots.map((p) => {
          const clickable = Boolean(onSelect) && canSelect(p);
          const selected = p.id === selectedPlotId;
          const highlighted = p.id === highlightPlotId;
          return (
            <g
              key={p.id}
              transform={`translate(${p.x} ${p.z}) rotate(${(-p.rotationY * 180) / Math.PI})`}
              className={clickable ? "cursor-pointer" : "cursor-not-allowed"}
              onClick={clickable ? () => onSelect?.(p) : undefined}
              onMouseEnter={() => setHover(p)}
              onMouseLeave={() => setHover((h) => (h?.id === p.id ? null : h))}
            >
              <rect
                x={-p.width / 2}
                y={-p.depth / 2}
                width={p.width}
                height={p.depth}
                rx={1.5}
                fill={PLOT_COLOR[p.status]}
                opacity={clickable || selected || highlighted ? 1 : 0.55}
                stroke={selected ? "#ffffff" : highlighted ? "#1d2433" : "#2b3a22"}
                strokeWidth={selected || highlighted ? 2 : 0.4}
              />
              {/* street side (+Z, local) */}
              <rect x={-p.width / 2} y={p.depth / 2 - 1.2} width={p.width} height={1.2} fill="#1d2433" opacity={0.35} />
            </g>
          );
        })}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute top-2 left-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-bold shadow">
          <p className="font-extrabold">{hover.code}</p>
          <p className="text-ink/60">
            {hover.districtName} · {hover.width}×{hover.depth} m · {hover.status.toLowerCase()}
          </p>
          {hover.house && <p className="text-ink/60">{hover.house.code} @{hover.house.instagramUsername}</p>}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold text-ink/60">
        {Object.entries(PLOT_COLOR).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: c }} /> {k.toLowerCase()}
          </span>
        ))}
        <span className="flex items-center gap-1"><span className="h-1.5 w-3 bg-ink/40" /> street side</span>
      </div>
    </div>
  );
}
