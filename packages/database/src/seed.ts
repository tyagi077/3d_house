// Seeds the initial city layout: districts, chunks, blocks and empty plots.
// It does NOT create houses — every house is a hand-made model uploaded by an admin.
// Safe to re-run: existing districts/blocks are left untouched.
//
//   pnpm db:seed

import "dotenv/config";
import type { BlockType, DistrictKind } from "@prisma/client";
import { prisma } from "./index";
import { createBlockWithPlots } from "./city-service";

const DISTRICTS: { slug: string; name: string; kind: DistrictKind; color: string; description: string }[] = [
  { slug: "downtown", name: "Burj Downtown", kind: "DOWNTOWN", color: "#2f6fde", description: "Glass towers and the city skyline." },
  { slug: "heights", name: "Dreamer Heights", kind: "RESIDENTIAL", color: "#f26b3a", description: "Tree-lined streets of community homes." },
  { slug: "gaon", name: "Gaon Village", kind: "VILLAGE", color: "#3a9d4f", description: "Bigger plots, open courtyards, village life." },
  { slug: "mela", name: "Mela Grounds", kind: "ENTERTAINMENT", color: "#e0469b", description: "The ferris wheel and evening fair." },
  { slug: "parks", name: "Parks & Landmarks", kind: "PARKS", color: "#26a269", description: "Central park, the temple and green spaces." },
];

// gridZ rows from north (-2) to south (+2); gridX columns west (-2) to east (+2).
const L: [string, BlockType][][] = [
  [["downtown", "DOWNTOWN"], ["downtown", "DOWNTOWN"], ["downtown", "DOWNTOWN"], ["downtown", "DOWNTOWN"], ["mela", "ENTERTAINMENT"]],
  [["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"], ["parks", "PARK"], ["downtown", "DOWNTOWN"], ["parks", "TEMPLE"]],
  [["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"], ["parks", "PARK"]],
  [["gaon", "VILLAGE"], ["gaon", "VILLAGE"], ["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"]],
  [["gaon", "VILLAGE"], ["gaon", "VILLAGE"], ["gaon", "VILLAGE"], ["heights", "RESIDENTIAL"], ["heights", "RESIDENTIAL"]],
];

async function main() {
  const districtIds = new Map<string, string>();
  for (const d of DISTRICTS) {
    const row = await prisma.district.upsert({
      where: { slug: d.slug },
      create: d,
      update: {},
    });
    districtIds.set(d.slug, row.id);
  }

  let created = 0;
  let seed = 1000;
  for (let row = 0; row < L.length; row++) {
    for (let col = 0; col < L[row].length; col++) {
      const [slug, type] = L[row][col];
      const gridX = col - 2;
      const gridZ = row - 2;
      seed += 7919;
      const exists = await prisma.cityBlock.findUnique({ where: { gridX_gridZ: { gridX, gridZ } } });
      if (exists) continue;
      await prisma.$transaction((tx) =>
        createBlockWithPlots(tx, {
          districtId: districtIds.get(slug)!,
          gridX,
          gridZ,
          type,
          generatePlots: true,
          seed,
        }),
      );
      created++;
    }
  }

  const [blocks, plots] = await Promise.all([prisma.cityBlock.count(), prisma.plot.count()]);
  console.log(`Seed complete: ${DISTRICTS.length} districts, ${blocks} blocks (${created} new), ${plots} plots.`);
  console.log("No houses were created — upload your Blender models from /admin/houses.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
