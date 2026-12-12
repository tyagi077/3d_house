import { Router, type Response } from "express";
import { prisma } from "@dreamer/database";
import { adminPhotoUploadRequestSchema, modelUploadRequestSchema } from "@dreamer/shared";
import { env } from "../../config/env";
import { HttpError, param, parse } from "../../utils/http";
import { randomToken } from "../../utils/crypto";
import { storage, type Download } from "../../services/storage";
import { createPhotoSlots, UPLOAD_TTL_SEC } from "../../services/photos";

export const adminUploadsRouter = Router();

adminUploadsRouter.post("/photo-url", async (req, res) => {
  const input = parse(adminPhotoUploadRequestSchema, req.body);
  const exists = await prisma.submission.findUnique({ where: { id: input.submissionId }, select: { id: true } });
  if (!exists) throw new HttpError(404, "NOT_FOUND", "Submission not found");
  const [upload] = await createPhotoSlots(`submissions/admin/${input.submissionId}`, [input]);
  res.json({ upload });
});

adminUploadsRouter.post("/model-url", async (req, res) => {
  const input = parse(modelUploadRequestSchema, req.body);
  if (input.size > env.MAX_MODEL_BYTES) {
    throw new HttpError(413, "FILE_TOO_LARGE", `Models must be under ${Math.round(env.MAX_MODEL_BYTES / 1048576)} MB`);
  }
  if (input.fileName && !/\.glb$/i.test(input.fileName)) {
    throw new HttpError(415, "UNSUPPORTED_TYPE", "Upload a self-contained .glb file (Blender: File → Export → glTF 2.0, format glTF Binary)");
  }
  const house = await prisma.house.findUnique({ where: { id: input.houseId }, select: { id: true } });
  if (!house) throw new HttpError(404, "NOT_FOUND", "House not found");
  const key = `models/draft/${house.id}/${Date.now()}-${randomToken(6)}.glb`;
  const upload = await storage.createUploadUrl({
    bucket: "private",
    key,
    contentType: "model/gltf-binary",
    size: input.size,
    expiresInSec: UPLOAD_TTL_SEC,
  });
  res.json({ upload });
});

export async function sendDownload(res: Response, d: Download) {
  res.set("Cache-Control", "private, no-store");
  if (d.kind === "redirect") {
    res.redirect(302, d.url);
    return;
  }
  res.set("Content-Type", d.contentType);
  res.set("Content-Length", String(d.size));
  res.set("X-Content-Type-Options", "nosniff");
  d.stream.pipe(res);
}

/** Private photograph — admins only. */
export const adminPhotosRouter = Router();
adminPhotosRouter.get("/:id", async (req, res) => {
  const photo = await prisma.submissionPhoto.findUnique({ where: { id: param(req, "id") } });
  if (!photo) throw new HttpError(404, "NOT_FOUND", "Photo not found");
  await sendDownload(res, await storage.download("private", photo.storageKey, photo.contentType));
});
