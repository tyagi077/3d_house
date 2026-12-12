// Server-side GLB (binary glTF 2.0) validation. Authoritative check before a
// model can be published. Parses the container and JSON chunk directly — no
// rendering — and computes the scene bounding box from accessor min/max.

import type { ModelBounds, ModelValidationReport } from "@dreamer/shared";

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

const SUPPORTED_EXTENSIONS = new Set([
  "KHR_draco_mesh_compression",
  "KHR_texture_basisu",
  "EXT_meshopt_compression",
  "KHR_mesh_quantization",
  "KHR_texture_transform",
  "KHR_materials_unlit",
  "KHR_materials_emissive_strength",
  "KHR_materials_transmission",
  "KHR_materials_ior",
  "KHR_materials_specular",
  "KHR_materials_clearcoat",
  "KHR_materials_sheen",
  "KHR_materials_volume",
  "KHR_materials_variants",
  "KHR_lights_punctual",
  "EXT_texture_webp",
]);

type Mat4 = number[]; // column-major, length 16

const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  return out;
}

function compose(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]): Mat4 {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

function transformPoint(m: Mat4, p: number[]) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

// Minimal glTF JSON typing for the fields we read.
interface GltfJson {
  asset?: { version?: string; generator?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: {
    mesh?: number;
    children?: number[];
    matrix?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
  }[];
  meshes?: { primitives?: { attributes?: Record<string, number>; indices?: number; mode?: number; material?: number }[] }[];
  accessors?: { count?: number; min?: number[]; max?: number[] }[];
  buffers?: { uri?: string; byteLength?: number }[];
  images?: { uri?: string; bufferView?: number; mimeType?: string }[];
  textures?: { source?: number; extensions?: Record<string, { source?: number }> }[];
  materials?: unknown[];
  extensionsUsed?: string[];
  extensionsRequired?: string[];
}

export function validateGlb(buf: Buffer, maxBytes: number): ModelValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const report: ModelValidationReport = {
    ok: false,
    errors,
    warnings,
    fileSize: buf.length,
    meshCount: 0,
    primitiveCount: 0,
    triangleCount: 0,
    materialCount: 0,
    textureCount: 0,
    imageCount: 0,
    extensionsUsed: [],
    bounds: null,
    size: null,
    checkedAt: new Date().toISOString(),
  };

  if (buf.length > maxBytes) {
    errors.push(`File is ${(buf.length / 1048576).toFixed(1)} MB; the limit is ${(maxBytes / 1048576).toFixed(0)} MB. Compress with Draco/meshopt and resize textures.`);
  } else if (buf.length > 15 * 1048576) {
    warnings.push("Model is larger than 15 MB — it will load slowly on phones. Consider Draco compression and 1K/2K textures.");
  }

  if (buf.length < 20 || buf.readUInt32LE(0) !== GLB_MAGIC) {
    errors.push("Not a GLB file (missing glTF header). Export from Blender as glTF Binary (.glb).");
    return report;
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    errors.push(`Unsupported glTF container version ${version}; expected 2.`);
    return report;
  }
  const declaredLength = buf.readUInt32LE(8);
  if (declaredLength > buf.length) {
    errors.push("File is truncated (declared length is larger than the file). Re-upload.");
    return report;
  }

  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== CHUNK_JSON || 20 + jsonLen > buf.length) {
    errors.push("First GLB chunk is not valid JSON.");
    return report;
  }
  let json: GltfJson;
  try {
    json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen)) as GltfJson;
  } catch {
    errors.push("glTF JSON chunk could not be parsed.");
    return report;
  }

  let binLength = 0;
  const binOffset = 20 + jsonLen;
  if (binOffset + 8 <= buf.length) {
    const len = buf.readUInt32LE(binOffset);
    const type = buf.readUInt32LE(binOffset + 4);
    if (type === CHUNK_BIN) binLength = len;
  }

  if (!json.asset?.version?.startsWith("2.")) errors.push("asset.version must be 2.x");

  report.extensionsUsed = json.extensionsUsed ?? [];
  for (const ext of json.extensionsRequired ?? []) {
    if (!SUPPORTED_EXTENSIONS.has(ext)) errors.push(`Required extension "${ext}" is not supported by the city renderer.`);
  }

  // Self-contained check
  (json.buffers ?? []).forEach((b, i) => {
    if (b.uri && !b.uri.startsWith("data:")) {
      errors.push(`Buffer ${i} references an external file (${b.uri}). Export as a single self-contained .glb.`);
    } else if (!b.uri && i === 0 && (b.byteLength ?? 0) > binLength) {
      errors.push("Binary chunk is smaller than the declared buffer — the file is corrupted.");
    }
  });

  const images = json.images ?? [];
  report.imageCount = images.length;
  images.forEach((img, i) => {
    if (img.uri && !img.uri.startsWith("data:")) {
      errors.push(`Texture image ${i} references an external file (${img.uri}). Pack textures into the .glb.`);
    } else if (!img.uri && img.bufferView === undefined) {
      errors.push(`Texture image ${i} has no data.`);
    }
  });

  const textures = json.textures ?? [];
  report.textureCount = textures.length;
  textures.forEach((t, i) => {
    const src = t.source ?? Object.values(t.extensions ?? {}).find((e) => e?.source !== undefined)?.source;
    if (src === undefined || !images[src]) errors.push(`Texture ${i} points to a missing image.`);
  });

  report.materialCount = (json.materials ?? []).length;
  if (report.materialCount === 0) warnings.push("No materials — the house will render plain grey.");

  const meshes = json.meshes ?? [];
  const accessors = json.accessors ?? [];
  report.meshCount = meshes.length;
  for (const m of meshes) {
    for (const p of m.primitives ?? []) {
      report.primitiveCount++;
      const mode = p.mode ?? 4;
      if (mode !== 4) continue;
      const count =
        p.indices !== undefined ? accessors[p.indices]?.count : accessors[p.attributes?.POSITION ?? -1]?.count;
      report.triangleCount += Math.floor((count ?? 0) / 3);
    }
  }
  if (report.meshCount === 0) errors.push("The model contains no meshes.");
  if (report.triangleCount > 400_000) {
    warnings.push(`${report.triangleCount.toLocaleString()} triangles is heavy for a single house; consider Decimate on hidden/interior parts.`);
  }

  // Bounds: walk the default scene graph.
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let missingMinMax = false;
  const nodes = json.nodes ?? [];
  const sceneIdx = json.scene ?? 0;
  const roots = json.scenes?.[sceneIdx]?.nodes ?? nodes.map((_, i) => i);
  const visited = new Set<number>();

  const visit = (idx: number, parent: Mat4) => {
    if (visited.has(idx) || !nodes[idx]) return;
    visited.add(idx);
    const n = nodes[idx];
    const local = n.matrix?.length === 16 ? n.matrix : compose(n.translation, n.rotation, n.scale);
    const world = multiply(parent, local);
    if (n.mesh !== undefined && meshes[n.mesh]) {
      for (const p of meshes[n.mesh].primitives ?? []) {
        const acc = accessors[p.attributes?.POSITION ?? -1];
        if (!acc?.min || !acc?.max) {
          missingMinMax = true;
          continue;
        }
        for (let c = 0; c < 8; c++) {
          const corner = [c & 1 ? acc.max[0] : acc.min[0], c & 2 ? acc.max[1] : acc.min[1], c & 4 ? acc.max[2] : acc.min[2]];
          const w = transformPoint(world, corner);
          for (let k = 0; k < 3; k++) {
            if (w[k] < min[k]) min[k] = w[k];
            if (w[k] > max[k]) max[k] = w[k];
          }
        }
      }
    }
    for (const c of n.children ?? []) visit(c, world);
  };
  for (const r of roots) visit(r, IDENTITY);

  if (missingMinMax) warnings.push("Some meshes have no POSITION min/max; bounds may be incomplete.");

  if (Number.isFinite(min[0]) && Number.isFinite(max[0])) {
    const bounds: ModelBounds = {
      min: min.map((v) => round(v)) as [number, number, number],
      max: max.map((v) => round(v)) as [number, number, number],
    };
    const size: [number, number, number] = [round(max[0] - min[0]), round(max[1] - min[1]), round(max[2] - min[2])];
    report.bounds = bounds;
    report.size = size;
    const largest = Math.max(...size);
    if (largest < 0.5) warnings.push(`Model is tiny (${largest} m across). Check Blender unit scale — the city uses 1 unit = 1 metre.`);
    if (largest > 120) warnings.push(`Model is ${largest} m across. Check Blender unit scale — the city uses 1 unit = 1 metre.`);
    if (Math.abs(bounds.min[1]) > 0.5) {
      warnings.push(`Model bottom is at y=${bounds.min[1]} m. Put the ground floor at Blender Z=0 so it sits on the plot (or adjust ground height).`);
    }
    const cx = (bounds.min[0] + bounds.max[0]) / 2;
    const cz = (bounds.min[2] + bounds.max[2]) / 2;
    if (Math.hypot(cx, cz) > Math.max(size[0], size[2])) {
      warnings.push("The model origin is far from its footprint centre. Set origin to the footprint centre in Blender.");
    }
  } else if (report.meshCount > 0) {
    errors.push("Could not compute a bounding box (no loadable geometry in the default scene).");
  }

  report.ok = errors.length === 0;
  return report;
}

function round(v: number) {
  return Math.round(v * 1000) / 1000;
}
