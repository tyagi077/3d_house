// City grid math and plot generation.
//
// The world is an infinite grid of square cells. Each cell holds one city block
// surrounded by half a road on each side. Blocks are grouped into chunks, which
// is the unit the client streams (houses are only loaded for nearby chunks).
//
//   cell = ROAD/2 | sidewalk | block interior | sidewalk | ROAD/2
//
// All coordinates are fictional game-world metres (1 unit = 1 m). Y is up.

import type { BlockType } from "./enums";

export const CITY = {
  /** Width of one grid cell (block + one road width). */
  CELL_SIZE: 64,
  /** Full road width between two blocks (two lanes + markings). */
  ROAD_WIDTH: 12,
  /** Block width including sidewalks. */
  BLOCK_SIZE: 52,
  SIDEWALK_WIDTH: 3,
  SIDEWALK_HEIGHT: 0.15,
  /** Cells per chunk side. */
  CHUNK_CELLS: 2,
} as const;

export const BLOCK_INNER = CITY.BLOCK_SIZE - CITY.SIDEWALK_WIDTH * 2; // 46

export function blockCenter(gridX: number, gridZ: number) {
  return { x: gridX * CITY.CELL_SIZE, z: gridZ * CITY.CELL_SIZE };
}

export function chunkCoordsForCell(gridX: number, gridZ: number) {
  return {
    chunkX: Math.floor(gridX / CITY.CHUNK_CELLS),
    chunkZ: Math.floor(gridZ / CITY.CHUNK_CELLS),
  };
}

export function chunkIdFor(chunkX: number, chunkZ: number) {
  return `${chunkX}_${chunkZ}`;
}

export function parseChunkId(id: string): { chunkX: number; chunkZ: number } | null {
  const m = /^(-?\d{1,4})_(-?\d{1,4})$/.exec(id);
  if (!m) return null;
  return { chunkX: Number(m[1]), chunkZ: Number(m[2]) };
}

/** World-space bounds of a chunk (x/z min and max). */
export function chunkBounds(chunkX: number, chunkZ: number) {
  const span = CITY.CHUNK_CELLS * CITY.CELL_SIZE;
  const half = CITY.CELL_SIZE / 2;
  const minX = chunkX * span - half;
  const minZ = chunkZ * span - half;
  return { minX, minZ, maxX: minX + span, maxZ: minZ + span };
}

export function chunkCenter(chunkX: number, chunkZ: number) {
  const b = chunkBounds(chunkX, chunkZ);
  return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
}

/** Grid cell containing a world position. */
export function cellAt(x: number, z: number) {
  return {
    gridX: Math.round(x / CITY.CELL_SIZE),
    gridZ: Math.round(z / CITY.CELL_SIZE),
  };
}

export interface PlotTemplate {
  /** Offset from block centre. */
  localX: number;
  localZ: number;
  width: number;
  depth: number;
  /**
   * Rotation (radians, around Y) that makes a model's front (+Z) face the road
   * the plot opens onto.
   */
  rotationY: number;
}

/**
 * Default plot layouts per block type. A plot's front edge touches the
 * sidewalk, so houses face the street.
 */
export function plotTemplatesFor(type: BlockType): PlotTemplate[] {
  const half = BLOCK_INNER / 2; // 23
  if (type === "RESIDENTIAL") {
    const width = 14;
    const depth = 20;
    const cols = [-15, 0, 15];
    const zFront = half - depth / 2; // 13
    return [
      ...cols.map((x) => ({ localX: x, localZ: zFront, width, depth, rotationY: 0 })),
      ...cols.map((x) => ({ localX: x, localZ: -zFront, width, depth, rotationY: Math.PI })),
    ];
  }
  if (type === "VILLAGE") {
    const width = 21;
    const depth = 20;
    const cols = [-11.5, 11.5];
    const zFront = half - depth / 2;
    return [
      ...cols.map((x) => ({ localX: x, localZ: zFront, width, depth, rotationY: 0 })),
      ...cols.map((x) => ({ localX: x, localZ: -zFront, width, depth, rotationY: Math.PI })),
    ];
  }
  return [];
}

export function blockHasPlots(type: BlockType) {
  return type === "RESIDENTIAL" || type === "VILLAGE";
}

/** Convert a house's local offset inside a plot to a world position. */
export function plotLocalToWorld(
  plot: { x: number; z: number; rotationY: number },
  offsetX: number,
  offsetZ: number,
) {
  const c = Math.cos(plot.rotationY);
  const s = Math.sin(plot.rotationY);
  return {
    x: plot.x + offsetX * c + offsetZ * s,
    z: plot.z - offsetX * s + offsetZ * c,
  };
}

/** Is the axis-aligned footprint (centre + size) fully inside the plot? */
export function footprintFitsPlot(
  plot: { width: number; depth: number },
  footprint: { width: number; depth: number },
  offsetX = 0,
  offsetZ = 0,
) {
  return (
    Math.abs(offsetX) + footprint.width / 2 <= plot.width / 2 + 0.01 &&
    Math.abs(offsetZ) + footprint.depth / 2 <= plot.depth / 2 + 0.01
  );
}
