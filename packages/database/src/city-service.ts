// City construction helpers shared by the seed script and the admin API.

import type { BlockType, Prisma } from "@prisma/client";
import {
  blockCenter,
  blockHasPlots,
  chunkCoordsForCell,
  chunkIdFor,
  plotTemplatesFor,
} from "@dreamer/shared";

type Tx = Prisma.TransactionClient;

export async function nextPlotNumber(tx: Tx, districtSlug: string) {
  const existing = await tx.plot.findMany({
    where: { code: { startsWith: `${districtSlug}-` } },
    select: { code: true },
  });
  let max = 0;
  for (const { code } of existing) {
    const n = Number(code.slice(districtSlug.length + 1));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max + 1;
}

export function plotCodeFor(slug: string, n: number) {
  return `${slug}-${String(n).padStart(3, "0")}`;
}

export async function ensureChunk(tx: Tx, gridX: number, gridZ: number) {
  const { chunkX, chunkZ } = chunkCoordsForCell(gridX, gridZ);
  const id = chunkIdFor(chunkX, chunkZ);
  await tx.cityChunk.upsert({
    where: { id },
    create: { id, chunkX, chunkZ },
    update: {},
  });
  return id;
}

export interface CreateBlockArgs {
  districtId: string;
  gridX: number;
  gridZ: number;
  type: BlockType;
  generatePlots: boolean;
  seed?: number;
}

/** Create a block (and its chunk if new). Generates the default plots when asked. */
export async function createBlockWithPlots(tx: Tx, args: CreateBlockArgs) {
  const district = await tx.district.findUniqueOrThrow({ where: { id: args.districtId } });
  const chunkId = await ensureChunk(tx, args.gridX, args.gridZ);
  const block = await tx.cityBlock.create({
    data: {
      districtId: district.id,
      chunkId,
      gridX: args.gridX,
      gridZ: args.gridZ,
      type: args.type,
      seed: args.seed ?? Math.floor(Math.random() * 2_000_000_000),
    },
  });

  if (args.generatePlots && blockHasPlots(args.type)) {
    const center = blockCenter(args.gridX, args.gridZ);
    let n = await nextPlotNumber(tx, district.slug);
    for (const t of plotTemplatesFor(args.type)) {
      await tx.plot.create({
        data: {
          code: plotCodeFor(district.slug, n++),
          districtId: district.id,
          blockId: block.id,
          x: center.x + t.localX,
          y: 0,
          z: center.z + t.localZ,
          width: t.width,
          depth: t.depth,
          rotationY: t.rotationY,
        },
      });
    }
  }
  return block;
}
