// Private photo upload handling shared by public submissions and admins.

import { env } from "../config/env";
import { HttpError } from "../utils/http";
import { randomToken } from "../utils/crypto";
import { EXT_FOR_MIME, mimeFromKey, sniffImageType } from "../utils/image";
import { deleteOrWarn, storage } from "./storage";
import type { UploadSlot } from "@dreamer/shared";

export const UPLOAD_TTL_SEC = 20 * 60;

export async function createPhotoSlots(prefix: string, files: { contentType: string; size: number }[]) {
  const slots: UploadSlot[] = [];
  for (const f of files) {
    if (f.size > env.MAX_PHOTO_BYTES) {
      throw new HttpError(413, "FILE_TOO_LARGE", `Each photo must be under ${Math.round(env.MAX_PHOTO_BYTES / 1048576)} MB`);
    }
    if (f.size < 1024) throw new HttpError(400, "FILE_TOO_SMALL", "That photo file looks empty");
    const ext = EXT_FOR_MIME[f.contentType];
    if (!ext) throw new HttpError(415, "UNSUPPORTED_TYPE", "Photos must be JPG, PNG or WebP");
    const key = `${prefix}/${randomToken(12)}.${ext}`;
    slots.push(
      await storage.createUploadUrl({
        bucket: "private",
        key,
        contentType: f.contentType,
        size: f.size,
        expiresInSec: UPLOAD_TTL_SEC,
      }),
    );
  }
  return slots;
}

/** Confirms an uploaded object exists, is within limits and really is an image. */
export async function verifyUploadedPhoto(key: string) {
  const head = await storage.head("private", key);
  if (!head) throw new HttpError(400, "UPLOAD_MISSING", "A photo did not finish uploading. Please try again.");
  if (head.size > env.MAX_PHOTO_BYTES) throw new HttpError(413, "FILE_TOO_LARGE", "Photo too large");
  const declared = mimeFromKey(key);
  const sniffed = sniffImageType(await storage.readRange("private", key, 0, 15));
  if (!sniffed || sniffed !== declared) {
    await deleteOrWarn("private", key, "rejected upload");
    throw new HttpError(415, "NOT_AN_IMAGE", "One of the files is not a valid JPG, PNG or WebP image.");
  }
  return { key, size: head.size, contentType: sniffed };
}
