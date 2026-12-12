import { Router } from "express";
import { prisma } from "@dreamer/database";
import type { AdminDashboardDto } from "@dreamer/shared";
import { toLogDto, toSubmissionRow, submissionRowInclude } from "./submissions";

export const adminDashboardRouter = Router();

adminDashboardRouter.get("/", async (_req, res) => {
  const [
    total,
    pending,
    approved,
    modeling,
    needsInfo,
    removalRequests,
    housesTotal,
    published,
    drafts,
    plotGroups,
    recent,
    logs,
  ] = await Promise.all([
    prisma.submission.count(),
    prisma.submission.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.submission.count({ where: { status: "APPROVED" } }),
    prisma.submission.count({ where: { status: { in: ["MODELING", "MODEL_READY"] } } }),
    prisma.submission.count({ where: { status: "NEEDS_INFO" } }),
    prisma.submission.count({ where: { removalRequestedAt: { not: null } } }),
    prisma.house.count(),
    prisma.house.count({ where: { status: "PUBLISHED" } }),
    prisma.house.count({ where: { status: { not: "PUBLISHED" } } }),
    prisma.plot.groupBy({ by: ["status"], _count: true }),
    prisma.submission.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: submissionRowInclude }),
    prisma.adminLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { admin: { select: { name: true } } } }),
  ]);
  const plotCount = (s: string) => plotGroups.find((g) => g.status === s)?._count ?? 0;
  const dto: AdminDashboardDto = {
    submissions: { total, pending, approved, modeling, needsInfo, removalRequests },
    houses: { total: housesTotal, published, drafts },
    plots: {
      available: plotCount("AVAILABLE"),
      occupied: plotCount("OCCUPIED"),
      reserved: plotCount("RESERVED"),
      total: plotGroups.reduce((a, g) => a + g._count, 0),
    },
    recentSubmissions: recent.map(toSubmissionRow),
    recentLogs: logs.map(toLogDto),
  };
  res.json(dto);
});
