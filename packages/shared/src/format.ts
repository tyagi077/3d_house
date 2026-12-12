// Public identifiers. The database stores an auto-incrementing number; the
// public code is derived from it so it can never drift out of sync.

export function houseCode(number: number) {
  return `DREAM-${String(number).padStart(4, "0")}`;
}

export function parseHouseCode(code: string): number | null {
  const m = /^DREAM-(\d{1,9})$/i.exec(code.trim());
  return m ? Number(m[1]) : null;
}

export function submissionCode(number: number) {
  return `SUB-${String(number).padStart(5, "0")}`;
}

export function parseSubmissionCode(code: string): number | null {
  const m = /^SUB-(\d{1,9})$/i.exec(code.trim());
  return m ? Number(m[1]) : null;
}

export function blockCode(number: number) {
  return `B-${String(number).padStart(3, "0")}`;
}

/** Normalise an Instagram handle: strip "@", URL prefixes, whitespace; lowercase. */
export function normalizeInstagram(input: string) {
  let v = input.trim();
  v = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  v = v.replace(/[/?#].*$/, "");
  v = v.replace(/^@+/, "");
  return v.toLowerCase();
}

export const INSTAGRAM_RE = /^(?!.*\.\.)(?!\.)(?!.*\.$)[a-z0-9._]{1,30}$/;

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
