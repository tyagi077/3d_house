// Lightweight collision world: axis-aligned boxes in a spatial hash.
// Characters and cars are circles on the XZ plane. Static scenery is
// registered once from the layout; house boxes come and go with chunks.

import { CITY, cellAt } from "@dreamer/shared";

export interface Box {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Top of the box. Lower obstacles can be stepped onto. */
  height: number;
}

const CELL = CITY.CELL_SIZE;
const grid = new Map<string, Box[]>();
const byId = new Map<string, Box>();
const blockCells = new Set<string>();

const key = (gx: number, gz: number) => `${gx},${gz}`;

function cellsFor(b: Box) {
  const out: string[] = [];
  const gx0 = Math.round(b.minX / CELL);
  const gx1 = Math.round(b.maxX / CELL);
  const gz0 = Math.round(b.minZ / CELL);
  const gz1 = Math.round(b.maxZ / CELL);
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) out.push(key(gx, gz));
  return out;
}

export function addBox(b: Box) {
  removeBox(b.id);
  byId.set(b.id, b);
  for (const k of cellsFor(b)) {
    const list = grid.get(k) ?? [];
    list.push(b);
    grid.set(k, list);
  }
}

export function removeBox(id: string) {
  const b = byId.get(id);
  if (!b) return;
  byId.delete(id);
  for (const k of cellsFor(b)) {
    const list = grid.get(k);
    if (!list) continue;
    const i = list.indexOf(b);
    if (i >= 0) list.splice(i, 1);
  }
}

export function removeByPrefix(prefix: string) {
  for (const id of [...byId.keys()]) if (id.startsWith(prefix)) removeBox(id);
}

export function setBlockCells(cells: { gridX: number; gridZ: number }[]) {
  blockCells.clear();
  for (const c of cells) blockCells.add(key(c.gridX, c.gridZ));
}

/** Height of the walkable surface (road 0, sidewalks/blocks raised). */
export function groundHeightAt(x: number, z: number) {
  const { gridX, gridZ } = cellAt(x, z);
  if (!blockCells.has(key(gridX, gridZ))) return 0;
  const lx = x - gridX * CELL;
  const lz = z - gridZ * CELL;
  const half = CITY.BLOCK_SIZE / 2;
  return Math.abs(lx) <= half && Math.abs(lz) <= half ? CITY.SIDEWALK_HEIGHT : 0;
}

function nearby(x: number, z: number) {
  const { gridX, gridZ } = cellAt(x, z);
  const out: Box[] = [];
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(key(gridX + dx, gridZ + dz));
      if (list) for (const b of list) if (!out.includes(b)) out.push(b);
    }
  return out;
}

/**
 * Push a circle out of any boxes it overlaps. Mutates pos. Returns true if a
 * collision happened. Boxes lower than `stepHeight` above `footY` are ignored
 * (they can be walked over / jumped onto).
 */
export function resolveCircle(pos: { x: number; z: number }, radius: number, footY = 0, stepHeight = 0.35) {
  let hit = false;
  for (const b of nearby(pos.x, pos.z)) {
    if (b.height <= footY + stepHeight) continue;
    const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    hit = true;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = cx + (dx / d) * radius;
      pos.z = cz + (dz / d) * radius;
    } else {
      // Centre is inside the box: push out along the shallowest axis.
      const left = pos.x - b.minX;
      const right = b.maxX - pos.x;
      const back = pos.z - b.minZ;
      const front = b.maxZ - pos.z;
      const m = Math.min(left, right, back, front);
      if (m === left) pos.x = b.minX - radius;
      else if (m === right) pos.x = b.maxX + radius;
      else if (m === back) pos.z = b.minZ - radius;
      else pos.z = b.maxZ + radius;
    }
  }
  return hit;
}

/** Highest box top under a point (for standing on low obstacles). */
export function supportHeightAt(x: number, z: number, footY: number, stepHeight = 0.6) {
  let h = groundHeightAt(x, z);
  for (const b of nearby(x, z)) {
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && b.height <= footY + stepHeight) {
      h = Math.max(h, b.height);
    }
  }
  return h;
}

/** Axis-aligned bounds of a rotated rectangle. */
export function rotatedRectBox(
  id: string,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  rotationY: number,
  height: number,
): Box {
  const c = Math.abs(Math.cos(rotationY));
  const s = Math.abs(Math.sin(rotationY));
  const ex = halfW * c + halfD * s;
  const ez = halfW * s + halfD * c;
  return { id, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, height };
}
