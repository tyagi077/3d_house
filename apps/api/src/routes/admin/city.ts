import { Router } from "express";
import { createBlockWithPlots, nextPlotNumber, plotCodeFor, prisma, type Prisma } from "@dreamer/database";
import {
  blockCenter,
  BLOCK_INNER,
  createBlockSchema,
  createPlotSchema,
  districtSchema,
  PLOT_STATUSES,
  updatePlotSchema,
  type AdminBlockDto,
  type AdminDistrictDto,
} from "@dreamer/shared";
import { z } from "zod";
import { HttpError, param, parse } from "../../utils/http";
import { audit } from "../../services/audit";
import { adminPlotInclude, toAdminPlot } from "../../services/serializers";
import { toLogDto } from "./submissions";

export const adminCityRouter = Router();

// ── Districts ────────────────────────────────────────────────

adminCityRouter.get("/districts", async (_req, res) => {
  const districts = await prisma.district.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { blocks: true, plots: true } } },
  });
  const items: AdminDistrictDto[] = districts.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
    kind: d.kind,
    color: d.color,
    description: d.description,
    blockCount: d._count.blocks,
    plotCount: d._count.plots,
  }));
  res.json({ items });
});

adminCityRouter.post("/districts", async (req, res) => {
  const input = parse(districtSchema, req.body);
  const d = await prisma.district.create({ data: input });
  await audit(req, "district.created", "District", d.id, { slug: d.slug });
  res.status(201).json({ district: d });
});

adminCityRouter.patch("/districts/:id", async (req, res) => {
  const id = param(req, "id");
  // Slug is part of plot codes, so it cannot change after creation.
  const input = parse(districtSchema.omit({ slug: true }).partial(), req.body);
  const d = await prisma.district.update({ where: { id }, data: input });
  await audit(req, "district.updated", "District", id, input as Prisma.InputJsonValue);
  res.json({ district: d });
});

// ── Blocks ───────────────────────────────────────────────────

adminCityRouter.get("/blocks", async (_req, res) => {
  const blocks = await prisma.cityBlock.findMany({
    orderBy: [{ gridZ: "asc" }, { gridX: "asc" }],
    include: {
      district: { select: { name: true, color: true } },
      plots: { select: { status: true } },
    },
  });
  const items: AdminBlockDto[] = blocks.map((b) => ({
    id: b.id,
    code: `B-${String(b.number).padStart(3, "0")}`,
    districtId: b.districtId,
    districtName: b.district.name,
    districtColor: b.district.color,
    gridX: b.gridX,
    gridZ: b.gridZ,
    type: b.type,
    seed: b.seed,
    plotCount: b.plots.length,
    occupiedCount: b.plots.filter((p) => p.status === "OCCUPIED" || p.status === "RESERVED").length,
  }));
  res.json({ items });
});

adminCityRouter.post("/blocks", async (req, res) => {
  const input = parse(createBlockSchema, req.body);
  const taken = await prisma.cityBlock.findUnique({ where: { gridX_gridZ: { gridX: input.gridX, gridZ: input.gridZ } } });
  if (taken) throw new HttpError(409, "CELL_TAKEN", "There is already a block in that grid cell");
  const block = await prisma.$transaction(async (tx) => {
    const b = await createBlockWithPlots(tx, input);
    await audit(req, "block.created", "CityBlock", b.id, { gridX: b.gridX, gridZ: b.gridZ, type: b.type }, tx);
    return b;
  });
  res.status(201).json({ block });
});

adminCityRouter.delete("/blocks/:id", async (req, res) => {
  const id = param(req, "id");
  const used = await prisma.plot.count({ where: { blockId: id, house: { isNot: null } } });
  if (used > 0) throw new HttpError(409, "BLOCK_IN_USE", "Move or delete the houses on this block first");
  await prisma.$transaction(async (tx) => {
    await tx.cityBlock.delete({ where: { id } });
    await audit(req, "block.deleted", "CityBlock", id, undefined, tx);
  });
  res.json({ ok: true });
});

// ── Plots ────────────────────────────────────────────────────

const plotQuery = z.object({
  status: z.enum(PLOT_STATUSES).optional(),
  districtId: z.string().optional(),
  blockId: z.string().optional(),
});

