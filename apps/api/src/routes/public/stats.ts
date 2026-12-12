import { Router } from "express";
import { prisma } from "@dreamer/database";
import type { PublicStats } from "@dreamer/shared";
import { visitLimiter } from "../../middleware/rate-limit";
import { today, visitorHash } from "../../services/visitor";

export const statsRouter = Router();

statsRouter.get("/", async (_req, res) => {
  const [publishedHouses, housesInProgress, districts, availablePlots, explorerRows] = await Promise.all([
    prisma.house.count({ where: { status: "PUBLISHED" } }),
    prisma.submission.count({ where: { status: { in: ["APPROVED", "MODELING", "MODEL_READY"] } } }),
    prisma.district.count(),
    prisma.plot.count({ where: { status: "AVAILABLE" } }),
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(DISTINCT "visitorHash") AS n FROM "ExplorerVisit"`,
  ]);
  const stats: PublicStats = {
    publishedHouses,
    housesInProgress,
    districts,
    availablePlots,
    explorers: Number(explorerRows[0]?.n ?? 0),
  };
  res.set("Cache-Control", "public, max-age=30");
  res.json(stats);
});

/** Called once per browser session when someone enters the 3D city. */
statsRouter.post("/explore", visitLimiter, async (req, res) => {
  const visitorHashValue = visitorHash(req);
  await prisma.explorerVisit.upsert({
    where: { visitorHash_day: { visitorHash: visitorHashValue, day: today() } },
    create: { visitorHash: visitorHashValue, day: today() },
    update: {},
  });
  res.status(204).end();
});
