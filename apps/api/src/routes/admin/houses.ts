import { Router } from "express";
import { prisma, type Prisma } from "@dreamer/database";
import {
  attachModelSchema,
  createHouseSchema,
  houseCode,
  HOUSE_STATUSES,
  normalizeInstagram,
  parseHouseCode,
  updateHouseSchema,
  type ModelValidationReport,
} from "@dreamer/shared";
import { z } from "zod";
import { env } from "../../config/env";
import { HttpError, param, parse } from "../../utils/http";
import { audit } from "../../services/audit";
import { deleteOrWarn, storage } from "../../services/storage";
import { adminHouseInclude, toAdminHouse } from "../../services/serializers";
import {
  deletePublicModel,
  derivedTransform,
  loadHouseForUpdate,
  publishModelFile,
  publishProblems,
  reassignPlot,
} from "../../services/houses";
import { validateGlb } from "../../services/glb-validator";
import { sendDownload } from "./uploads";

export const adminHousesRouter = Router();

async function loadAdminHouse(id: string) {
  const h = await prisma.house.findUnique({ where: { id }, include: adminHouseInclude });
  if (!h) throw new HttpError(404, "NOT_FOUND", "House not found");
  return toAdminHouse(h);
}

const listQuery = z.object({
  status: z.enum(HOUSE_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

adminHousesRouter.get("/", async (req, res) => {
  const { status, q, page, pageSize } = parse(listQuery, req.query);
  const where: Prisma.HouseWhereInput = { ...(status ? { status } : {}) };
  if (q) {
    const n = parseHouseCode(q);
    where.OR = [
      ...(n ? [{ number: n }] : []),
      { instagramUsername: { contains: normalizeInstagram(q) } },
      { houseName: { contains: q, mode: "insensitive" } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.house.findMany({
      where,
      include: adminHouseInclude,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.house.count({ where }),
  ]);
  res.json({ items: items.map(toAdminHouse), total, page, pageSize });
});

adminHousesRouter.get("/:id", async (req, res) => {
  const house = await loadAdminHouse(param(req, "id"));
  const raw = await loadHouseForUpdate(house.id);
  res.json({ house, publishProblems: publishProblems(raw) });
});

/** Draft model stream for the admin preview (private bucket). */
adminHousesRouter.get("/:id/model", async (req, res) => {
  const h = await prisma.house.findUnique({ where: { id: param(req, "id") }, select: { modelKey: true } });
  if (!h?.modelKey) throw new HttpError(404, "NOT_FOUND", "No model uploaded");
  await sendDownload(res, await storage.download("private", h.modelKey, "model/gltf-binary"));
});

adminHousesRouter.post("/", async (req, res) => {
  const input = parse(createHouseSchema, req.body);
  const house = await prisma.$transaction(async (tx) => {
    let ownerId: string;
    if (input.submissionId) {
      const s = await tx.submission.findUnique({ where: { id: input.submissionId }, include: { house: true } });
      if (!s) throw new HttpError(404, "NOT_FOUND", "Submission not found");
      if (s.house) throw new HttpError(409, "HOUSE_EXISTS", `This submission already has house ${houseCode(s.house.number)}`);
      if (s.status === "REJECTED") throw new HttpError(409, "REJECTED", "Approve the submission before creating its house");
      ownerId = s.userId;
      if (s.status === "SUBMITTED" || s.status === "UNDER_REVIEW" || s.status === "APPROVED" || s.status === "ON_HOLD") {
        await tx.submission.update({
          where: { id: s.id },
          data: {
            status: "MODELING",
            statusMessage: "Your house is being modeled in Blender.",
            events: { create: { status: "MODELING", message: "Your house is being modeled in Blender." } },
          },
        });
      }
    } else {
      const user = await tx.user.upsert({
        where: { instagramUsername: input.instagramUsername },
        create: { instagramUsername: input.instagramUsername },
        update: {},
      });
      ownerId = user.id;
    }
    const created = await tx.house.create({
      data: {
        ownerId,
        submissionId: input.submissionId ?? null,
        houseName: input.houseName,
        instagramUsername: input.instagramUsername,
      },
    });
    await audit(req, "house.created", "House", created.id, { code: houseCode(created.number), submissionId: input.submissionId ?? null }, tx);
    return created;
  });
  res.status(201).json({ house: await loadAdminHouse(house.id) });
});

adminHousesRouter.patch("/:id", async (req, res) => {
  const id = param(req, "id");
  const input = parse(updateHouseSchema, req.body);
  await prisma.$transaction(async (tx) => {
    const house = await tx.house.findUnique({ where: { id } });
    if (!house) throw new HttpError(404, "NOT_FOUND", "House not found");

    if (input.plotId !== undefined) await reassignPlot(tx, house, input.plotId);
    const plotId = input.plotId !== undefined ? input.plotId : house.plotId;
    const plot = plotId ? await tx.plot.findUnique({ where: { id: plotId } }) : null;
    if (plotId && !plot) throw new HttpError(404, "NOT_FOUND", "Plot not found");

    const next = {
      offsetX: input.offsetX ?? house.offsetX,
      offsetZ: input.offsetZ ?? house.offsetZ,
      rotationOffset: input.rotationOffset ?? house.rotationOffset,
    };
    // Moving plots resets the offset (offsets are plot-relative).
    if (input.plotId !== undefined && input.plotId !== house.plotId && input.offsetX === undefined) {
      next.offsetX = 0;
      next.offsetZ = 0;
    }
    if (plot && (Math.abs(next.offsetX) > plot.width / 2 || Math.abs(next.offsetZ) > plot.depth / 2)) {
      throw new HttpError(400, "OFFSET_OUTSIDE_PLOT", "Offset moves the house outside its plot");
    }
    const t = derivedTransform(plot, next);
    if (house.status === "PUBLISHED" && !plot) {
      throw new HttpError(409, "PUBLISHED_NEEDS_PLOT", "Unpublish the house before removing it from its plot");
    }
    await tx.house.update({
      where: { id },
      data: {
        houseName: input.houseName,
        instagramUsername: input.instagramUsername,
        plotId,
        ...next,
        positionX: t.positionX,
        positionZ: t.positionZ,
        rotationY: t.rotationY,
        districtId: t.districtId,
        positionY: input.positionY ?? house.positionY,
        scale: input.scale ?? house.scale,
      },
    });
    await audit(req, "house.updated", "House", id, input as Prisma.InputJsonValue, tx);
  });
  const raw = await loadHouseForUpdate(id);
  res.json({ house: await loadAdminHouse(id), publishProblems: publishProblems(raw) });
});

/** Attach an uploaded GLB: validate it, store the report, keep the house record. */
adminHousesRouter.post("/:id/model", async (req, res) => {
  const id = param(req, "id");
  const { key } = parse(attachModelSchema, req.body);
  if (!key.startsWith(`models/draft/${id}/`)) throw new HttpError(400, "BAD_KEY", "Invalid model reference");
  const house = await loadHouseForUpdate(id);
  const head = await storage.head("private", key);
  if (!head) throw new HttpError(400, "UPLOAD_MISSING", "The model upload did not complete");
  if (head.size > env.MAX_MODEL_BYTES) {
    await storage.delete("private", key);
    throw new HttpError(413, "FILE_TOO_LARGE", "Model file too large");
  }
  const report = validateGlb(await storage.readAll("private", key), env.MAX_MODEL_BYTES);
  if (!report.ok) {
    await deleteOrWarn("private", key, "rejected upload");
    res.status(422).json({
      error: { code: "MODEL_INVALID", message: report.errors[0] ?? "Model failed validation", details: report },
    });
    return;
  }

  const previousDraft = house.modelKey;
  const updated = await prisma.$transaction(async (tx) => {
    const h = await tx.house.update({
      where: { id },
      data: {
        modelKey: key,
        modelFileSize: head.size,
        modelVersion: { increment: 1 },
        modelValidation: report as unknown as Prisma.InputJsonValue,
      },
    });
    if (h.submissionId) {
      const s = await tx.submission.findUnique({ where: { id: h.submissionId }, select: { status: true } });
      if (s && s.status !== "MODEL_READY" && s.status !== "PUBLISHED") {
        const message = "Your 3D house is ready and will be placed in the city soon.";
        await tx.submission.update({
          where: { id: h.submissionId },
          data: { status: "MODEL_READY", statusMessage: message, events: { create: { status: "MODEL_READY", message } } },
        });
      }
    }
    await audit(req, "house.model_uploaded", "House", id, { version: h.modelVersion, size: head.size, warnings: report.warnings }, tx);
    return h;
  });

  // A published house switches to the new model straight away.
  if (updated.status === "PUBLISHED") {
    const publicKey = await publishModelFile(updated);
    const old = updated.publicModelKey;
    await prisma.house.update({
      where: { id },
      data: { publicModelKey: publicKey, modelUrl: storage.publicUrl(publicKey) },
    });
    await deletePublicModel(old);
  }
  if (previousDraft && previousDraft !== key) await deleteOrWarn("private", previousDraft, "replaced draft model");

  const raw = await loadHouseForUpdate(id);
  res.json({ house: await loadAdminHouse(id), report, publishProblems: publishProblems(raw) });
});

adminHousesRouter.post("/:id/publish", async (req, res) => {
  const id = param(req, "id");
  const house = await loadHouseForUpdate(id);
  const problems = publishProblems(house);
  if (problems.length) throw new HttpError(409, "NOT_PUBLISHABLE", problems[0], problems);

  const publicKey = await publishModelFile(house);
  const oldPublic = house.publicModelKey;
  try {
    await prisma.$transaction(async (tx) => {
      const plot = await tx.plot.findUnique({ where: { id: house.plotId! }, include: { house: { select: { id: true } } } });
      if (!plot || plot.house?.id !== id) throw new HttpError(409, "PLOT_CONFLICT", "Plot assignment changed — reload and try again");
      await tx.plot.update({ where: { id: plot.id }, data: { status: "OCCUPIED" } });
      await tx.house.update({
        where: { id },
        data: {
          status: "PUBLISHED",
          publishedAt: house.publishedAt ?? new Date(),
          publicModelKey: publicKey,
          modelUrl: storage.publicUrl(publicKey),
        },
      });
      if (house.submissionId) {
        const message = `Your house is live in Dreamer City as ${houseCode(house.number)}!`;
        await tx.submission.update({
          where: { id: house.submissionId },
          data: { status: "PUBLISHED", statusMessage: message, events: { create: { status: "PUBLISHED", message } } },
        });
      }
      await audit(req, "house.published", "House", id, { code: houseCode(house.number), plot: plot.code }, tx);
    });
  } catch (e) {
    await deletePublicModel(publicKey);
    throw e;
  }
  if (oldPublic && oldPublic !== publicKey) await deletePublicModel(oldPublic);
  res.json({ house: await loadAdminHouse(id), publishProblems: [] });
});

adminHousesRouter.post("/:id/unpublish", async (req, res) => {
  const id = param(req, "id");
  const house = await loadHouseForUpdate(id);
  if (house.status !== "PUBLISHED") throw new HttpError(409, "NOT_PUBLISHED", "House is not published");
  await prisma.$transaction(async (tx) => {
    if (house.plotId) await tx.plot.update({ where: { id: house.plotId }, data: { status: "RESERVED" } });
    await tx.house.update({ where: { id }, data: { status: "UNPUBLISHED", publicModelKey: null, modelUrl: null } });
    if (house.submissionId) {
      const s = await tx.submission.findUnique({ where: { id: house.submissionId }, select: { status: true } });
      if (s?.status === "PUBLISHED") {
        const message = "Your house is temporarily offline while it's being updated.";
        await tx.submission.update({
          where: { id: house.submissionId },
          data: { status: "MODEL_READY", statusMessage: message, events: { create: { status: "MODEL_READY", message } } },
        });
      }
    }
    await audit(req, "house.unpublished", "House", id, { code: houseCode(house.number) }, tx);
  });
  await deletePublicModel(house.publicModelKey);
  const raw = await loadHouseForUpdate(id);
  res.json({ house: await loadAdminHouse(id), publishProblems: publishProblems(raw) });
});

adminHousesRouter.delete("/:id", async (req, res) => {
  const id = param(req, "id");
  const { confirm } = parse(z.object({ confirm: z.string() }), req.body ?? {});
  const house = await loadHouseForUpdate(id);
  if (confirm !== houseCode(house.number)) {
    throw new HttpError(400, "CONFIRMATION_REQUIRED", `Type ${houseCode(house.number)} to confirm`);
  }
  await prisma.$transaction(async (tx) => {
    if (house.plotId) await tx.plot.update({ where: { id: house.plotId }, data: { status: "AVAILABLE" } });
    await tx.house.delete({ where: { id } });
    await audit(req, "house.deleted", "House", id, { code: houseCode(house.number) }, tx);
  });
  await deletePublicModel(house.publicModelKey);
  if (house.modelKey) await deleteOrWarn("private", house.modelKey, "house deleted");
  res.json({ ok: true });
});

export type { ModelValidationReport };
