import express, { Router, type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { prisma } from "@dreamer/database";
import { env } from "./config/env";
import { apiLimiter } from "./middleware/rate-limit";
import { requireAdmin, requireCsrfHeader } from "./middleware/auth";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { storageRouter } from "./routes/storage";
import { cityRouter } from "./routes/public/city";
import { housesRouter } from "./routes/public/houses";
import { submissionsRouter } from "./routes/public/submissions";
import { statsRouter } from "./routes/public/stats";
import { adminAuthRouter } from "./routes/admin/auth";
import { adminDashboardRouter } from "./routes/admin/dashboard";
import { adminSubmissionsRouter } from "./routes/admin/submissions";
import { adminPhotosRouter, adminUploadsRouter } from "./routes/admin/uploads";
import { adminHousesRouter } from "./routes/admin/houses";
import { adminCityRouter } from "./routes/admin/city";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY);

  app.use(
    helmet({
      // The API serves JSON and model files only.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  // Minimal CORS for direct API access from the web origin (the web app
  // normally proxies /api so requests are same-origin).
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.get("origin");
    if (origin && origin === env.WEB_ORIGIN) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Access-Control-Allow-Credentials", "true");
      res.set("Vary", "Origin");
      if (req.method === "OPTIONS") {
        res.set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE");
        res.set("Access-Control-Allow-Headers", "Content-Type,X-Requested-With");
        res.set("Access-Control-Max-Age", "600");
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.get("/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, storage: env.STORAGE_DRIVER });
  });

  const api = Router();
  // Raw upload stream must be mounted before the JSON body parser.
  if (env.STORAGE_DRIVER === "local") api.use("/storage", storageRouter);

  api.use(express.json({ limit: "100kb" }));
  api.use(cookieParser());
  api.use(apiLimiter);

  api.use("/city", cityRouter);
  api.use("/houses", housesRouter);
  api.use("/submissions", submissionsRouter);
  api.use("/stats", statsRouter);

  api.use("/admin/auth", adminAuthRouter);
  const admin = Router();
  admin.use(requireAdmin, requireCsrfHeader);
  admin.use("/dashboard", adminDashboardRouter);
  admin.use("/submissions", adminSubmissionsRouter);
  admin.use("/uploads", adminUploadsRouter);
  admin.use("/photos", adminPhotosRouter);
  admin.use("/houses", adminHousesRouter);
  admin.use("/", adminCityRouter);
  api.use("/admin", admin);

  app.use("/api", api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
