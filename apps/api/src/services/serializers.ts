// Database rows → API DTOs. Public serializers deliberately omit anything
// private (submission photos, notes, draft model keys, owner ids).

import type {
  AdminHouseDto,
  AdminHouseSummary,
  AdminPlotDto,
  ModelBounds,
  ModelValidationReport,
  PublicHouse,
} from "@dreamer/shared";
import { houseCode, submissionCode } from "@dreamer/shared";
import type { CityBlock, District, House, Plot, Submission } from "@dreamer/database";
import { storage } from "./storage";
import { iso } from "../utils/http";

export const publicHouseInclude = {
  district: true,
  plot: { include: { block: { select: { chunkId: true } } } },
} as const;

type PublicHouseRow = House & {
  district: District | null;
  plot: (Plot & { block: Pick<CityBlock, "chunkId"> }) | null;
};

export function toPublicHouse(h: PublicHouseRow): PublicHouse {
  const validation = h.modelValidation as ModelValidationReport | null;
  return {
    id: houseCode(h.number),
    houseName: h.houseName,
    instagramUsername: h.instagramUsername,
    modelUrl: h.publicModelKey ? storage.publicUrl(h.publicModelKey) : "",
    modelFileSize: h.modelFileSize,
    district: h.district ? { slug: h.district.slug, name: h.district.name, color: h.district.color } : null,
    plotCode: h.plot?.code ?? null,
    chunkId: h.plot?.block.chunkId ?? null,
    position: { x: h.positionX, y: h.positionY, z: h.positionZ },
    rotationY: h.rotationY,
    scale: h.scale,
    bounds: (validation?.bounds as ModelBounds | null) ?? null,
    publishedAt: iso(h.publishedAt),
  };
}

export function toHouseSummary(h: Pick<House, "id" | "number" | "houseName" | "instagramUsername" | "status">): AdminHouseSummary {
  return {
    id: h.id,
    code: houseCode(h.number),
    houseName: h.houseName,
    instagramUsername: h.instagramUsername,
    status: h.status,
  };
}

type AdminPlotRow = Plot & {
  block: Pick<CityBlock, "number">;
  district: Pick<District, "name">;
  house: Pick<House, "id" | "number" | "houseName" | "instagramUsername" | "status"> | null;
};

export const adminPlotInclude = {
  block: { select: { number: true } },
  district: { select: { name: true } },
  house: { select: { id: true, number: true, houseName: true, instagramUsername: true, status: true } },
} as const;

export function toAdminPlot(p: AdminPlotRow): AdminPlotDto {
  return {
    id: p.id,
    code: p.code,
    blockId: p.blockId,
    blockCode: `B-${String(p.block.number).padStart(3, "0")}`,
    districtId: p.districtId,
    districtName: p.district.name,
    x: p.x,
    y: p.y,
    z: p.z,
    width: p.width,
    depth: p.depth,
    rotationY: p.rotationY,
    status: p.status,
    house: p.house ? toHouseSummary(p.house) : null,
  };
}

export const adminHouseInclude = {
  submission: { select: { number: true } },
  plot: { include: adminPlotInclude },
} as const;

type AdminHouseRow = House & {
  submission: Pick<Submission, "number"> | null;
  plot: AdminPlotRow | null;
};

export function toAdminHouse(h: AdminHouseRow): AdminHouseDto {
  return {
    ...toHouseSummary(h),
    submissionId: h.submissionId,
    submissionCode: h.submission ? submissionCode(h.submission.number) : null,
    hasModel: Boolean(h.modelKey),
    modelPreviewUrl: h.modelKey ? `/api/admin/houses/${h.id}/model?v=${h.modelVersion}` : null,
    publicModelUrl: h.publicModelKey ? storage.publicUrl(h.publicModelKey) : null,
    modelFileSize: h.modelFileSize,
    modelVersion: h.modelVersion,
    modelValidation: (h.modelValidation as ModelValidationReport | null) ?? null,
    plot: h.plot ? toAdminPlot(h.plot) : null,
    offsetX: h.offsetX,
    offsetZ: h.offsetZ,
    rotationOffset: h.rotationOffset,
    position: { x: h.positionX, y: h.positionY, z: h.positionZ },
    rotationY: h.rotationY,
    scale: h.scale,
    publishedAt: iso(h.publishedAt),
    createdAt: h.createdAt.toISOString(),
    updatedAt: h.updatedAt.toISOString(),
  };
}
