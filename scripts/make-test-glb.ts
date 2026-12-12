// Generates fixtures/pipeline-test-house.glb — a small multi-material GLB used
// ONLY to test the upload → validate → publish pipeline in development.
// It is not a house design and is never used in place of a submitted house.
//
//   pnpm fixture:glb

import fs from "node:fs";
import path from "node:path";

interface BoxPart {
  name: string;
  size: [number, number, number];
  pos: [number, number, number];
  material: number;
}

const materials = [
  { name: "Walls", color: [0.95, 0.92, 0.85, 1] },
  { name: "Roof", color: [0.16, 0.45, 0.85, 1] },
  { name: "Door", color: [0.55, 0.33, 0.18, 1] },
  { name: "Glass", color: [0.18, 0.28, 0.45, 1] },
  { name: "Trim", color: [1, 1, 1, 1] },
];

// 9 m wide, 8 m deep, two floors, origin at footprint centre, front facing +Z.
const parts: BoxPart[] = [
  { name: "GroundFloor", size: [9, 3.2, 8], pos: [0, 1.6, 0], material: 0 },
  { name: "FirstFloor", size: [9, 3, 8], pos: [0, 4.7, 0], material: 0 },
  { name: "FloorBand", size: [9.3, 0.25, 8.3], pos: [0, 3.25, 0], material: 4 },
  { name: "Roof", size: [9.8, 0.5, 8.8], pos: [0, 6.45, 0], material: 1 },
  { name: "RoofTop", size: [6, 0.9, 5], pos: [0, 7.1, 0], material: 1 },
  { name: "Door", size: [1.2, 2.2, 0.1], pos: [0, 1.1, 4.02], material: 2 },
  { name: "WindowL", size: [1.6, 1.2, 0.1], pos: [-2.8, 1.8, 4.02], material: 3 },
  { name: "WindowR", size: [1.6, 1.2, 0.1], pos: [2.8, 1.8, 4.02], material: 3 },
  { name: "Window1L", size: [1.6, 1.2, 0.1], pos: [-2.8, 4.8, 4.02], material: 3 },
  { name: "Window1R", size: [1.6, 1.2, 0.1], pos: [2.8, 4.8, 4.02], material: 3 },
  { name: "Balcony", size: [3.4, 0.2, 1.4], pos: [0, 3.5, 4.7], material: 4 },
  { name: "BalconyRail", size: [3.4, 0.9, 0.08], pos: [0, 4.0, 5.36], material: 4 },
];

function boxGeometry(sx: number, sy: number, sz: number) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const faces: { n: [number, number, number]; v: [number, number, number][] }[] = [
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
  ];
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  faces.forEach((f, i) => {
    for (const v of f.v) { pos.push(...v); nor.push(...f.n); }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return { pos, nor, idx, min: [-hx, -hy, -hz], max: [hx, hy, hz] };
}

const bin: Buffer[] = [];
let offset = 0;
const bufferViews: object[] = [];
const accessors: object[] = [];
const meshes: object[] = [];
const nodes: object[] = [];

function push(data: Buffer, target: number) {
  const pad = (4 - (data.length % 4)) % 4;
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target });
  bin.push(data, Buffer.alloc(pad));
  offset += data.length + pad;
  return bufferViews.length - 1;
}

for (const p of parts) {
  const g = boxGeometry(...p.size);
  const posView = push(Buffer.from(new Float32Array(g.pos).buffer), 34962);
  accessors.push({ bufferView: posView, componentType: 5126, count: g.pos.length / 3, type: "VEC3", min: g.min, max: g.max });
  const posAcc = accessors.length - 1;
  const norView = push(Buffer.from(new Float32Array(g.nor).buffer), 34962);
  accessors.push({ bufferView: norView, componentType: 5126, count: g.nor.length / 3, type: "VEC3" });
  const norAcc = accessors.length - 1;
  const idxView = push(Buffer.from(new Uint16Array(g.idx).buffer), 34963);
  accessors.push({ bufferView: idxView, componentType: 5123, count: g.idx.length, type: "SCALAR" });
  const idxAcc = accessors.length - 1;
  meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc }, indices: idxAcc, material: p.material }] });
  nodes.push({ name: p.name, mesh: meshes.length - 1, translation: p.pos });
}

const binBuf = Buffer.concat(bin);
const json = {
  asset: { version: "2.0", generator: "dreamer-city pipeline fixture" },
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes,
  meshes,
  materials: materials.map((m) => ({ name: m.name, pbrMetallicRoughness: { baseColorFactor: m.color, metallicFactor: 0, roughnessFactor: 0.85 } })),
  accessors,
  bufferViews,
  buffers: [{ byteLength: binBuf.length }],
};

let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(total, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(jsonBuf.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(binBuf.length, 0);
bh.writeUInt32LE(0x004e4942, 4);

const out = path.resolve("fixtures/pipeline-test-house.glb");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, jh, jsonBuf, bh, binBuf]));
console.log(`Wrote ${out} (${total} bytes)`);
