import { defineConfig } from "tsup";

// Workspace packages ship TypeScript source, so they are bundled into the API build.
// @prisma/client stays external (it loads the generated client + query engine at runtime).
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: ["@dreamer/shared", "@dreamer/database"],
  external: ["@prisma/client"],
});
