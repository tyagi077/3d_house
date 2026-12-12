import type { Request } from "express";
import { z, type ZodTypeAny } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = "Resource") => new HttpError(404, "NOT_FOUND", `${what} not found`);

/** Parse and validate with zod; throws a 400 HttpError on failure. */
export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      r.error.issues[0]?.message ?? "Invalid request",
      r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return r.data;
}

export function param(req: Request, name: string): string {
  const v = req.params[name];
  if (typeof v !== "string" || v.length === 0 || v.length > 200) {
    throw new HttpError(400, "BAD_PARAM", `Invalid ${name}`);
  }
  return v;
}

export function clientIp(req: Request) {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

export function iso(d: Date | null | undefined) {
  return d ? d.toISOString() : null;
}
