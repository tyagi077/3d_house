// Copies the Draco and Basis (KTX2) decoders from the installed three.js into
// public/decoders so compressed GLB models load without a third-party CDN.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
// three's "exports" hides package.json, so walk up from the main entry.
let threeRoot = path.dirname(require.resolve("three"));
while (!fs.existsSync(path.join(threeRoot, "package.json"))) threeRoot = path.dirname(threeRoot);
const out = path.join(here, "..", "public", "decoders");

const sets = [
  ["examples/jsm/libs/draco/gltf", "draco"],
  ["examples/jsm/libs/basis", "basis"],
];

for (const [from, to] of sets) {
  const src = path.join(threeRoot, from);
  const dest = path.join(out, to);
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    if (!/\.(js|wasm)$/.test(f)) continue;
    fs.copyFileSync(path.join(src, f), path.join(dest, f));
  }
}
console.log("[decoders] draco + basis copied to public/decoders");
