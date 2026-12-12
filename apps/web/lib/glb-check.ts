// Fast in-browser sanity check of a .glb before uploading it.
// The server runs the full validation (bounds, triangles, extensions) afterwards.

export interface GlbQuickCheck {
  ok: boolean;
  errors: string[];
  warnings: string[];
  meshes: number;
  materials: number;
  images: number;
  extensions: string[];
}

export async function quickCheckGlb(file: File, maxBytes: number): Promise<GlbQuickCheck> {
  const r: GlbQuickCheck = { ok: false, errors: [], warnings: [], meshes: 0, materials: 0, images: 0, extensions: [] };
  if (!/\.glb$/i.test(file.name)) r.errors.push("The file must be a .glb (glTF Binary). In Blender: File → Export → glTF 2.0 → Format: glTF Binary.");
  if (file.size > maxBytes) r.errors.push(`The file is ${(file.size / 1048576).toFixed(1)} MB; the limit is ${(maxBytes / 1048576).toFixed(0)} MB. Try Draco compression or smaller textures.`);
  if (file.size < 20) r.errors.push("The file is empty or truncated.");
  if (r.errors.length) return r;

  const head = new DataView(await file.slice(0, 20).arrayBuffer());
  if (head.getUint32(0, true) !== 0x46546c67) {
    r.errors.push("This is not a binary glTF file (missing the 'glTF' header). A .gltf with separate files won't work — export as glTF Binary.");
    return r;
  }
  if (head.getUint32(4, true) !== 2) r.errors.push("Only glTF 2.0 is supported.");
  const jsonLength = head.getUint32(12, true);
  if (head.getUint32(16, true) !== 0x4e4f534a || jsonLength > file.size) {
    r.errors.push("The JSON chunk is missing or damaged.");
    return r;
  }
  let json: {
    meshes?: unknown[];
    materials?: unknown[];
    images?: { uri?: string }[];
    buffers?: { uri?: string }[];
    extensionsUsed?: string[];
  };
  try {
    json = JSON.parse(new TextDecoder().decode(await file.slice(20, 20 + jsonLength).arrayBuffer()));
  } catch {
    r.errors.push("The JSON chunk could not be read.");
    return r;
  }
  r.meshes = json.meshes?.length ?? 0;
  r.materials = json.materials?.length ?? 0;
  r.images = json.images?.length ?? 0;
  r.extensions = json.extensionsUsed ?? [];
  if (r.meshes === 0) r.errors.push("The file contains no meshes.");
  const external = [...(json.images ?? []), ...(json.buffers ?? [])].some((x) => x.uri && !x.uri.startsWith("data:"));
  if (external) r.errors.push("The model references external files. Export as a single self-contained .glb.");
  if (r.materials === 0) r.warnings.push("No materials — the house will render plain grey.");
  r.ok = r.errors.length === 0;
  return r;
}
