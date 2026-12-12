// Create or reset an admin account.
//
//   pnpm admin:create --email you@example.com --name "Your Name" [--password ...] [--role OWNER]
//
// If --password is omitted, DEV_ADMIN_PASSWORD is used; if that is empty a
// strong random password is generated and printed once.

import "dotenv/config";
import { randomBytes } from "node:crypto";
import type { AdminRole } from "@prisma/client";
import { prisma } from "./index";
import { hashPassword } from "./password";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = (arg("email") ?? process.env.DEV_ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Provide --email (or DEV_ADMIN_EMAIL in .env)");
  }
  const name = arg("name") ?? "Dreamer Admin";
  const role = ((arg("role") ?? "OWNER").toUpperCase() as AdminRole);
  if (role !== "OWNER" && role !== "EDITOR") throw new Error("--role must be OWNER or EDITOR");

  let password = arg("password") ?? process.env.DEV_ADMIN_PASSWORD ?? "";
  let generated = false;
  if (!password) {
    password = randomBytes(12).toString("base64url");
    generated = true;
  }
  if (password.length < 10) throw new Error("Password must be at least 10 characters");

  const passwordHash = await hashPassword(password);
  const admin = await prisma.admin.upsert({
    where: { email },
    create: { email, name, role, passwordHash },
    update: { passwordHash, role, disabled: false },
  });
  // Changing the password ends existing sessions.
  await prisma.adminSession.deleteMany({ where: { adminId: admin.id } });

  console.log(`Admin ready: ${admin.email} (${admin.role})`);
  if (generated) {
    console.log(`Generated password (shown once, store it in your password manager): ${password}`);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
