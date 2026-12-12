// String enums shared by the API, the database seed and the web app.
// They mirror the Prisma enums in packages/database/prisma/schema.prisma.

export const SUBMISSION_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "MODELING",
  "MODEL_READY",
  "PUBLISHED",
  "REJECTED",
  "NEEDS_INFO",
  "ON_HOLD",
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/** The happy path, in order, used for the tracking timeline. */
export const SUBMISSION_FLOW: SubmissionStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "MODELING",
  "MODEL_READY",
  "PUBLISHED",
];

export const SUBMISSION_STATUS_LABEL: Record<SubmissionStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  MODELING: "Modeling in progress",
  MODEL_READY: "Model ready",
  PUBLISHED: "Published",
  REJECTED: "Rejected",
  NEEDS_INFO: "More information required",
  ON_HOLD: "On hold",
};

export const HOUSE_TYPES = [
  "INDEPENDENT_HOUSE",
  "VILLA",
  "APARTMENT",
  "BUNGALOW",
  "ROW_HOUSE",
  "FARMHOUSE",
  "VILLAGE_HOUSE",
  "OTHER",
] as const;
export type HouseType = (typeof HOUSE_TYPES)[number];

export const HOUSE_TYPE_LABEL: Record<HouseType, string> = {
  INDEPENDENT_HOUSE: "Independent house",
  VILLA: "Villa",
  APARTMENT: "Apartment building",
  BUNGALOW: "Bungalow",
  ROW_HOUSE: "Row house",
  FARMHOUSE: "Farmhouse",
  VILLAGE_HOUSE: "Village house",
  OTHER: "Other",
};

export const HOUSE_STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED"] as const;
export type HouseStatus = (typeof HOUSE_STATUSES)[number];

export const PLOT_STATUSES = ["AVAILABLE", "RESERVED", "OCCUPIED", "DISABLED"] as const;
export type PlotStatus = (typeof PLOT_STATUSES)[number];

export const BLOCK_TYPES = [
  "RESIDENTIAL",
  "VILLAGE",
  "DOWNTOWN",
  "PARK",
  "TEMPLE",
  "ENTERTAINMENT",
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const BLOCK_TYPE_LABEL: Record<BlockType, string> = {
  RESIDENTIAL: "Residential (6 plots)",
  VILLAGE: "Village (4 large plots)",
  DOWNTOWN: "Downtown towers",
  PARK: "Park",
  TEMPLE: "Temple landmark",
  ENTERTAINMENT: "Entertainment (ferris wheel)",
};

export const DISTRICT_KINDS = [
  "DOWNTOWN",
  "RESIDENTIAL",
  "VILLAGE",
  "ENTERTAINMENT",
  "PARKS",
] as const;
export type DistrictKind = (typeof DISTRICT_KINDS)[number];

export const ADMIN_ROLES = ["OWNER", "EDITOR"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
