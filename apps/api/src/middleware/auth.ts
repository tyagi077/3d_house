import type { NextFunction, Request, Response } from "express";
import { prisma, type Admin } from "@dreamer/database";
import { env } from "../config/env";
import { sha256, TOKEN_RE } from "../utils/crypto";
import { HttpError } from "../utils/http";

export const ADMIN_COOKIE = "dc_admin";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: Pick<Admin, "id" | "email" | "name" | "role">;
      adminSessionId?: string;
    }
  }
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: env.ADMIN_SESSION_HOURS * 3600 * 1000,
  };
}

/** Rejects the request unless it carries a valid, unexpired admin session. */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (typeof token !== "string" || !TOKEN_RE.test(token)) {
    throw new HttpError(401, "UNAUTHENTICATED", "Admin login required");
  }
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: { admin: { select: { id: true, email: true, name: true, role: true, disabled: true } } },
  });
  if (!session || session.expiresAt < new Date() || session.admin.disabled) {
    throw new HttpError(401, "UNAUTHENTICATED", "Session expired — please log in again");
  }
  const { disabled: _d, ...admin } = session.admin;
  req.admin = admin;
  req.adminSessionId = session.id;
  next();
}

/**
 * CSRF defence for cookie-authenticated mutations: require a custom header
 * (cannot be sent cross-site without a CORS preflight we never grant) and, when
 * present, an Origin that matches the web app.
 */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  if (req.get("x-requested-with") !== "dreamer-city") {
    throw new HttpError(403, "CSRF", "Missing request header");
  }
  const origin = req.get("origin");
  if (origin && origin !== env.WEB_ORIGIN && !isSameHost(origin, req)) {
    throw new HttpError(403, "CSRF", "Cross-site request blocked");
  }
  next();
}

function isSameHost(origin: string, req: Request) {
  try {
    return new URL(origin).host === req.get("host");
  } catch {
    return false;
  }
}
