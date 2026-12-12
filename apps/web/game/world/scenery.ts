// Deterministic city scenery built from the layout the API returns.
// Nothing here is a house: houses are only ever the admin-uploaded GLB models.
// Scenery is grouped per chunk so each chunk's instanced meshes can be
// frustum-culled and dropped from rendering when far away.

import type { CityLayout, PublicBlock, PublicPlot } from "@dreamer/shared";
import { BLOCK_INNER, CITY, blockCenter } from "@dreamer/shared";
import type { Box } from "../physics/colliders";

export interface Part {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry?: number;
  rz?: number;
  color?: string;
}

export interface PlotSign {
  x: number;
  z: number;
  ry: number;
  code: string;
}

export interface Landmark {
  id: string;
  label: string;
  icon: string;
  /** point on the road in front of the landmark */
  x: number;
  z: number;
}

export interface ChunkScenery {
  id: string;
  center: { x: number; z: number };
  roads: Part[];
  laneDashes: Part[];
  crosswalks: Part[];
  slabs: Part[];
  tops: Part[];
  paths: Part[];
  plotPatches: Part[];
  hedges: Part[];
  trunks: Part[];
  canopies: Part[];
  pines: Part[];
  lampPoles: Part[];
  lampArms: Part[];
  lampHeads: Part[];
  signalPoles: Part[];
  signalBoxes: Part[];
  signalLights: Part[];
  mailboxes: Part[];
  posts: Part[];
  signBoards: Part[];
  plotSigns: PlotSign[];
  boxes: Part[]; // generic coloured boxes (towers, stalls, benches…)
  cones: Part[]; // 4-sided pyramids/cones (spire tips, stall roofs)
  fountains: { x: number; z: number }[];
  temples: { x: number; z: number }[];
  wheels: { x: number; z: number }[];
}

