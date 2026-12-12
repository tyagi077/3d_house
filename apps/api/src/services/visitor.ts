import type { Request } from "express";
import { env } from "../config/env";
import { sha256 } from "../utils/crypto";
import { clientIp } from "../utils/http";

export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Salted, day-scoped visitor fingerprint. Cannot be reversed to an IP. */
export function visitorHash(req: Request) {
  return sha256(`${env.VISITOR_HASH_SALT}|${today()}|${clientIp(req)}|${req.get("user-agent") ?? ""}`);
}
