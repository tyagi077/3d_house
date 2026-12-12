// Request validation schemas — used by the API (authoritative) and by the web
// forms (for instant feedback). Never trust the client-side check alone.

import { z } from "zod";
import {
  BLOCK_TYPES,
  DISTRICT_KINDS,
  HOUSE_TYPES,
  SUBMISSION_STATUSES,
  PLOT_STATUSES,
} from "./enums";
import { INSTAGRAM_RE, normalizeInstagram } from "./format";

export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 5;
export const DEFAULT_MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_MODEL_BYTES = 50 * 1024 * 1024;

export const instagramSchema = z
  .string()
  .min(1, "Instagram username is required")
  .max(80)
  .transform(normalizeInstagram)
  .refine((v) => INSTAGRAM_RE.test(v), {
    message: "Enter a valid Instagram username (letters, numbers, . and _)",
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Fields of the public submission form (photos are handled separately). */
export const submissionDetailsSchema = z.object({
  instagramUsername: instagramSchema,
  houseName: z.string().trim().min(2, "Give your house a name").max(60),
  houseType: z.enum(HOUSE_TYPES),
  floorCount: z.coerce.number().int().min(1, "At least 1 floor").max(60),
  cityOrVillage: z.string().trim().min(2, "Enter your city or village").max(80),
  architecturalDetails: optionalText(1500),
  preferredNeighborhood: optionalText(80),
  instructions: optionalText(1500),
  permissionAccepted: z.literal(true, {
    errorMap: () => ({ message: "Permission is required to recreate and display your house" }),
  }),
});
export type SubmissionDetailsInput = z.input<typeof submissionDetailsSchema>;

export const photoUploadRequestSchema = z.object({
  files: z
    .array(
      z.object({
        contentType: z.enum(PHOTO_MIME_TYPES),
        size: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(MAX_PHOTOS),
});

export const createSubmissionSchema = submissionDetailsSchema.extend({
  uploadId: z.string().regex(/^[a-zA-Z0-9_-]{16,64}$/),
  photoKeys: z.array(z.string().min(1).max(300)).min(MIN_PHOTOS).max(MAX_PHOTOS),
});

export const addSubmissionPhotosSchema = z.object({
  uploadId: z.string().regex(/^[a-zA-Z0-9_-]{16,64}$/),
  photoKeys: z.array(z.string().min(1).max(300)).min(1).max(MAX_PHOTOS),
});

// ── Admin ─────────────────────────────────────────────────────

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const submissionStatusUpdateSchema = z.object({
  status: z.enum(SUBMISSION_STATUSES),
  /** Shown to the submitter on their tracking page. */
  publicMessage: optionalText(600),
});

export const submissionNoteSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const createHouseSchema = z.object({
  submissionId: z.string().min(1).optional(),
  houseName: z.string().trim().min(2).max(60),
  instagramUsername: instagramSchema,
});

export const updateHouseSchema = z
  .object({
    houseName: z.string().trim().min(2).max(60),
    instagramUsername: instagramSchema,
    /** null removes the house from its plot. */
    plotId: z.string().min(1).nullable(),
    offsetX: z.number().min(-50).max(50),
    offsetZ: z.number().min(-50).max(50),
    positionY: z.number().min(-10).max(20),
    /** Rotation relative to the plot's street-facing direction. */
    rotationOffset: z.number().min(-Math.PI * 4).max(Math.PI * 4),
    scale: z.number().min(0.01).max(100),
  })
  .partial();

export const attachModelSchema = z.object({
  key: z.string().min(1).max(300),
});

export const modelUploadRequestSchema = z.object({
  houseId: z.string().min(1),
  size: z.number().int().positive(),
  fileName: z.string().max(200).optional(),
});

export const adminPhotoUploadRequestSchema = z.object({
  submissionId: z.string().min(1),
  contentType: z.enum(PHOTO_MIME_TYPES),
  size: z.number().int().positive(),
});

export const districtSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and dashes"),
  kind: z.enum(DISTRICT_KINDS),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  description: optionalText(400),
});

export const createBlockSchema = z.object({
  districtId: z.string().min(1),
  gridX: z.number().int().min(-200).max(200),
  gridZ: z.number().int().min(-200).max(200),
  type: z.enum(BLOCK_TYPES),
  generatePlots: z.boolean().default(true),
});

export const createPlotSchema = z.object({
  blockId: z.string().min(1),
  localX: z.number().min(-30).max(30),
  localZ: z.number().min(-30).max(30),
  width: z.number().min(4).max(46),
  depth: z.number().min(4).max(46),
  rotationY: z.number().min(-Math.PI * 2).max(Math.PI * 2),
});

export const updatePlotSchema = z
  .object({
    status: z.enum(PLOT_STATUSES).refine((s) => s === "AVAILABLE" || s === "DISABLED", {
      message: "Only AVAILABLE or DISABLED can be set directly; occupancy follows house assignment",
    }),
    width: z.number().min(4).max(46),
    depth: z.number().min(4).max(46),
    rotationY: z.number().min(-Math.PI * 2).max(Math.PI * 2),
  })
  .partial();

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(80),
});
