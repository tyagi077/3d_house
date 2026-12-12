import { PrismaClient } from "@prisma/client";

export * from "@prisma/client";
export * from "./password";
export * from "./city-service";

const globalForPrisma = globalThis as unknown as { __dreamerPrisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.__dreamerPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.__dreamerPrisma = prisma;
