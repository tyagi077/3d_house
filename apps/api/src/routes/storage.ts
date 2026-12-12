// Local storage driver endpoints (development). With STORAGE_DRIVER=s3 the
// browser uploads straight to the bucket and these routes are not mounted.

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { env } from "../config/env";
import { localPath, verifyUploadSignature } from "../services/storage/local";
import { HttpError } from "../utils/http";
import { randomToken } from "../utils/crypto";
import type { Bucket } from "../services/storage";

export const storageRouter = Router();

storageRouter.put("/upload", async (req, res) => {
  const q = {
    b: String(req.query.b ?? ""),
    k: String(req.query.k ?? ""),
    ct: String(req.query.ct ?? ""),
    size: Number(req.query.size),
    exp: Number(req.query.exp),
    sig: String(req.query.sig ?? ""),
  };
  if ((q.b !== "private" && q.b !== "public") || !verifyUploadSignature(q)) {
    throw new HttpError(403, "BAD_SIGNATURE", "Upload link is invalid or expired");
  }
  if ((req.get("content-type") ?? "").split(";")[0].trim() !== q.ct) {
    throw new HttpError(400, "CONTENT_TYPE_MISMATCH", "Content-Type does not match the signed upload");
  }
  const declared = Number(req.get("content-length"));
  if (Number.isFinite(declared) && declared > q.size) {
    throw new HttpError(413, "TOO_LARGE", "File is larger than declared");
  }

  const dest = localPath(q.b as Bucket, q.k);
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.${randomToken(6)}.part`;
  let received = 0;

  await new Promise<void>((resolve, reject) => {
    const out = fs.createWriteStream(tmp);
    req.on("data", (chunk: Buffer) => {
      received += chunk.length;
      if (received > q.size) {
        req.unpipe(out);
        out.destroy();
        reject(new HttpError(413, "TOO_LARGE", "File is larger than declared"));
      }
    });
    req.on("error", reject);
    out.on("error", reject);
    out.on("finish", resolve);
    req.pipe(out);
  }).catch(async (e) => {
    await fsp.rm(tmp, { force: true });
    throw e;
  });

  await fsp.rename(tmp, dest);
  res.status(200).json({ ok: true, key: q.k, size: received });
});

// Published models only. The private folder is never served from here.
storageRouter.use(
  "/public",
  express.static(path.join(env.localStorageDir, "public"), {
    fallthrough: false,
    immutable: true,
    maxAge: "365d",
    dotfiles: "deny",
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith(".glb")) res.setHeader("Content-Type", "model/gltf-binary");
      res.setHeader("Access-Control-Allow-Origin", "*");
    },
  }),
);
