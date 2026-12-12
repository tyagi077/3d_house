// Development storage driver: files on local disk, uploads through HMAC-signed
// URLs handled by routes/storage.ts. Mirrors the S3 driver's behaviour so the
// rest of the app does not care which one is active. Not for production.

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env";
import { hmac, safeEqual } from "../../utils/crypto";
import { assertSafeKey, type Bucket, type CreateUploadOptions, type StorageDriver } from "./types";

export function localPath(bucket: Bucket, key: string) {
  assertSafeKey(key);
  const root = path.join(env.localStorageDir, bucket);
  const full = path.resolve(root, key);
  if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error("Path escapes storage root");
  return full;
}

export function signUpload(b: string, k: string, ct: string, size: number, exp: number) {
  return hmac(env.STORAGE_SIGNING_SECRET, `upload\n${b}\n${k}\n${ct}\n${size}\n${exp}`);
}

export function verifyUploadSignature(q: {
  b: string;
  k: string;
  ct: string;
  size: number;
  exp: number;
  sig: string;
}) {
  if (!Number.isFinite(q.exp) || q.exp * 1000 < Date.now()) return false;
  return safeEqual(signUpload(q.b, q.k, q.ct, q.size, q.exp), q.sig);
}

export class LocalStorage implements StorageDriver {
  readonly name = "local" as const;

  async createUploadUrl(o: CreateUploadOptions) {
    assertSafeKey(o.key);
    const exp = Math.floor(Date.now() / 1000) + o.expiresInSec;
    const sig = signUpload(o.bucket, o.key, o.contentType, o.size, exp);
    const qs = new URLSearchParams({
      b: o.bucket,
      k: o.key,
      ct: o.contentType,
      size: String(o.size),
      exp: String(exp),
      sig,
    });
    return {
      key: o.key,
      // Relative URL: the web app proxies /api to this server, so uploads stay same-origin.
      url: `/api/storage/upload?${qs.toString()}`,
      method: "PUT" as const,
      headers: { "Content-Type": o.contentType },
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async head(bucket: Bucket, key: string) {
    try {
      const st = await fsp.stat(localPath(bucket, key));
      return st.isFile() ? { size: st.size } : null;
    } catch {
      return null;
    }
  }

  async readRange(bucket: Bucket, key: string, start: number, end: number) {
    const fh = await fsp.open(localPath(bucket, key), "r");
    try {
      const len = end - start + 1;
      const buf = Buffer.alloc(len);
      const { bytesRead } = await fh.read(buf, 0, len, start);
      return buf.subarray(0, bytesRead);
    } finally {
      await fh.close();
    }
  }

  async readAll(bucket: Bucket, key: string) {
    return fsp.readFile(localPath(bucket, key));
  }

  async download(bucket: Bucket, key: string, contentType: string) {
    const p = localPath(bucket, key);
    const st = await fsp.stat(p);
    return { kind: "stream" as const, stream: fs.createReadStream(p), size: st.size, contentType };
  }

  async copy(from: { bucket: Bucket; key: string }, to: { bucket: Bucket; key: string }) {
    const dest = localPath(to.bucket, to.key);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.copyFile(localPath(from.bucket, from.key), dest);
  }

  async delete(bucket: Bucket, key: string) {
    await fsp.rm(localPath(bucket, key), { force: true });
  }

  publicUrl(key: string) {
    assertSafeKey(key);
    return `/api/storage/public/${key}`;
  }
}
