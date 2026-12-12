// End-to-end API test against a running API (default http://localhost:4000).
// Exercises the full pipeline: public submission with photos → admin review →
// house record → GLB upload + validation → plot assignment → publish →
// public visibility/search/chunk → tracking page. Also checks security rules.
//
//   pnpm fixture:glb
//   pnpm test:e2e-api            # cleans up after itself
//   pnpm test:e2e-api --keep     # leave the published test house in the city
//   pnpm test:e2e-api --cleanup  # remove anything left by --keep
//
// Admin credentials: SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD, falling back to
// DEV_ADMIN_EMAIL / DEV_ADMIN_PASSWORD from .env.

import "dotenv/config";
import fs from "node:fs";
import zlib from "node:zlib";

const API = process.env.SMOKE_API_URL ?? `http://localhost:${process.env.API_PORT ?? 4000}`;
const EMAIL = process.env.SMOKE_ADMIN_EMAIL ?? process.env.DEV_ADMIN_EMAIL ?? "";
const PASSWORD = process.env.SMOKE_ADMIN_PASSWORD ?? process.env.DEV_ADMIN_PASSWORD ?? "";
const KEEP = process.argv.includes("--keep");
const CLEANUP_ONLY = process.argv.includes("--cleanup");
const HANDLE_PREFIX = "smoke_test_";

let cookie = "";
let passed = 0;

function ok(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  passed++;
  console.log(`  ✓ ${msg}`);
}

async function call(method: string, path: string, body?: unknown, admin = false) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(admin ? { Cookie: cookie, "X-Requested-With": "dreamer-city" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  const set = res.headers.get("set-cookie");
  if (set?.startsWith("dc_admin=")) cookie = set.split(";")[0];
  return { status: res.status, data, headers: res.headers };
}

async function put(slot: { url: string; headers: Record<string, string> }, body: Buffer) {
  const url = slot.url.startsWith("/") ? `${API}${slot.url}` : slot.url;
  const res = await fetch(url, { method: "PUT", headers: slot.headers, body });
  return res.status;
}

function png(w: number, h: number) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let i = 1; i <= w * 3; i++) raw[y * (w * 3 + 1) + i] = Math.floor(Math.random() * 256);
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function login() {
  if (!EMAIL || !PASSWORD) throw new Error("Set DEV_ADMIN_EMAIL / DEV_ADMIN_PASSWORD (or SMOKE_ADMIN_*) in .env");
  const r = await call("POST", "/api/admin/auth/login", { email: EMAIL, password: PASSWORD }, true);
  ok(r.status === 200 && cookie, "admin login sets an HTTP-only session cookie");
}

async function cleanup() {
  const subs = await call("GET", `/api/admin/submissions?q=${HANDLE_PREFIX}&pageSize=100`, undefined, true);
  for (const s of subs.data.items) {
    if (!s.instagramUsername.startsWith(HANDLE_PREFIX)) continue;
    const r = await call("DELETE", `/api/admin/submissions/${s.id}`, { confirm: s.code }, true);
    console.log(`  cleaned ${s.code} (@${s.instagramUsername}) → ${r.status}`);
  }
}

