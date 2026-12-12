import { Router } from "express";
import { prisma, type Prisma } from "@dreamer/database";
import { normalizeInstagram, parseHouseCode, searchQuerySchema } from "@dreamer/shared";
import { HttpError, param, parse } from "../../utils/http";
import { publicHouseInclude, toPublicHouse } from "../../services/serializers";
import { visitLimiter } from "../../middleware/rate-limit";
import { visitorHash } from "../../services/visitor";

export const housesRouter = Router();

housesRouter.get("/", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 12));
  const district = typeof req.query.district === "string" ? req.query.district : undefined;
  const where: Prisma.HouseWhereInput = {
    status: "PUBLISHED",
    ...(district ? { district: { slug: district } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.house.findMany({
      where,
      include: publicHouseInclude,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.house.count({ where }),
  ]);
  res.set("Cache-Control", "public, max-age=15");
  res.json({ items: items.map(toPublicHouse), total, page, pageSize });
});

housesRouter.get("/search", async (req, res) => {
  const { q } = parse(searchQuerySchema, req.query);
  const number = parseHouseCode(q);
  const handle = normalizeInstagram(q);
  const where: Prisma.HouseWhereInput = {
    status: "PUBLISHED",
    OR: [
      ...(number ? [{ number }] : []),
      ...(handle ? [{ instagramUsername: { contains: handle } }] : []),
      { houseName: { contains: q, mode: "insensitive" } },
    ],
  };
  const items = await prisma.house.findMany({
    where,
    include: publicHouseInclude,
    orderBy: [{ publishedAt: "desc" }],
    take: 20,
  });
  // Exact handle matches first.
  items.sort((a, b) => Number(b.instagramUsername === handle) - Number(a.instagramUsername === handle));
  res.json({ items: items.map(toPublicHouse), query: q });
});

housesRouter.get("/:id", async (req, res) => {
  const number = parseHouseCode(param(req, "id"));
  if (!number) throw new HttpError(400, "BAD_ID", "House IDs look like DREAM-0001");
  const house = await prisma.house.findFirst({
    where: { number, status: "PUBLISHED" },
    include: publicHouseInclude,
  });
  if (!house) throw new HttpError(404, "NOT_FOUND", "House not found");
  res.set("Cache-Control", "public, max-age=15");
  res.json({ house: toPublicHouse(house) });
});

/** Anonymous visit counter (salted daily hash; no raw IP stored). */
housesRouter.post("/:id/visit", visitLimiter, async (req, res) => {
  const number = parseHouseCode(param(req, "id"));
  if (!number) throw new HttpError(400, "BAD_ID", "Invalid house id");
  const house = await prisma.house.findFirst({ where: { number, status: "PUBLISHED" }, select: { id: true } });
  if (!house) throw new HttpError(404, "NOT_FOUND", "House not found");
  const source = req.body?.source === "link" ? "link" : "city";
  const hash = visitorHash(req);
  const since = new Date(Date.now() - 6 * 3600_000);
  const recent = await prisma.houseVisit.findFirst({
    where: { houseId: house.id, visitorHash: hash, createdAt: { gte: since } },
    select: { id: true },
  });
  if (!recent) await prisma.houseVisit.create({ data: { houseId: house.id, visitorHash: hash, source } });
  res.status(204).end();
});
