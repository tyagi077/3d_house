import type { Request } from "express";
import { prisma, type Prisma } from "@dreamer/database";
import { clientIp } from "../utils/http";

type Db = Prisma.TransactionClient | typeof prisma;

/** Append an entry to the admin audit log. */
export async function audit(
  req: Request,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Prisma.InputJsonValue,
  db: Db = prisma,
) {
  await db.adminLog.create({
    data: {
      adminId: req.admin?.id ?? null,
      action,
      entityType,
      entityId,
      details: details ?? undefined,
      ip: clientIp(req),
    },
  });
}
