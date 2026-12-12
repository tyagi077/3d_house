import type { Readable } from "node:stream";
import type { UploadSlot } from "@dreamer/shared";

/**
 * private: submitted photographs and draft models — never publicly readable.
 * public:  published GLB models only, served through a CDN.
 */
export type Bucket = "private" | "public";

export interface CreateUploadOptions {
  bucket: Bucket;
  key: string;
  contentType: string;
  /** Exact size the client declared; the upload must not exceed it. */
  size: number;
  expiresInSec: number;
}

export type Download =
  | { kind: "redirect"; url: string }
  | { kind: "stream"; stream: Readable; size: number; contentType: string };

export interface StorageDriver {
  readonly name: "local" | "s3";
  createUploadUrl(opts: CreateUploadOptions): Promise<UploadSlot>;
  head(bucket: Bucket, key: string): Promise<{ size: number } | null>;
  /** Read bytes [start, end] inclusive. */
  readRange(bucket: Bucket, key: string, start: number, end: number): Promise<Buffer>;
  readAll(bucket: Bucket, key: string): Promise<Buffer>;
  /** For private objects: a short-lived way for an authorised admin to read the object. */
  download(bucket: Bucket, key: string, contentType: string): Promise<Download>;
  copy(from: { bucket: Bucket; key: string }, to: { bucket: Bucket; key: string }, contentType: string): Promise<void>;
  delete(bucket: Bucket, key: string): Promise<void>;
  /** CDN URL for an object in the public bucket. */
  publicUrl(key: string): string;
}

export const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,250}$/;

export function assertSafeKey(key: string) {
  if (!KEY_RE.test(key) || key.includes("..") || key.includes("//")) {
    throw new Error(`Unsafe storage key: ${key}`);
  }
}
