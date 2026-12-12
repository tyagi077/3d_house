import path from "node:path";
import { z } from "zod";
import { REPO_ROOT } from "./load-env";
import { DEFAULT_MAX_MODEL_BYTES, DEFAULT_MAX_PHOTO_BYTES } from "@dreamer/shared";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATABASE_URL: z.string().min(1),
    API_PORT: z.coerce.number().int().default(4000),
    WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    SESSION_SECRET: z.string().min(16),
    STORAGE_SIGNING_SECRET: z.string().min(16),
    VISITOR_HASH_SALT: z.string().min(8),
    ADMIN_SESSION_HOURS: z.coerce.number().positive().default(12),
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    LOCAL_STORAGE_DIR: z.string().default("./storage"),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default("auto"),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PRIVATE_BUCKET: z.string().optional(),
    S3_PUBLIC_BUCKET: z.string().optional(),
    PUBLIC_ASSET_BASE_URL: z.string().optional(),
    MAX_PHOTO_BYTES: z.coerce.number().int().positive().default(DEFAULT_MAX_PHOTO_BYTES),
    MAX_MODEL_BYTES: z.coerce.number().int().positive().default(DEFAULT_MAX_MODEL_BYTES),
  })
  .superRefine((v, ctx) => {
    if (v.STORAGE_DRIVER === "s3") {
      for (const k of [
        "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY",
        "S3_PRIVATE_BUCKET",
        "S3_PUBLIC_BUCKET",
        "PUBLIC_ASSET_BASE_URL",
      ] as const) {
        if (!v[k]) ctx.addIssue({ code: "custom", path: [k], message: `${k} is required when STORAGE_DRIVER=s3` });
      }
    }
    if (v.NODE_ENV === "production") {
      if (v.STORAGE_DRIVER === "local") {
        ctx.addIssue({ code: "custom", path: ["STORAGE_DRIVER"], message: "Use STORAGE_DRIVER=s3 in production" });
      }
      for (const k of ["SESSION_SECRET", "STORAGE_SIGNING_SECRET", "VISITOR_HASH_SALT"] as const) {
        if (v[k].startsWith("change-me")) {
          ctx.addIssue({ code: "custom", path: [k], message: `${k} must be set to a real secret in production` });
        }
      }
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  console.error("Copy .env.example to .env in the repository root and fill it in.");
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === "production",
  localStorageDir: path.resolve(REPO_ROOT, parsed.data.LOCAL_STORAGE_DIR),
};
