// Loads the repository-root .env before anything reads process.env.
// Must be the first import of server.ts.

import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

function findRoot(start: string) {
  let dir = start;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return start;
}

export const REPO_ROOT = findRoot(process.cwd());
dotenv.config({ path: path.join(REPO_ROOT, ".env") });
