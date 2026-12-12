import { Router } from "express";
import { prisma } from "@dreamer/database";
import { houseCode, parseChunkId, type CityLayout, type ChunkPayload, type PublicDistrict } from "@dreamer/shared";
import { HttpError, param } from "../../utils/http";
import { publicHouseInclude, toPublicHouse } from "../../services/serializers";

export const cityRouter = Router();

async function loadDistricts(): Promise<PublicDistrict[]> {
  const [districts, houseCounts, plotCounts] = await Promise.all([
    prisma.district.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.house.groupBy({ by: ["districtId"], where: { status: "PUBLISHED" }, _count: true }),
    prisma.plot.groupBy({ by: ["districtId"], where: { status: "AVAILABLE" }, _count: true }),
  ]);
  const hc = new Map(houseCounts.map((r) => [r.districtId, r._count]));
  const pc = new Map(plotCounts.map((r) => [r.districtId, r._count]));
  return districts.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
    kind: d.kind,
    color: d.color,
    description: d.description,
    publishedHouses: hc.get(d.id) ?? 0,
    availablePlots: pc.get(d.id) ?? 0,
  }));
}

cityRouter.get("/districts", async (_req, res) => {
  res.set("Cache-Control", "public, max-age=30");
  res.json({ districts: await loadDistricts() });
});

/** Everything needed to draw the city's streets and plots (no house models). */
cityRouter.get("/layout", async (_req, res) => {
  const [districts, blocks, chunks, chunkHouseCounts] = await Promise.all([
    loadDistricts(),
    prisma.cityBlock.findMany({
      orderBy: [{ gridZ: "asc" }, { gridX: "asc" }],
      include: {
        district: { select: { slug: true } },
        plots: {
          orderBy: { code: "asc" },
          include: { house: { select: { number: true, status: true } } },
        },
      },
    }),
    prisma.cityChunk.findMany({ orderBy: [{ chunkZ: "asc" }, { chunkX: "asc" }] }),
    prisma.$queryRaw<{ chunkId: string; count: bigint }[]>`
      SELECT b."chunkId" as "chunkId", COUNT(h.id) as count
      FROM "House" h JOIN "Plot" p ON p.id = h."plotId" JOIN "CityBlock" b ON b.id = p."blockId"
      WHERE h.status = 'PUBLISHED' GROUP BY b."chunkId"`,
  ]);
  const counts = new Map(chunkHouseCounts.map((r) => [r.chunkId, Number(r.count)]));

  const layout: CityLayout = {
    districts,
    chunks: chunks.map((c) => ({ id: c.id, chunkX: c.chunkX, chunkZ: c.chunkZ, houseCount: counts.get(c.id) ?? 0 })),
    blocks: blocks.map((b) => ({
      id: b.id,
      code: `B-${String(b.number).padStart(3, "0")}`,
      districtSlug: b.district.slug,
      gridX: b.gridX,
      gridZ: b.gridZ,
      type: b.type,
      seed: b.seed,
      chunkId: b.chunkId,
      plots: b.plots.map((p) => {
        const published = p.house?.status === "PUBLISHED";
        return {
          id: p.id,
          code: p.code,
          x: p.x,
          y: p.y,
          z: p.z,
          width: p.width,
          depth: p.depth,
          rotationY: p.rotationY,
          // Draft assignments are shown as reserved; drafts are never revealed.
          status: p.status,
          houseId: published && p.house ? houseCode(p.house.number) : null,
        };
      }),
    })),
  };
  res.set("Cache-Control", "public, max-age=15");
  res.json(layout);
});

/** Published houses inside one chunk — the client streams these by distance. */
cityRouter.get("/chunks/:id", async (req, res) => {
  const id = param(req, "id");
  const coords = parseChunkId(id);
  if (!coords) throw new HttpError(400, "BAD_CHUNK", "Invalid chunk id");
  const chunk = await prisma.cityChunk.findUnique({ where: { id } });
  if (!chunk) throw new HttpError(404, "NOT_FOUND", "Chunk not found");
  const houses = await prisma.house.findMany({
    where: { status: "PUBLISHED", plot: { block: { chunkId: id } } },
    include: publicHouseInclude,
    orderBy: { number: "asc" },
  });
  const payload: ChunkPayload = {
    id,
    chunkX: chunk.chunkX,
    chunkZ: chunk.chunkZ,
    houses: houses.map(toPublicHouse),
  };
  res.set("Cache-Control", "public, max-age=15");
  res.json(payload);
});

cityRouter.get("/plots/available", async (req, res) => {
  const district = typeof req.query.district === "string" ? req.query.district : undefined;
  const plots = await prisma.plot.findMany({
    where: { status: "AVAILABLE", ...(district ? { district: { slug: district } } : {}) },
    select: { id: true, code: true, x: true, z: true, width: true, depth: true, district: { select: { slug: true, name: true } } },
    orderBy: { code: "asc" },
    take: 500,
  });
  res.json({ plots, total: plots.length });
});
