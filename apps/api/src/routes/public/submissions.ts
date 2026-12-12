import { Router } from "express";
import { prisma } from "@dreamer/database";
import {
  addSubmissionPhotosSchema,
  createSubmissionSchema,
  houseCode,
  photoUploadRequestSchema,
  submissionCode,
  MIN_PHOTOS,
  type CreatedSubmissionDto,
  type SubmissionTrackingDto,
} from "@dreamer/shared";
import { HttpError, param, parse } from "../../utils/http";
import { randomToken, sha256, TOKEN_RE } from "../../utils/crypto";
import { submissionLimiter, trackingLimiter } from "../../middleware/rate-limit";
import { createPhotoSlots, verifyUploadedPhoto } from "../../services/photos";

export const submissionsRouter = Router();

const MAX_TOTAL_PHOTOS = 10;

/** Step 1: get signed URLs to upload 2–5 photos directly to private storage. */
submissionsRouter.post("/upload-urls", submissionLimiter, async (req, res) => {
  const { files } = parse(photoUploadRequestSchema, req.body);
  const uploadId = randomToken(18);
  const uploads = await createPhotoSlots(`submissions/incoming/${uploadId}`, files);
  res.json({ uploadId, uploads });
});

/** Step 2: create the submission referencing the uploaded photos. */
submissionsRouter.post("/", submissionLimiter, async (req, res) => {
  const input = parse(createSubmissionSchema, req.body);
  const prefix = `submissions/incoming/${input.uploadId}/`;
  const keys = [...new Set(input.photoKeys)];
  if (keys.length < MIN_PHOTOS) throw new HttpError(400, "PHOTOS_REQUIRED", `Upload at least ${MIN_PHOTOS} photos`);
  if (keys.some((k) => !k.startsWith(prefix))) throw new HttpError(400, "BAD_PHOTO_KEY", "Invalid photo reference");

  const photos = await Promise.all(keys.map((key) => verifyUploadedPhoto(key)));

  const token = randomToken(32);
  const submission = await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { instagramUsername: input.instagramUsername },
      create: { instagramUsername: input.instagramUsername },
      update: {},
    });
    return tx.submission.create({
      data: {
        trackingTokenHash: sha256(token),
        userId: user.id,
        instagramUsername: input.instagramUsername,
        houseName: input.houseName,
        houseType: input.houseType,
        floorCount: input.floorCount,
        cityOrVillage: input.cityOrVillage,
        architecturalDetails: input.architecturalDetails,
        preferredNeighborhood: input.preferredNeighborhood,
        instructions: input.instructions,
        permissionAccepted: input.permissionAccepted,
        photos: { create: photos.map((p) => ({ storageKey: p.key, contentType: p.contentType, sizeBytes: p.size })) },
        events: { create: { status: "SUBMITTED", message: "We received your photos." } },
      },
    });
  });

  const dto: CreatedSubmissionDto = {
    submissionId: submissionCode(submission.number),
    instagramUsername: submission.instagramUsername,
    status: submission.status,
    createdAt: submission.createdAt.toISOString(),
    trackingToken: token,
  };
  res.status(201).json(dto);
});

async function findByToken(token: string) {
  if (!TOKEN_RE.test(token)) throw new HttpError(404, "NOT_FOUND", "Tracking link not found");
  const s = await prisma.submission.findUnique({
    where: { trackingTokenHash: sha256(token) },
    include: {
      events: { orderBy: { createdAt: "asc" } },
      house: { select: { number: true, status: true } },
      _count: { select: { photos: true } },
    },
  });
  if (!s) throw new HttpError(404, "NOT_FOUND", "Tracking link not found");
  return s;
}

submissionsRouter.get("/status/:token", trackingLimiter, async (req, res) => {
  const s = await findByToken(param(req, "token"));
  const dto: SubmissionTrackingDto = {
    submissionId: submissionCode(s.number),
    instagramUsername: s.instagramUsername,
    houseName: s.houseName,
    status: s.status,
    statusMessage: s.statusMessage,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    photoCount: s._count.photos,
    removalRequestedAt: s.removalRequestedAt?.toISOString() ?? null,
    events: s.events.map((e) => ({ status: e.status, message: e.message, createdAt: e.createdAt.toISOString() })),
    // Only reveal the house once it is public.
    house: s.house && s.house.status === "PUBLISHED" ? { id: houseCode(s.house.number), status: s.house.status } : null,
  };
  res.set("Cache-Control", "no-store");
  res.json(dto);
});

/** Submitter asks for their house and photos to be removed. */
submissionsRouter.post("/status/:token/removal", trackingLimiter, async (req, res) => {
  const s = await findByToken(param(req, "token"));
  if (!s.removalRequestedAt) {
    await prisma.submission.update({ where: { id: s.id }, data: { removalRequestedAt: new Date() } });
  }
  res.json({ ok: true });
});

/** When more information is requested the submitter can add photos. */
submissionsRouter.post("/status/:token/upload-urls", submissionLimiter, async (req, res) => {
  const s = await findByToken(param(req, "token"));
  if (s.status !== "NEEDS_INFO") throw new HttpError(409, "NOT_ALLOWED", "Additional photos are not requested right now");
  const { files } = parse(photoUploadRequestSchema, req.body);
  if (s._count.photos + files.length > MAX_TOTAL_PHOTOS) {
    throw new HttpError(400, "TOO_MANY_PHOTOS", `A submission can have at most ${MAX_TOTAL_PHOTOS} photos`);
  }
  const uploadId = randomToken(18);
  const uploads = await createPhotoSlots(`submissions/incoming/${uploadId}`, files);
  res.json({ uploadId, uploads });
});

submissionsRouter.post("/status/:token/photos", submissionLimiter, async (req, res) => {
  const s = await findByToken(param(req, "token"));
  if (s.status !== "NEEDS_INFO") throw new HttpError(409, "NOT_ALLOWED", "Additional photos are not requested right now");
  const input = parse(addSubmissionPhotosSchema, req.body);
  const prefix = `submissions/incoming/${input.uploadId}/`;
  const keys = [...new Set(input.photoKeys)];
  if (keys.some((k) => !k.startsWith(prefix))) throw new HttpError(400, "BAD_PHOTO_KEY", "Invalid photo reference");
  if (s._count.photos + keys.length > MAX_TOTAL_PHOTOS) throw new HttpError(400, "TOO_MANY_PHOTOS", "Too many photos");
  const photos = await Promise.all(keys.map((key) => verifyUploadedPhoto(key)));
  await prisma.submission.update({
    where: { id: s.id },
    data: {
      status: "UNDER_REVIEW",
      statusMessage: null,
      photos: { create: photos.map((p) => ({ storageKey: p.key, contentType: p.contentType, sizeBytes: p.size })) },
      events: { create: { status: "UNDER_REVIEW", message: `${photos.length} more photo(s) received.` } },
    },
  });
  res.json({ ok: true });
});