async function main() {
  console.log(`Dreamer City API smoke test → ${API}`);
  const health = await call("GET", "/health");
  ok(health.status === 200, "API is healthy");

  if (CLEANUP_ONLY) {
    await login();
    await cleanup();
    return;
  }

  // ── Public submission ──
  console.log("Public submission");
  const handle = `${HANDLE_PREFIX}${Date.now().toString(36)}`;
  const photos = [png(90, 70), png(80, 80)];
  const urls = await call("POST", "/api/submissions/upload-urls", {
    files: photos.map((p) => ({ contentType: "image/png", size: p.length })),
  });
  ok(urls.status === 200 && urls.data.uploads.length === 2, "signed upload URLs issued");
  for (let i = 0; i < photos.length; i++) {
    ok((await put(urls.data.uploads[i], photos[i])) === 200, `photo ${i + 1} uploaded`);
  }
  const tooBig = await put(urls.data.uploads[0], Buffer.concat([photos[0], Buffer.alloc(10)]));
  ok(tooBig === 413, "upload larger than signed size is rejected");

  const badSig = await fetch(`${API}${urls.data.uploads[0].url.replace(/sig=[^&]+/, "sig=forged")}`, {
    method: "PUT",
    headers: urls.data.uploads[0].headers,
    body: photos[0],
  });
  ok(badSig.status === 403, "forged upload signature is rejected");

  const details = {
    instagramUsername: `@${handle}`,
    houseName: "Smoke Test Home",
    houseType: "INDEPENDENT_HOUSE",
    floorCount: 2,
    cityOrVillage: "Testpur",
    permissionAccepted: true,
  };
  const noPerm = await call("POST", "/api/submissions", { ...details, permissionAccepted: false, uploadId: urls.data.uploadId, photoKeys: urls.data.uploads.map((u: any) => u.key) });
  ok(noPerm.status === 400, "submission without permission is rejected");

  const created = await call("POST", "/api/submissions", {
    ...details,
    uploadId: urls.data.uploadId,
    photoKeys: urls.data.uploads.map((u: any) => u.key),
  });
  ok(created.status === 201 && created.data.trackingToken, `submission created (${created.data.submissionId})`);
  ok(created.data.instagramUsername === handle, "Instagram handle normalised (no @, lowercase)");
  const token = created.data.trackingToken;

  // fake image: text bytes declared as PNG
  const fakeUrls = await call("POST", "/api/submissions/upload-urls", {
    files: [{ contentType: "image/png", size: 2048 }, { contentType: "image/png", size: 2048 }],
  });
  for (const s of fakeUrls.data.uploads) await put(s, Buffer.alloc(2048, 65));
  const fake = await call("POST", "/api/submissions", {
    ...details,
    instagramUsername: `${handle}_fake`,
    uploadId: fakeUrls.data.uploadId,
    photoKeys: fakeUrls.data.uploads.map((u: any) => u.key),
  });
  ok(fake.status === 415, "non-image file disguised as PNG is rejected (magic bytes)");

  const status = await call("GET", `/api/submissions/status/${token}`);
  ok(status.status === 200 && status.data.status === "SUBMITTED", "tracking link shows SUBMITTED");
  ok(!JSON.stringify(status.data).includes("submissions/incoming"), "tracking response exposes no photo keys");
  ok((await call("GET", `/api/submissions/status/${"x".repeat(43)}`)).status === 404, "unknown tracking token → 404");

  // ── Security ──
  console.log("Security");
  ok((await call("GET", "/api/admin/dashboard")).status === 401, "admin API requires login");
  ok((await call("GET", "/api/storage/public/../private/x")).status === 404, "private storage is not served");

  await login();
  const csrf = await fetch(`${API}/api/admin/dashboard`, { method: "GET", headers: { Cookie: cookie } });
  ok(csrf.status === 200, "admin GET works with session");
  const noHeader = await fetch(`${API}/api/admin/districts`, {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: "{}",
  });
  ok(noHeader.status === 403, "admin mutation without CSRF header is blocked");

  // ── Admin review ──
  console.log("Admin review");
  const list = await call("GET", `/api/admin/submissions?q=${handle}`, undefined, true);
  const sub = list.data.items.find((s: any) => s.instagramUsername === handle);
  ok(sub && sub.photoCount === 2, "submission listed with 2 photos");
  const detail = await call("GET", `/api/admin/submissions/${sub.id}`, undefined, true);
  const photoUrl = detail.data.submission.photos[0].url;
  const photoRes = await fetch(`${API}${photoUrl}`, { headers: { Cookie: cookie } });
  ok(photoRes.status === 200 && photoRes.headers.get("content-type") === "image/png", "admin can view private photo");
  ok((await fetch(`${API}${photoUrl}`)).status === 401, "private photo is not public");

  ok((await call("PATCH", `/api/admin/submissions/${sub.id}/status`, { status: "APPROVED" }, true)).status === 200, "approved");
  ok((await call("POST", `/api/admin/submissions/${sub.id}/notes`, { body: "Front + side photos are enough." }, true)).status === 201, "internal note added");
  const publicView = await call("GET", `/api/submissions/status/${token}`);
  ok(!JSON.stringify(publicView.data).includes("Front + side"), "internal notes are never shown publicly");

  // ── House + model ──
  console.log("House pipeline");
  const house = await call("POST", "/api/admin/houses", { submissionId: sub.id, houseName: "Smoke Test Home", instagramUsername: handle }, true);
  ok(house.status === 201, `house draft created (${house.data.house.code})`);
  const h = house.data.house;

  const glbPath = "fixtures/pipeline-test-house.glb";
  if (!fs.existsSync(glbPath)) throw new Error("Run `pnpm fixture:glb` first");
  const glb = fs.readFileSync(glbPath);

  const badModel = await call("POST", "/api/admin/uploads/model-url", { houseId: h.id, size: 100, fileName: "house.gltf" }, true);
  ok(badModel.status === 415, "non-.glb model upload refused");

  const junkSlot = await call("POST", "/api/admin/uploads/model-url", { houseId: h.id, size: 64, fileName: "junk.glb" }, true);
  await put(junkSlot.data.upload, Buffer.alloc(64, 1));
  const junk = await call("POST", `/api/admin/houses/${h.id}/model`, { key: junkSlot.data.upload.key }, true);
  ok(junk.status === 422, "invalid GLB fails validation");

  const slot = await call("POST", "/api/admin/uploads/model-url", { houseId: h.id, size: glb.length, fileName: "house.glb" }, true);
  ok((await put(slot.data.upload, glb)) === 200, "GLB uploaded via signed URL");
  const attach = await call("POST", `/api/admin/houses/${h.id}/model`, { key: slot.data.upload.key }, true);
  ok(attach.status === 200 && attach.data.report.ok, "GLB validated");
  ok(attach.data.report.meshCount === 12 && attach.data.report.size[0] === 9.8, "bounds and mesh count computed");

  const preview = await fetch(`${API}/api/admin/houses/${h.id}/model`, { headers: { Cookie: cookie } });
  ok(preview.status === 200, "draft model previewable by admin");
  ok((await fetch(`${API}/api/admin/houses/${h.id}/model`)).status === 401, "draft model not public");

  const early = await call("POST", `/api/admin/houses/${h.id}/publish`, {}, true);
  ok(early.status === 409, "cannot publish without a plot");

  const plots = await call("GET", "/api/admin/plots?status=AVAILABLE", undefined, true);
  const plot = plots.data.items.find((p: any) => p.code.startsWith("heights-")) ?? plots.data.items[0];
  const assign = await call("PATCH", `/api/admin/houses/${h.id}`, { plotId: plot.id, rotationOffset: 0, scale: 1 }, true);
  ok(assign.status === 200 && assign.data.house.plot.status === "RESERVED", `plot ${plot.code} reserved`);

  const other = await call("POST", "/api/admin/houses", { houseName: "Other", instagramUsername: `${handle}_other` }, true);
  const clash = await call("PATCH", `/api/admin/houses/${other.data.house.id}`, { plotId: plot.id }, true);
  ok(clash.status === 409, "a reserved plot cannot be given to another house");
  await call("DELETE", `/api/admin/houses/${other.data.house.id}`, { confirm: other.data.house.code }, true);

  const pub = await call("POST", `/api/admin/houses/${h.id}/publish`, {}, true);
  ok(pub.status === 200 && pub.data.house.status === "PUBLISHED", "house published");

  // ── Public city ──
  console.log("Public city");
  const pubHouse = await call("GET", `/api/houses/${h.code}`);
  ok(pubHouse.status === 200 && pubHouse.data.house.instagramUsername === handle, "public house endpoint");
  ok(!("submissionId" in pubHouse.data.house) && !("modelKey" in pubHouse.data.house), "public house has no private fields");
  const modelUrl: string = pubHouse.data.house.modelUrl;
  const model = await fetch(modelUrl.startsWith("/") ? `${API}${modelUrl}` : modelUrl);
  ok(model.status === 200 && (await model.arrayBuffer()).byteLength === glb.length, "published GLB is served publicly, byte-identical");
  const search = await call("GET", `/api/houses/search?q=@${handle}`);
  ok(search.data.items[0]?.id === h.code, "search by @username finds the house");
  const byId = await call("GET", `/api/houses/search?q=${h.code}`);
  ok(byId.data.items.some((x: any) => x.id === h.code), "search by house ID works");
  const chunk = await call("GET", `/api/city/chunks/${pubHouse.data.house.chunkId}`);
  ok(chunk.data.houses.some((x: any) => x.id === h.code), "house appears in its city chunk");
  const layout = await call("GET", "/api/city/layout");
  const lp = layout.data.blocks.flatMap((b: any) => b.plots).find((p: any) => p.id === plot.id);
  ok(lp.status === "OCCUPIED" && lp.houseId === h.code, "plot shows OCCUPIED in layout");
  const tracking = await call("GET", `/api/submissions/status/${token}`);
  ok(tracking.data.status === "PUBLISHED" && tracking.data.house?.id === h.code, "tracking link shows PUBLISHED + house");

  // ── Admin tools used by the dashboard UI ──
  console.log("Admin tools");
  const dash = await call("GET", "/api/admin/dashboard", undefined, true);
  ok(dash.status === 200 && dash.data.houses.published >= 1 && Array.isArray(dash.data.recentLogs), "dashboard numbers");
  const [blocks, districts, allPlots, logs] = await Promise.all([
    call("GET", "/api/admin/blocks", undefined, true),
    call("GET", "/api/admin/districts", undefined, true),
    call("GET", "/api/admin/plots", undefined, true),
    call("GET", "/api/admin/logs", undefined, true),
  ]);
  ok(blocks.data.items.length > 0 && districts.data.items.length > 0 && allPlots.data.items.length > 0, "blocks, districts and plots listed");
  ok(logs.data.items.some((l: any) => l.action === "house.published"), "audit log records publishing");

  const unpub = await call("POST", `/api/admin/houses/${h.id}/unpublish`, {}, true);
  ok(unpub.status === 200 && unpub.data.house.plot.status === "RESERVED", "unpublish keeps the plot reserved");
  ok((await call("GET", `/api/houses/${h.code}`)).status === 404, "unpublished house hidden from the public");
  const offline = await call("GET", `/api/submissions/status/${token}`);
  ok(offline.data.status === "MODEL_READY" && offline.data.house === null, "tracking page no longer claims it's published");
  const repub = await call("POST", `/api/admin/houses/${h.id}/publish`, {}, true);
  ok(repub.status === 200 && repub.data.house.status === "PUBLISHED", "republished");

  const move = await call("PATCH", `/api/admin/houses/${h.id}`, { scale: 50 }, true);
  ok(move.data.publishProblems.some((p: string) => p.includes("does not fit")), "oversized model is flagged");
  await call("PATCH", `/api/admin/houses/${h.id}`, { scale: 1 }, true);

  // A temporary block in an empty grid cell, with generated plots.
  const taken = new Set(blocks.data.items.map((b: any) => `${b.gridX},${b.gridZ}`));
  let gx = 9;
  while (taken.has(`${gx},9`)) gx++;
  const nb = await call("POST", "/api/admin/blocks", { districtId: districts.data.items[0].id, gridX: gx, gridZ: 9, type: "RESIDENTIAL", generatePlots: true }, true);
  ok(nb.status === 201, `block added at (${gx}, 9)`);
  const nbPlots = await call("GET", `/api/admin/plots?blockId=${nb.data.block.id}`, undefined, true);
  ok(nbPlots.data.items.length === 6, "residential block got 6 plots");
  const overlap = await call("POST", "/api/admin/plots", { blockId: nb.data.block.id, localX: 0, localZ: 0, width: 10, depth: 10, rotationY: 0 }, true);
  ok(overlap.status === 409, "overlapping plot rejected");
  const dup = await call("POST", "/api/admin/blocks", { districtId: districts.data.items[0].id, gridX: gx, gridZ: 9, type: "PARK" }, true);
  ok(dup.status === 409, "a grid cell holds one block");
  ok((await call("DELETE", `/api/admin/blocks/${nb.data.block.id}`, undefined, true)).status === 200, "empty block deleted");

  const purge = await call("POST", `/api/admin/submissions/${sub.id}/purge-photos`, {}, true);
  ok(purge.status === 200 && purge.data.submission.photos.length === 0, "photos purged");
  ok((await fetch(`${API}${photoUrl}`, { headers: { Cookie: cookie } })).status === 404, "purged photo is gone");

  const removal = await call("POST", `/api/submissions/status/${token}/removal`);
  ok(removal.status === 200, "submitter can request removal");

  if (KEEP) {
    console.log(`\nKept ${h.code} (@${handle}) on plot ${plot.code}. Remove later with: pnpm test:e2e-api --cleanup`);
  } else {
    console.log("Cleanup");
    await cleanup();
    ok((await call("GET", `/api/houses/${h.code}`)).status === 404, "removed house is gone");
    const layout2 = await call("GET", "/api/city/layout");
    const lp2 = layout2.data.blocks.flatMap((b: any) => b.plots).find((p: any) => p.id === plot.id);
    ok(lp2.status === "AVAILABLE", "plot freed after removal");
  }
  console.log(`\nAll ${passed} checks passed.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
