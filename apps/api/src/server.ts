import "./config/load-env";
import { env } from "./config/env";
import { prisma } from "@dreamer/database";
import { createApp } from "./app";

const app = createApp();
const server = app.listen(env.API_PORT, () => {
  console.log(`[api] Dreamer City API on http://localhost:${env.API_PORT} (storage: ${env.STORAGE_DRIVER})`);
});

// Housekeeping: drop expired admin sessions every hour.
const sweep = setInterval(() => {
  prisma.adminSession
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch((e) => console.warn("[api] session sweep failed:", e instanceof Error ? e.message : e));
}, 3600_000);
sweep.unref();

function shutdown() {
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
