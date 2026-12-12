export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const YOUTUBE_URL = process.env.NEXT_PUBLIC_YOUTUBE_URL ?? "";
export const INSTAGRAM_URL = process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "";
/** Development-only test houses on empty plots. Never used for real houses. */
export const DEV_PLACEHOLDERS = process.env.NEXT_PUBLIC_DEV_PLACEHOLDER_HOUSES === "true";
