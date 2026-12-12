import { Router } from "express";
import { prisma, type AdminLog, type Prisma, type Submission } from "@dreamer/database";
import {
  normalizeInstagram,
  parseSubmissionCode,
  submissionCode,
  submissionNoteSchema,
  submissionStatusUpdateSchema,
  SUBMISSION_STATUSES,
  type AdminLogDto,
  type AdminSubmissionDetail,
  type AdminSubmissionRow,
  type SubmissionStatus,
} from "@dreamer/shared";
import { z } from "zod";
import { HttpError, param, parse } from "../../utils/http";
import { audit } from "../../services/audit";
import { storage } from "../../services/storage";
import { toHouseSummary } from "../../services/serializers";
import { deletePublicModel } from "../../services/houses";
import { verifyUploadedPhoto } from "../../services/photos";

export const adminSubmissionsRouter = Router();

export const submissionRowInclude = {
  _count: { select: { photos: true } },
  house: { select: { id: true } },
} as const;

export function toSubmissionRow(
  s: Submission & { _count: { photos: number }; house: { id: string } | null },
): AdminSubmissionRow {
  return {
    id: s.id,
    code: submissionCode(s.number),
    instagramUsername: s.instagramUsername,
    houseName: s.houseName,
    houseType: s.houseType,
    status: s.status,
    photoCount: s._count.photos,
    createdAt: s.createdAt.toISOString(),
    removalRequested: Boolean(s.removalRequestedAt),
    houseId: s.house?.id ?? null,
  };
}

export function toLogDto(l: AdminLog & { admin: { name: string } | null }): AdminLogDto {
  return {
    id: l.id,
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    adminName: l.admin?.name ?? null,
    details: l.details,
    createdAt: l.createdAt.toISOString(),
  };
}

