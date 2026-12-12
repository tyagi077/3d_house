// Server-side (RSC) fetches straight to the API's internal URL.
import "server-only";

const API = (process.env.API_INTERNAL_URL ?? "http://localhost:4000").replace(/\/$/, "");

export class ServerApiUnavailable extends Error {}

/** Returns null for 404. Throws ServerApiUnavailable when the API is down. */
export async function serverGet<T>(path: string, revalidate = 15): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { next: { revalidate }, headers: { Accept: "application/json" } });
  } catch {
    throw new ServerApiUnavailable("API unreachable");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new ServerApiUnavailable(`API responded ${res.status}`);
  return (await res.json()) as T;
}

/** Like serverGet but never throws — for optional homepage sections. */
export async function serverGetSafe<T>(path: string, revalidate = 15): Promise<{ data: T | null; error: boolean }> {
  try {
    return { data: await serverGet<T>(path, revalidate), error: false };
  } catch {
    return { data: null, error: true };
  }
}
