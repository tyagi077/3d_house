import { Router } from "express";
import { DUMMY_HASH, prisma, verifyPassword } from "@dreamer/database";
import { adminLoginSchema, type AdminMe } from "@dreamer/shared";
import { env } from "../../config/env";
import { ADMIN_COOKIE, adminCookieOptions, requireAdmin, requireCsrfHeader } from "../../middleware/auth";
import { loginLimiter } from "../../middleware/rate-limit";
import { clientIp, HttpError, parse } from "../../utils/http";
import { randomToken, sha256 } from "../../utils/crypto";
import { audit } from "../../services/audit";

export const adminAuthRouter = Router();

adminAuthRouter.post("/login", loginLimiter, requireCsrfHeader, async (req, res) => {
  const { email, password } = parse(adminLoginSchema, req.body);
  const admin = await prisma.admin.findUnique({ where: { email } });
  // Always run a hash comparison so response time doesn't reveal valid emails.
  const ok = await verifyPassword(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !ok || admin.disabled) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }

  const token = randomToken(32);
  await prisma.$transaction([
    prisma.adminSession.deleteMany({ where: { adminId: admin.id, expiresAt: { lt: new Date() } } }),
    prisma.adminSession.create({
      data: {
        tokenHash: sha256(token),
        adminId: admin.id,
        ip: clientIp(req),
        userAgent: req.get("user-agent")?.slice(0, 300),
        expiresAt: new Date(Date.now() + env.ADMIN_SESSION_HOURS * 3600_000),
      },
    }),
    prisma.admin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } }),
  ]);
  req.admin = { id: admin.id, email: admin.email, name: admin.name, role: admin.role };
  await audit(req, "auth.login", "Admin", admin.id);

  res.cookie(ADMIN_COOKIE, token, adminCookieOptions());
  const me: AdminMe = { id: admin.id, email: admin.email, name: admin.name, role: admin.role };
  res.json({ admin: me });
});

adminAuthRouter.post("/logout", requireCsrfHeader, async (req, res) => {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (typeof token === "string") {
    await prisma.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
  }
  res.clearCookie(ADMIN_COOKIE, { ...adminCookieOptions(), maxAge: undefined });
  res.json({ ok: true });
});

adminAuthRouter.get("/me", requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});
