// Response shapes of the public and admin APIs.

import type {
  BlockType,
  DistrictKind,
  HouseStatus,
  HouseType,
  PlotStatus,
  SubmissionStatus,
} from "./enums";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ModelBounds {
  min: [number, number, number];
  max: [number, number, number];
}

export interface PublicDistrict {
  id: string;
  slug: string;
  name: string;
  kind: DistrictKind;
  color: string;
  description: string | null;
  publishedHouses: number;
  availablePlots: number;
}

export interface PublicPlot {
  id: string;
  code: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number;
  status: PlotStatus;
  /** Public house code when a published house stands here. */
  houseId: string | null;
}

export interface PublicBlock {
  id: string;
  code: string;
  districtSlug: string;
  gridX: number;
  gridZ: number;
  type: BlockType;
  seed: number;
  chunkId: string;
  plots: PublicPlot[];
}

export interface PublicChunkSummary {
  id: string;
  chunkX: number;
  chunkZ: number;
  houseCount: number;
}

export interface CityLayout {
  districts: PublicDistrict[];
  blocks: PublicBlock[];
  chunks: PublicChunkSummary[];
}

export interface PublicHouse {
  /** Public code, e.g. DREAM-0001 */
  id: string;
  houseName: string;
  instagramUsername: string;
  modelUrl: string;
  modelFileSize: number | null;
  district: { slug: string; name: string; color: string } | null;
  plotCode: string | null;
  chunkId: string | null;
  position: Vec3;
  rotationY: number;
  scale: number;
  /** Model-space bounds (before scale/rotation) from validation. */
  bounds: ModelBounds | null;
  publishedAt: string | null;
}

export interface ChunkPayload {
  id: string;
  chunkX: number;
  chunkZ: number;
  houses: PublicHouse[];
}

export interface PublicStats {
  publishedHouses: number;
  /** Approved submissions whose house is being modeled. */
  housesInProgress: number;
  districts: number;
  availablePlots: number;
  explorers: number | null;
}

export interface SubmissionStatusEventDto {
  status: SubmissionStatus;
  message: string | null;
  createdAt: string;
}

export interface SubmissionTrackingDto {
  submissionId: string;
  instagramUsername: string;
  houseName: string;
  status: SubmissionStatus;
  statusMessage: string | null;
  createdAt: string;
  updatedAt: string;
  photoCount: number;
  removalRequestedAt: string | null;
  events: SubmissionStatusEventDto[];
  house: { id: string; status: HouseStatus } | null;
}

export interface CreatedSubmissionDto {
  submissionId: string;
  instagramUsername: string;
  status: SubmissionStatus;
  createdAt: string;
  trackingToken: string;
}

export interface UploadSlot {
  key: string;
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

export interface ModelValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  fileSize: number;
  meshCount: number;
  primitiveCount: number;
  triangleCount: number;
  materialCount: number;
  textureCount: number;
  imageCount: number;
  extensionsUsed: string[];
  bounds: ModelBounds | null;
  size: [number, number, number] | null;
  checkedAt: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

// ── Admin DTOs ───────────────────────────────────────────────

export interface AdminMe {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AdminDashboardDto {
  submissions: {
    total: number;
    pending: number;
    approved: number;
    modeling: number;
    needsInfo: number;
    removalRequests: number;
  };
  houses: { total: number; published: number; drafts: number };
  plots: { available: number; occupied: number; reserved: number; total: number };
  recentSubmissions: AdminSubmissionRow[];
  recentLogs: AdminLogDto[];
}

export interface AdminSubmissionRow {
  id: string;
  code: string;
  instagramUsername: string;
  houseName: string;
  houseType: HouseType;
  status: SubmissionStatus;
  photoCount: number;
  createdAt: string;
  removalRequested: boolean;
  houseId: string | null;
}

export interface AdminPhotoDto {
  id: string;
  url: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AdminNoteDto {
  id: string;
  body: string;
  adminName: string;
  createdAt: string;
}

export interface AdminSubmissionDetail extends AdminSubmissionRow {
  floorCount: number;
  cityOrVillage: string;
  architecturalDetails: string | null;
  preferredNeighborhood: string | null;
  instructions: string | null;
  permissionAccepted: boolean;
  statusMessage: string | null;
  removalRequestedAt: string | null;
  photos: AdminPhotoDto[];
  notes: AdminNoteDto[];
  events: SubmissionStatusEventDto[];
  house: AdminHouseSummary | null;
}

export interface AdminHouseSummary {
  id: string; // internal id
  code: string; // DREAM-0001
  houseName: string;
  instagramUsername: string;
  status: HouseStatus;
}

export interface AdminPlotDto {
  id: string;
  code: string;
  blockId: string;
  blockCode: string;
  districtId: string;
  districtName: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number;
  status: PlotStatus;
  house: AdminHouseSummary | null;
}

export interface AdminHouseDto extends AdminHouseSummary {
  submissionId: string | null;
  submissionCode: string | null;
  hasModel: boolean;
  modelPreviewUrl: string | null;
  publicModelUrl: string | null;
  modelFileSize: number | null;
  modelVersion: number;
  modelValidation: ModelValidationReport | null;
  plot: AdminPlotDto | null;
  offsetX: number;
  offsetZ: number;
  rotationOffset: number;
  position: Vec3;
  rotationY: number;
  scale: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDistrictDto {
  id: string;
  slug: string;
  name: string;
  kind: DistrictKind;
  color: string;
  description: string | null;
  blockCount: number;
  plotCount: number;
}

export interface AdminBlockDto {
  id: string;
  code: string;
  districtId: string;
  districtName: string;
  districtColor: string;
  gridX: number;
  gridZ: number;
  type: BlockType;
  seed: number;
  plotCount: number;
  occupiedCount: number;
}

export interface AdminLogDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  adminName: string | null;
  details: unknown;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