adminCityRouter.get("/plots", async (req, res) => {
  const q = parse(plotQuery, req.query);
  const plots = await prisma.plot.findMany({
    where: {
      ...(q.status ? { status: q.status } : {}),
      ...(q.districtId ? { districtId: q.districtId } : {}),
      ...(q.blockId ? { blockId: q.blockId } : {}),
    },
    include: adminPlotInclude,
    orderBy: { code: "asc" },
  });
  res.json({ items: plots.map(toAdminPlot) });
});

adminCityRouter.post("/plots", async (req, res) => {
  const input = parse(createPlotSchema, req.body);
  const block = await prisma.cityBlock.findUnique({ where: { id: input.blockId }, include: { district: true, plots: true } });
  if (!block) throw new HttpError(404, "NOT_FOUND", "Block not found");
  if (block.type !== "RESIDENTIAL" && block.type !== "VILLAGE") {
    throw new HttpError(400, "BLOCK_TYPE", "Plots can only be added to residential or village blocks");
  }
  const half = BLOCK_INNER / 2;
  const rot = Math.abs(Math.sin(input.rotationY)) > 0.5;
  const w = rot ? input.depth : input.width;
  const d = rot ? input.width : input.depth;
  if (Math.abs(input.localX) + w / 2 > half + 0.01 || Math.abs(input.localZ) + d / 2 > half + 0.01) {
    throw new HttpError(400, "OUTSIDE_BLOCK", "Plot must lie inside the block (inside the sidewalk)");
  }
  const c = blockCenter(block.gridX, block.gridZ);
  const x = c.x + input.localX;
  const z = c.z + input.localZ;
  for (const p of block.plots) {
    const pr = Math.abs(Math.sin(p.rotationY)) > 0.5;
    const pw = pr ? p.depth : p.width;
    const pd = pr ? p.width : p.depth;
    if (Math.abs(p.x - x) < (pw + w) / 2 - 0.01 && Math.abs(p.z - z) < (pd + d) / 2 - 0.01) {
      throw new HttpError(409, "PLOT_OVERLAP", `Overlaps plot ${p.code}`);
    }
  }
  const plot = await prisma.$transaction(async (tx) => {
    const n = await nextPlotNumber(tx, block.district.slug);
    const created = await tx.plot.create({
      data: {
        code: plotCodeFor(block.district.slug, n),
        districtId: block.districtId,
        blockId: block.id,
        x,
        y: 0,
        z,
        width: input.width,
        depth: input.depth,
        rotationY: input.rotationY,
      },
      include: adminPlotInclude,
    });
    await audit(req, "plot.created", "Plot", created.id, { code: created.code }, tx);
    return created;
  });
  res.status(201).json({ plot: toAdminPlot(plot) });
});

adminCityRouter.patch("/plots/:id", async (req, res) => {
  const id = param(req, "id");
  const input = parse(updatePlotSchema, req.body);
  const plot = await prisma.plot.findUnique({ where: { id }, include: { house: { select: { id: true } } } });
  if (!plot) throw new HttpError(404, "NOT_FOUND", "Plot not found");
  if (input.status && plot.house) throw new HttpError(409, "PLOT_IN_USE", "A house is assigned to this plot");
  if ((input.rotationY !== undefined || input.width !== undefined || input.depth !== undefined) && plot.house) {
    throw new HttpError(409, "PLOT_IN_USE", "Move the house off this plot before resizing it");
  }
  const updated = await prisma.plot.update({ where: { id }, data: input, include: adminPlotInclude });
  await audit(req, "plot.updated", "Plot", id, input as Prisma.InputJsonValue);
  res.json({ plot: toAdminPlot(updated) });
});

adminCityRouter.delete("/plots/:id", async (req, res) => {
  const id = param(req, "id");
  const plot = await prisma.plot.findUnique({ where: { id }, include: { house: { select: { id: true } } } });
  if (!plot) throw new HttpError(404, "NOT_FOUND", "Plot not found");
  if (plot.house) throw new HttpError(409, "PLOT_IN_USE", "A house is assigned to this plot");
  await prisma.plot.delete({ where: { id } });
  await audit(req, "plot.deleted", "Plot", id, { code: plot.code });
  res.json({ ok: true });
});

// ── Audit log ────────────────────────────────────────────────

adminCityRouter.get("/logs", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const logs = await prisma.adminLog.findMany({
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 50,
    take: 50,
    include: { admin: { select: { name: true } } },
  });
  res.json({ items: logs.map(toLogDto), page });
});