export interface Scenery {
  chunks: Map<string, ChunkScenery>;
  colliders: Box[];
  landmarks: Landmark[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const C = CITY.CELL_SIZE;
const R = CITY.ROAD_WIDTH;
const HALF = CITY.BLOCK_SIZE / 2; // 26
const IH = BLOCK_INNER / 2; // 23
const TOP_Y = CITY.SIDEWALK_HEIGHT;

export const PALETTE = {
  asphalt: "#4a4d55",
  sidewalk: "#ece7dc",
  grass: "#7fd05a",
  plaza: "#ddd6c6",
  path: "#f1ebdd",
  plotFree: "#a6e27c",
  plotUsed: "#78c955",
  plotDisabled: "#cbc4aa",
  hedge: "#2f8a3e",
  lane: "#ffcc1a",
  crosswalk: "#ffffff",
  trunk: "#7a5230",
  canopy: ["#3fa34d", "#4fb84a", "#2f9145", "#5cc050"],
  pine: ["#2e8b3e", "#3a9d47", "#257a36"],
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyChunk(id: string): ChunkScenery {
  return {
    id,
    center: { x: 0, z: 0 },
    roads: [],
    laneDashes: [],
    crosswalks: [],
    slabs: [],
    tops: [],
    paths: [],
    plotPatches: [],
    hedges: [],
    trunks: [],
    canopies: [],
    pines: [],
    lampPoles: [],
    lampArms: [],
    lampHeads: [],
    signalPoles: [],
    signalBoxes: [],
    signalLights: [],
    mailboxes: [],
    posts: [],
    signBoards: [],
    plotSigns: [],
    boxes: [],
    cones: [],
    fountains: [],
    temples: [],
    wheels: [],
  };
}

/** Rotate a plot-local offset into world space. */
function local(rot: number, lx: number, lz: number) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

export function buildScenery(layout: CityLayout): Scenery {
  const chunks = new Map<string, ChunkScenery>();
  const colliders: Box[] = [];
  const landmarks: Landmark[] = [];
  const seenEdges = new Set<string>();
  const seenCorners = new Set<string>();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  const chunkFor = (b: PublicBlock) => {
    let ch = chunks.get(b.chunkId);
    if (!ch) {
      ch = emptyChunk(b.chunkId);
      chunks.set(b.chunkId, ch);
    }
    return ch;
  };

  // Pick the downtown block closest to the origin for the signature spire.
  const downtown = layout.blocks.filter((b) => b.type === "DOWNTOWN");
  const burj = downtown.sort((a, b) => Math.abs(a.gridX) + Math.abs(a.gridZ) - (Math.abs(b.gridX) + Math.abs(b.gridZ)))[0];

  for (const block of layout.blocks) {
    const ch = chunkFor(block);
    const { x: cx, z: cz } = blockCenter(block.gridX, block.gridZ);
    const rng = mulberry32(block.seed);
    minX = Math.min(minX, cx - C / 2);
    maxX = Math.max(maxX, cx + C / 2);
    minZ = Math.min(minZ, cz - C / 2);
    maxZ = Math.max(maxZ, cz + C / 2);

    addRoads(ch, block, cx, cz, seenEdges, seenCorners);

    // Block base
    ch.slabs.push({ x: cx, y: TOP_Y / 2, z: cz, sx: HALF * 2, sy: TOP_Y, sz: HALF * 2, color: PALETTE.sidewalk });
    const topColor = block.type === "DOWNTOWN" ? PALETTE.plaza : PALETTE.grass;
    ch.tops.push({ x: cx, y: TOP_Y + 0.005, z: cz, sx: IH * 2, sy: 0.01, sz: IH * 2, color: topColor });

    addStreetFurniture(ch, block, cx, cz, rng, colliders);

    switch (block.type) {
      case "RESIDENTIAL":
      case "VILLAGE":
        addResidential(ch, block, cx, cz, rng);
        break;
      case "DOWNTOWN":
        addDowntown(ch, block, cx, cz, rng, colliders, block === burj);
        if (block === burj) landmarks.push({ id: "burj", label: "Burj Downtown", icon: "🏙️", x: cx, z: cz + C / 2 });
        break;
      case "PARK":
        addPark(ch, block, cx, cz, rng, colliders);
        if (!landmarks.some((l) => l.id === "park"))
          landmarks.push({ id: "park", label: "Central Park", icon: "🌳", x: cx, z: cz + C / 2 });
        break;
      case "TEMPLE":
        addTemple(ch, block, cx, cz, rng, colliders);
        landmarks.push({ id: `temple-${block.id}`, label: "Temple", icon: "🛕", x: cx, z: cz + C / 2 });
        break;
      case "ENTERTAINMENT":
        addEntertainment(ch, block, cx, cz, rng, colliders);
        landmarks.push({ id: `wheel-${block.id}`, label: "Ferris Wheel", icon: "🎡", x: cx, z: cz + C / 2 });
        break;
    }
  }

  for (const ch of chunks.values()) {
    const blocks = layout.blocks.filter((b) => b.chunkId === ch.id);
    const pts = blocks.map((b) => blockCenter(b.gridX, b.gridZ));
    ch.center = {
      x: pts.reduce((a, p) => a + p.x, 0) / Math.max(1, pts.length),
      z: pts.reduce((a, p) => a + p.z, 0) / Math.max(1, pts.length),
    };
  }

  if (!Number.isFinite(minX)) {
    minX = minZ = -C;
    maxX = maxZ = C;
  }
  return { chunks, colliders, landmarks, bounds: { minX, maxX, minZ, maxZ } };
}

// ── Roads ────────────────────────────────────────────────────

function addRoads(
  ch: ChunkScenery,
  block: PublicBlock,
  cx: number,
  cz: number,
  seenEdges: Set<string>,
  seenCorners: Set<string>,
) {
  const gx = block.gridX;
  const gz = block.gridZ;
  const segLen = C - R;
  const edges: { key: string; x: number; z: number; horizontal: boolean }[] = [
    { key: `H:${gx}:${2 * gz - 1}`, x: cx, z: cz - C / 2, horizontal: true },
    { key: `H:${gx}:${2 * gz + 1}`, x: cx, z: cz + C / 2, horizontal: true },
    { key: `V:${2 * gx - 1}:${gz}`, x: cx - C / 2, z: cz, horizontal: false },
    { key: `V:${2 * gx + 1}:${gz}`, x: cx + C / 2, z: cz, horizontal: false },
  ];
  for (const e of edges) {
    if (seenEdges.has(e.key)) continue;
    seenEdges.add(e.key);
    ch.roads.push({
      x: e.x,
      y: 0.01,
      z: e.z,
      sx: e.horizontal ? segLen + 0.02 : R,
      sy: 0.02,
      sz: e.horizontal ? R : segLen + 0.02,
      color: PALETTE.asphalt,
    });
    for (const off of [-21, -15, -9, -3, 3, 9, 15, 21]) {
      ch.laneDashes.push(
        e.horizontal
          ? { x: e.x + off, y: 0.03, z: e.z, sx: 3, sy: 0.02, sz: 0.3 }
          : { x: e.x, y: 0.03, z: e.z + off, sx: 0.3, sy: 0.02, sz: 3 },
      );
    }
    for (const end of [-1, 1]) {
      const along = end * (segLen / 2 - 1.6);
      for (let i = 0; i < 8; i++) {
        const across = -4.2 + i * 1.2;
        ch.crosswalks.push(
          e.horizontal
            ? { x: e.x + along, y: 0.03, z: e.z + across, sx: 2.4, sy: 0.02, sz: 0.6 }
            : { x: e.x + across, y: 0.03, z: e.z + along, sx: 0.6, sy: 0.02, sz: 2.4 },
        );
      }
    }
  }
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const key = `C:${2 * gx + dx}:${2 * gz + dz}`;
    if (seenCorners.has(key)) continue;
    seenCorners.add(key);
    ch.roads.push({ x: cx + (dx * C) / 2, y: 0.01, z: cz + (dz * C) / 2, sx: R + 0.02, sy: 0.02, sz: R + 0.02, color: PALETTE.asphalt });
  }
}

// ── Street furniture (trees, lights, signals) ────────────────

function tree(ch: ChunkScenery, x: number, z: number, rng: () => number, y = TOP_Y, scale = 1) {
  const s = (0.85 + rng() * 0.35) * scale;
  ch.trunks.push({ x, y: y + 1.1 * s, z, sx: s, sy: s, sz: s });
  ch.canopies.push({
    x,
    y: y + 3.4 * s,
    z,
    sx: 1.9 * s,
    sy: 1.7 * s,
    sz: 1.9 * s,
    ry: rng() * Math.PI,
    color: PALETTE.canopy[Math.floor(rng() * PALETTE.canopy.length)],
  });
}

function pine(ch: ChunkScenery, x: number, z: number, rng: () => number, y = TOP_Y) {
  const s = 0.8 + rng() * 0.5;
  ch.trunks.push({ x, y: y + 0.6 * s, z, sx: s * 0.8, sy: s * 0.55, sz: s * 0.8 });
  ch.pines.push({
    x,
    y: y + 2.6 * s,
    z,
    sx: 1.5 * s,
    sy: 3.6 * s,
    sz: 1.5 * s,
    color: PALETTE.pine[Math.floor(rng() * PALETTE.pine.length)],
  });
}

function trunkCollider(colliders: Box[], id: string, x: number, z: number) {
  colliders.push({ id, minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, height: 4 });
}

function addStreetFurniture(
  ch: ChunkScenery,
  block: PublicBlock,
  cx: number,
  cz: number,
  rng: () => number,
  colliders: Box[],
) {
  const sides = [
    { nx: 0, nz: -1 },
    { nx: 0, nz: 1 },
    { nx: -1, nz: 0 },
    { nx: 1, nz: 0 },
  ];
  const treeOffsets = block.type === "DOWNTOWN" ? [-19, 19] : [-19, -5, 5, 19];
  sides.forEach((s, si) => {
    const tx = -s.nz; // tangent
    const tz = s.nx;
    for (const t of treeOffsets) {
      const x = cx + s.nx * 24.3 + tx * t;
      const z = cz + s.nz * 24.3 + tz * t;
      tree(ch, x, z, rng);
      trunkCollider(colliders, `tree:${block.id}:${si}:${t}`, x, z);
    }
    for (const t of [-12, 12]) {
      const x = cx + s.nx * 25.3 + tx * t;
      const z = cz + s.nz * 25.3 + tz * t;
      ch.lampPoles.push({ x, y: TOP_Y + 3, z, sx: 1, sy: 6, sz: 1 });
      ch.lampArms.push({ x: x + s.nx * 1.0, y: TOP_Y + 6, z: z + s.nz * 1.0, sx: s.nx ? 2.2 : 0.16, sy: 0.16, sz: s.nz ? 2.2 : 0.16 });
      ch.lampHeads.push({ x: x + s.nx * 1.9, y: TOP_Y + 5.85, z: z + s.nz * 1.9, sx: 0.7, sy: 0.22, sz: 0.7 });
      colliders.push({ id: `lamp:${block.id}:${si}:${t}`, minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2, height: 6 });
    }
  });

  // Traffic signals on two diagonal corners.
  for (const [dx, dz] of [
    [1, -1],
    [-1, 1],
  ]) {
    const x = cx + dx * 25;
    const z = cz + dz * 25;
    ch.signalPoles.push({ x, y: TOP_Y + 2.2, z, sx: 1, sy: 4.4, sz: 1 });
    ch.signalBoxes.push({ x, y: TOP_Y + 4.6, z, sx: 0.5, sy: 1.5, sz: 0.5, ry: Math.atan2(dx, dz) });
    const lights = ["#ff3b30", "#ffcc00", "#34c759"];
    lights.forEach((color, i) => {
      ch.signalLights.push({
        x: x + dx * 0.18,
        y: TOP_Y + 5.05 - i * 0.45,
        z: z + dz * 0.18,
        sx: 0.3,
        sy: 0.3,
        sz: 0.3,
        color: i === 1 ? "#6b5a1a" : color,
      });
    });
    colliders.push({ id: `signal:${block.id}:${dx}`, minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25, height: 5 });
  }
}

// ── Residential & village blocks ─────────────────────────────

function addResidential(ch: ChunkScenery, block: PublicBlock, cx: number, cz: number, rng: () => number) {
  // Backyard hedge between the two rows.
  ch.hedges.push({ x: cx, y: TOP_Y + 0.5, z: cz, sx: IH * 2 - 1, sy: 1, sz: 0.7 });
  for (const plot of block.plots) addPlot(ch, plot);
  if (block.type === "VILLAGE") {
    for (const x of [-20, 20]) tree(ch, cx + x, cz + (rng() - 0.5) * 1.5, rng, TOP_Y, 1.2);
  }
}

function addPlot(ch: ChunkScenery, p: PublicPlot) {
  const color = p.status === "AVAILABLE" ? PALETTE.plotFree : p.status === "DISABLED" ? PALETTE.plotDisabled : PALETTE.plotUsed;
  ch.plotPatches.push({ x: p.x, y: TOP_Y + 0.02, z: p.z, sx: p.width - 0.6, sy: 0.02, sz: p.depth - 0.6, ry: p.rotationY, color });

  const at = (lx: number, lz: number) => {
    const o = local(p.rotationY, lx, lz);
    return { x: p.x + o.x, z: p.z + o.z };
  };
  const front = p.depth / 2;
  const walk = at(0, front - 2.6);
  ch.paths.push({ x: walk.x, y: TOP_Y + 0.04, z: walk.z, sx: 2.2, sy: 0.02, sz: 5.2, ry: p.rotationY, color: PALETTE.path });

  const segLen = p.width / 2 - 1.9;
  for (const side of [-1, 1]) {
    const c = at(side * (1.6 + segLen / 2), front - 0.4);
    ch.hedges.push({ x: c.x, y: TOP_Y + 0.45, z: c.z, sx: segLen, sy: 0.9, sz: 0.6, ry: p.rotationY });
  }
  const mb = at(2.2, front - 0.9);
  ch.posts.push({ x: mb.x, y: TOP_Y + 0.5, z: mb.z, sx: 0.08, sy: 1, sz: 0.08 });
  ch.mailboxes.push({ x: mb.x, y: TOP_Y + 1.1, z: mb.z, sx: 0.32, sy: 0.32, sz: 0.5, ry: p.rotationY });

  if (p.status === "AVAILABLE") {
    const s = at(-3.2, front - 1.6);
    ch.posts.push({ x: s.x, y: TOP_Y + 0.7, z: s.z, sx: 0.1, sy: 1.4, sz: 0.1 });
    ch.signBoards.push({ x: s.x, y: TOP_Y + 1.5, z: s.z, sx: 1.9, sy: 0.9, sz: 0.08, ry: p.rotationY });
    ch.plotSigns.push({ x: s.x, z: s.z, ry: p.rotationY, code: p.code });
  }
}

// ── Downtown ─────────────────────────────────────────────────

function addDowntown(
  ch: ChunkScenery,
  block: PublicBlock,
  cx: number,
  cz: number,
  rng: () => number,
  colliders: Box[],
  signature: boolean,
) {
  if (signature) {
    spireTower(ch, cx, cz, 18, 150, colliders, `tower:${block.id}:burj`);
    for (const [x, z] of [
      [-16, -16],
      [16, -16],
      [-16, 16],
      [16, 16],
    ])
      tree(ch, cx + x, cz + z, rng, TOP_Y, 1.3);
    // small fountains in the plaza
    ch.fountains.push({ x: cx, z: cz + 17 });
    colliders.push({ id: `fountain:${block.id}`, minX: cx - 4.2, maxX: cx + 4.2, minZ: cz + 12.8, maxZ: cz + 21.2, height: 0.8 });
    return;
  }
  for (const [qx, qz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const w = 12 + Math.floor(rng() * 6);
    const d = 12 + Math.floor(rng() * 6);
    const x = cx + qx * 11.5;
    const z = cz + qz * 11.5;
    const r = rng();
    const id = `tower:${block.id}:${qx}:${qz}`;
    if (r < 0.55) glassTower(ch, x, z, w, d, 24 + Math.floor(rng() * 46), colliders, id);
    else if (r < 0.82) beigeTower(ch, x, z, w, d, 14 + Math.floor(rng() * 26), colliders, id);
    else spireTower(ch, x, z, Math.min(w, d), 50 + Math.floor(rng() * 40), colliders, id);
  }
}

function glassTower(ch: ChunkScenery, x: number, z: number, w: number, d: number, h: number, colliders: Box[], id: string) {
  const base = TOP_Y;
  ch.boxes.push({ x, y: base + h / 2, z, sx: w - 1.4, sy: h, sz: d - 1.4, color: "#22427a" });
  for (let y = 3.6; y < h; y += 3.6) {
    ch.boxes.push({ x, y: base + y, z, sx: w, sy: 0.35, sz: d, color: "#f2efe6" });
    if (Math.round(y / 3.6) % 2 === 0) {
      ch.boxes.push({ x, y: base + y + 0.45, z: z + d / 2 - 0.25, sx: w - 1, sy: 0.5, sz: 0.5, color: "#4caf50" });
    }
  }
  ch.boxes.push({ x, y: base + h + 0.3, z, sx: w, sy: 0.6, sz: d, color: "#f2efe6" });
  // service core like the reference tower
  ch.boxes.push({ x: x + w / 2 - 1.2, y: base + (h + 6) / 2, z: z - d / 2 + 1.2, sx: 2.6, sy: h + 6, sz: 2.6, color: "#5a4636" });
  colliders.push({ id, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: h });
}

function beigeTower(ch: ChunkScenery, x: number, z: number, w: number, d: number, h: number, colliders: Box[], id: string) {
  const base = TOP_Y;
  ch.boxes.push({ x, y: base + h / 2, z, sx: w, sy: h, sz: d, color: "#ecdfc6" });
  for (let y = 2.2; y < h - 1; y += 3.2) {
    ch.boxes.push({ x, y: base + y, z, sx: w + 0.08, sy: 1.2, sz: d + 0.08, color: "#2c4f86" });
  }
  ch.boxes.push({ x, y: base + h + 0.4, z, sx: w * 0.6, sy: 0.8, sz: d * 0.6, color: "#8b6b4a" });
  colliders.push({ id, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: h });
}

function spireTower(ch: ChunkScenery, x: number, z: number, w: number, h: number, colliders: Box[], id: string) {
  const fractions = [0.34, 0.24, 0.17, 0.13, 0.12];
  let y = TOP_Y;
  fractions.forEach((f, i) => {
    const size = w * (1 - i * 0.17);
    const th = h * f;
    ch.boxes.push({ x, y: y + th / 2, z, sx: size, sy: th, sz: size, color: "#c8ccd3" });
    for (let by = 3; by < th; by += 3.2) {
      ch.boxes.push({ x, y: y + by, z, sx: size + 0.25, sy: 0.3, sz: size + 0.25, color: "#eef0f3" });
    }
    y += th;
  });
  ch.cones.push({ x, y: y + h * 0.09, z, sx: w * 0.12, sy: h * 0.18, sz: w * 0.12, color: "#d7dbe0" });
  colliders.push({ id, minX: x - w / 2, maxX: x + w / 2, minZ: z - w / 2, maxZ: z + w / 2, height: h });
}

// ── Park ─────────────────────────────────────────────────────

function addPark(ch: ChunkScenery, block: PublicBlock, cx: number, cz: number, rng: () => number, colliders: Box[]) {
  ch.paths.push({ x: cx, y: TOP_Y + 0.03, z: cz, sx: IH * 2, sy: 0.02, sz: 3.6, color: PALETTE.path });
  ch.paths.push({ x: cx, y: TOP_Y + 0.03, z: cz, sx: 3.6, sy: 0.02, sz: IH * 2, color: PALETTE.path });
  ch.fountains.push({ x: cx, z: cz });
  colliders.push({ id: `fountain:${block.id}`, minX: cx - 4.2, maxX: cx + 4.2, minZ: cz - 4.2, maxZ: cz + 4.2, height: 0.8 });
  for (const [x, z, ry] of [
    [8, 3.2, 0],
    [-8, -3.2, Math.PI],
    [3.2, -8, Math.PI / 2],
    [-3.2, 8, -Math.PI / 2],
  ]) {
    bench(ch, cx + x, cz + z, ry);
  }
  let placed = 0;
  for (let i = 0; i < 80 && placed < 26; i++) {
    const lx = (rng() - 0.5) * 42;
    const lz = (rng() - 0.5) * 42;
    if (Math.abs(lx) < 3.5 || Math.abs(lz) < 3.5 || Math.hypot(lx, lz) < 8) continue;
    if (rng() < 0.55) pine(ch, cx + lx, cz + lz, rng);
    else tree(ch, cx + lx, cz + lz, rng, TOP_Y, 1.15);
    trunkCollider(colliders, `ptree:${block.id}:${i}`, cx + lx, cz + lz);
    placed++;
  }
}

function bench(ch: ChunkScenery, x: number, z: number, ry: number) {
  ch.boxes.push({ x, y: TOP_Y + 0.45, z, sx: 1.8, sy: 0.12, sz: 0.5, ry, color: "#a0673a" });
  const back = local(ry, 0, -0.25);
  ch.boxes.push({ x: x + back.x, y: TOP_Y + 0.75, z: z + back.z, sx: 1.8, sy: 0.4, sz: 0.1, ry, color: "#a0673a" });
}

// ── Temple ───────────────────────────────────────────────────

function addTemple(ch: ChunkScenery, block: PublicBlock, cx: number, cz: number, rng: () => number, colliders: Box[]) {
  ch.temples.push({ x: cx, z: cz });
  colliders.push({ id: `temple-platform:${block.id}`, minX: cx - 13, maxX: cx + 13, minZ: cz - 13, maxZ: cz + 13, height: TOP_Y + 0.5 });
  colliders.push({ id: `temple:${block.id}`, minX: cx - 6, maxX: cx + 6, minZ: cz - 7, maxZ: cz + 6, height: 30 });
  ch.paths.push({ x: cx, y: TOP_Y + 0.03, z: cz + 18, sx: 4, sy: 0.02, sz: 10, color: PALETTE.path });
  for (const [x, z] of [
    [-18, -18],
    [18, -18],
    [-18, 18],
    [18, 18],
    [-19, 0],
    [19, 0],
  ]) {
    if (rng() < 0.5) pine(ch, cx + x, cz + z, rng);
    else tree(ch, cx + x, cz + z, rng, TOP_Y, 1.2);
    trunkCollider(colliders, `ttree:${block.id}:${x}:${z}`, cx + x, cz + z);
  }
}

// ── Entertainment ────────────────────────────────────────────

function addEntertainment(ch: ChunkScenery, block: PublicBlock, cx: number, cz: number, rng: () => number, colliders: Box[]) {
  ch.wheels.push({ x: cx, z: cz - 6 });
  colliders.push({ id: `wheel:${block.id}`, minX: cx - 7, maxX: cx + 7, minZ: cz - 9, maxZ: cz - 3, height: 30 });
  ch.paths.push({ x: cx, y: TOP_Y + 0.03, z: cz + 8, sx: IH * 2, sy: 0.02, sz: 6, color: "#f3d9a6" });
  const colors = ["#ff5a5f", "#ffb400", "#3cb4e5", "#8e5cf7"];
  [-15, -5, 5, 15].forEach((x, i) => {
    const color = colors[i % colors.length];
    ch.boxes.push({ x: cx + x, y: TOP_Y + 1.3, z: cz + 15, sx: 5, sy: 2.6, sz: 4, color: "#fff4df" });
    ch.boxes.push({ x: cx + x, y: TOP_Y + 1.0, z: cz + 13.05, sx: 5, sy: 0.25, sz: 0.2, color });
    ch.cones.push({ x: cx + x, y: TOP_Y + 3.6, z: cz + 15, sx: 3.9, sy: 2, sz: 3.2, ry: Math.PI / 4, color });
    colliders.push({ id: `stall:${block.id}:${i}`, minX: cx + x - 2.5, maxX: cx + x + 2.5, minZ: cz + 13, maxZ: cz + 17, height: 3 });
  });
  for (const [x, z] of [
    [-19, -19],
    [19, -19],
    [-19, 2],
    [19, 2],
  ]) {
    tree(ch, cx + x, cz + z, rng, TOP_Y, 1.1);
    trunkCollider(colliders, `etree:${block.id}:${x}:${z}`, cx + x, cz + z);
  }
}
