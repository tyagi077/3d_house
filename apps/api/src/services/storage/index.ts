import { env } from "../../config/env";
import { LocalStorage } from "./local";
import { S3Storage } from "./s3";
import type { StorageDriver } from "./types";

export const storage: StorageDriver = env.STORAGE_DRIVER === "s3" ? new S3Storage() : new LocalStorage();

export * from "./types";

/** Cleanup of objects that are no longer referenced. Failures are logged, not fatal. */
export async function deleteOrWarn(bucket: "public" | "private", key: string, why: string) {
  try {
    await storage.delete(bucket, key);
  } catch (e) {
    console.warn(`[storage] could not delete ${bucket}/${key} (${why}):`, e instanceof Error ? e.message : e);
  }
}
