// Tracking links saved in this browser only (localStorage), so a submitter can find them again
// on the same device. Nothing here is sent anywhere.

export interface SavedTracking {
  token: string;
  submissionId: string;
  instagramUsername: string;
  createdAt: string;
}

const KEY = "dc:tracking-links";

export function savedTrackingLinks(): SavedTracking[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedTracking[]) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x?.token === "string") : [];
  } catch {
    return [];
  }
}

export function rememberTrackingLink(entry: SavedTracking) {
  try {
    const list = savedTrackingLinks().filter((x) => x.token !== entry.token);
    localStorage.setItem(KEY, JSON.stringify([entry, ...list].slice(0, 10)));
  } catch {
    // Storage disabled (private mode) — the link is still shown on screen.
  }
}

export function forgetTrackingLink(token: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(savedTrackingLinks().filter((x) => x.token !== token)));
  } catch {
    /* ignore: nothing stored */
  }
}