const listQuery = z.object({
  status: z.enum(SUBMISSION_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
  removal: z.enum(["1"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

adminSubmissionsRouter.get("/", async (req, res) => {
  const { status, q, removal, page, pageSize } = parse(listQuery, req.query);
  const where: Prisma.SubmissionWhereInput = {
    ...(status ? { status } : {}),
    ...(removal ? { removalRequestedAt: { not: null } } : {}),
  };
  if (q) {
    const num = parseSubmissionCode(q);
    where.OR = [
      ...(num ? [{ number: num }] : []),
      { instagramUsername: { contains: normalizeInstagram(q) } },
      { houseName: { contains: q, mode: "insensitive" } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.submission.findMany({
      where,
      include: submissionRowInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.submission.count({ where }),
  ]);
  res.json({ items: items.map(toSubmissionRow), total, page, pageSize });
});

async function loadDetail(id: string): Promise<AdminSubmissionDetail> {
  const s = await prisma.submission.findUnique({
    where: { id },
    include: {
      ...submissionRowInclude,
      photos: { orderBy: { createdAt: "asc" } },
      notes: { orderBy: { createdAt: "desc" }, include: { admin: { select: { name: true } } } },
      events: { orderBy: { createdAt: "asc" } },
      house: { select: { id: true, number: true, houseName: true, instagramUsername: true, status: true } },
    },
  });
  if (!s) throw new HttpError(404, "NOT_FOUND", "Submission not found");
  return {
    ...toSubmissionRow(s),
    floorCount: s.floorCount,
    cityOrVillage: s.cityOrVillage,
    architecturalDetails: s.architecturalDetails,
    preferredNeighborhood: s.preferredNeighborhood,
    instructions: s.instructions,
    permissionAccepted: s.permissionAccepted,
    statusMessage: s.statusMessage,
    removalRequestedAt: s.removalRequestedAt?.toISOString() ?? null,
    photos: s.photos.map((p) => ({
      id: p.id,
      url: `/api/admin/photos/${p.id}`,
      contentType: p.contentType,
      sizeBytes: p.sizeBytes,
      createdAt: p.createdAt.toISOString(),
    })),
    notes: s.notes.map((n) => ({ id: n.id, body: n.body, adminName: n.admin?.name ?? "Admin", createdAt: n.createdAt.toISOString() })),
    events: s.events.map((e) => ({ status: e.status, message: e.message, createdAt: e.createdAt.toISOString() })),
    house: s.house ? toHouseSummary(s.house) : null,
  };
}

adminSubmissionsRouter.get("/:id", async (req, res) => {
  res.json({ submission: await loadDetail(param(req, "id")) });
});

const DEFAULT_MESSAGES: Partial<Record<SubmissionStatus, string>> = {
  UNDER_REVIEW: "Your photos are being reviewed.",
  APPROVED: "Approved! Your house is in the modeling queue.",
  MODELING: "Your house is being modeled in Blender.",
  MODEL_READY: "Your 3D house is ready and will be placed in the city soon.",
  REJECTED: "We can't recreate this house.",
  NEEDS_INFO: "We need a few more photos of your house.",
  ON_HOLD: "Your request is on hold for now.",
};

adminSubmissionsRouter.patch("/:id/status", async (req, res) => {
  const id = param(req, "id");
  const { status, publicMessage } = parse(submissionStatusUpdateSchema, req.body);
  if (status === "PUBLISHED") {
    throw new HttpError(400, "USE_PUBLISH", "Publish the house from House management — that sets this status automatically.");
  }
  const existing = await prisma.submission.findUnique({ where: { id }, select: { status: true } });
  if (!existing) throw new HttpError(404, "NOT_FOUND", "Submission not found");
  const message = publicMessage ?? DEFAULT_MESSAGES[status] ?? null;
  await prisma.$transaction(async (tx) => {
    await tx.submission.update({
      where: { id },
      data: { status, statusMessage: message, events: { create: { status, message } } },
    });
    await audit(req, "submission.status", "Submission", id, { from: existing.status, to: status, message }, tx);
  });
  res.json({ submission: await loadDetail(id) });
});

adminSubmissionsRouter.post("/:id/notes", async (req, res) => {
  const id = param(req, "id");
  const { body } = parse(submissionNoteSchema, req.body);
  await prisma.submissionNote.create({ data: { submissionId: id, adminId: req.admin!.id, body } });
  await audit(req, "submission.note", "Submission", id);
  res.status(201).json({ submission: await loadDetail(id) });
});

/** Attach a photo the admin uploaded (via /api/admin/uploads/photo-url). */
adminSubmissionsRouter.post("/:id/photos", async (req, res) => {
  const id = param(req, "id");
  const { key } = parse(z.object({ key: z.string().min(1).max(300) }), req.body);
  if (!key.startsWith(`submissions/admin/${id}/`)) throw new HttpError(400, "BAD_PHOTO_KEY", "Invalid photo reference");
  const p = await verifyUploadedPhoto(key);
  await prisma.submissionPhoto.create({
    data: { submissionId: id, storageKey: p.key, contentType: p.contentType, sizeBytes: p.size },
  });
  await audit(req, "submission.photo_added", "Submission", id);
  res.status(201).json({ submission: await loadDetail(id) });
});

async function deletePhotoFiles(photos: { id: string; storageKey: string }[]) {
  const results = await Promise.allSettled(photos.map((p) => storage.delete("private", p.storageKey)));
  const deleted: string[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") deleted.push(photos[i].id);
    else {
      failed.push(photos[i].id);
      console.error("[storage] photo delete failed", photos[i].storageKey, r.reason);
    }
  });
  return { deleted, failed };
}

/** Delete all private photographs (e.g. after modeling, or on a removal request). */
adminSubmissionsRouter.post("/:id/purge-photos", async (req, res) => {
  const id = param(req, "id");
  const photos = await prisma.submissionPhoto.findMany({ where: { submissionId: id } });
  const { deleted, failed } = await deletePhotoFiles(photos);
  if (deleted.length) await prisma.submissionPhoto.deleteMany({ where: { id: { in: deleted } } });
  await audit(req, "submission.photos_purged", "Submission", id, { count: deleted.length, failed: failed.length });
  if (failed.length) {
    throw new HttpError(502, "STORAGE_DELETE_FAILED", `${failed.length} photo(s) could not be deleted from storage. Try again.`);
  }
  res.json({ submission: await loadDetail(id) });
});

/**
 * Full removal: deletes photos, the submission record, and the linked house
 * (its models are deleted and its plot is freed). Requires typing the code.
 */
adminSubmissionsRouter.delete("/:id", async (req, res) => {
  const id = param(req, "id");
  const { confirm } = parse(z.object({ confirm: z.string() }), req.body ?? {});
  const s = await prisma.submission.findUnique({
    where: { id },
    include: { photos: true, house: true },
  });
  if (!s) throw new HttpError(404, "NOT_FOUND", "Submission not found");
  if (confirm !== submissionCode(s.number)) {
    throw new HttpError(400, "CONFIRMATION_REQUIRED", `Type ${submissionCode(s.number)} to confirm deletion`);
  }
  // Private files go first; if any can't be deleted nothing else changes, so the admin can retry.
  const { deleted, failed } = await deletePhotoFiles(s.photos);
  if (deleted.length) await prisma.submissionPhoto.deleteMany({ where: { id: { in: deleted } } });
  if (failed.length) {
    throw new HttpError(502, "STORAGE_DELETE_FAILED", `${failed.length} photo(s) could not be deleted from storage. Nothing else was removed — try again.`);
  }
  if (s.house?.modelKey) await storage.delete("private", s.house.modelKey);
  if (s.house) await deletePublicModel(s.house.publicModelKey);
  await prisma.$transaction(async (tx) => {
    if (s.house) {
      if (s.house.plotId) await tx.plot.update({ where: { id: s.house.plotId }, data: { status: "AVAILABLE" } });
      await tx.house.delete({ where: { id: s.house.id } });
    }
    await tx.submission.delete({ where: { id } });
    await audit(req, "submission.deleted", "Submission", id, {
      code: submissionCode(s.number),
      houseDeleted: Boolean(s.house),
      removalRequested: Boolean(s.removalRequestedAt),
    }, tx);
  });
  res.json({ ok: true });
});
