// House placement and publishing rules.

import { prisma, type House, type Plot, type Prisma } from "@dreamer/database";
import {
  footprintFitsPlot,
  houseCode,
  plotLocalToWorld,
  type ModelValidationReport,
} from "@dreamer/shared";
import { HttpError } from "../utils/http";
import { randomToken } from "../utils/crypto";
import { storage } from "./storage";

type Tx = Prisma.TransactionClient;

/** Derive the world transform from plot + plot-local offsets. */
export function derivedTransform(
  plot: Pick<Plot, "x" | "y" | "z" | "rotationY" | "districtId"> | null,
  h: Pick<House, "offsetX" | "offsetZ" | "rotationOffset">,
) {
  if (!plot) return { positionX: 0, positionZ: 0, rotationY: h.rotationOffset, districtId: null };
  const w = plotLocalToWorld(plot, h.offsetX, h.offsetZ);
  return { positionX: w.x, positionZ: w.z, rotationY: plot.rotationY + h.rotationOffset, districtId: plot.districtId };
}

/**
 * Move a house to another plot (or off any plot) inside a transaction.
 * The conditional updateMany makes concurrent reservations of the same plot
 * fail cleanly; House.plotId @unique is the last line of defence.
 */
export async function reassignPlot(tx: Tx, house: Pick<House, "id" | "plotId" | "status">, plotId: string | null) {
  if (house.plotId === plotId) return;
  if (house.plotId) {
    await tx.plot.update({ where: { id: house.plotId }, data: { status: "AVAILABLE" } });
  }
  if (plotId) {
    const res = await tx.plot.updateMany({
      where: { id: plotId, status: "AVAILABLE", house: null },
      data: { status: house.status === "PUBLISHED" ? "OCCUPIED" : "RESERVED" },
    });
    if (res.count !== 1) {
      throw new HttpError(409, "PLOT_UNAVAILABLE", "That plot is no longer available. Pick another one.");
    }
  }
}

/** Footprint of the scaled, rotated model in plot-local space. */
export function modelFootprint(validation: ModelValidationReport | null, scale: number, rotationOffset: number) {
  if (!validation?.bounds) return null;
  const { min, max } = validation.bounds;
  const c = Math.cos(rotationOffset);
  const s = Math.sin(rotationOffset);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const x of [min[0], max[0]])
    for (const z of [min[2], max[2]]) {
      const rx = (x * c + z * s) * scale;
      const rz = (-x * s + z * c) * scale;
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz); maxZ = Math.max(maxZ, rz);
    }
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ };
}

export function publishProblems(
  house: House & { plot: Plot | null },
): string[] {
  const problems: string[] = [];
  const validation = house.modelValidation as ModelValidationReport | null;
  if (!house.modelKey) problems.push("Upload the house model (.glb) first.");
  else if (!validation?.ok) problems.push("The model failed validation — fix the errors and re-upload.");
  if (!house.plot) problems.push("Assign a plot.");
  else if (house.plot.status === "DISABLED") problems.push("The assigned plot is disabled.");
  if (house.plot && validation) {
    const fp = modelFootprint(validation, house.scale, house.rotationOffset);
    if (fp) {
      const cx = (fp.minX + fp.maxX) / 2 + house.offsetX;
      const cz = (fp.minZ + fp.maxZ) / 2 + house.offsetZ;
      if (!footprintFitsPlot(house.plot, { width: fp.width, depth: fp.depth }, cx, cz)) {
        problems.push(
          `The model footprint (${fp.width.toFixed(1)} × ${fp.depth.toFixed(1)} m after scale) does not fit plot ${house.plot.code} (${house.plot.width} × ${house.plot.depth} m). Reduce scale, adjust offset/rotation or choose a larger plot.`,
        );
      }
    }
  }
  return problems;
}

/** Copy the draft model into the public bucket under a fresh, versioned key. */
export async function publishModelFile(house: Pick<House, "number" | "modelKey" | "modelVersion">) {
  if (!house.modelKey) throw new HttpError(400, "NO_MODEL", "No model uploaded");
  const key = `models/${houseCode(house.number)}/v${house.modelVersion}-${randomToken(6)}.glb`;
  await storage.copy({ bucket: "private", key: house.modelKey }, { bucket: "public", key }, "model/gltf-binary");
  return key;
}

export async function deletePublicModel(key: string | null | undefined) {
  if (!key) return;
  try {
    await storage.delete("public", key);
  } catch (e) {
    console.warn("[storage] could not delete public model", key, e);
  }
}

export async function loadHouseForUpdate(id: string) {
  const h = await prisma.house.findUnique({ where: { id }, include: { plot: true } });
  if (!h) throw new HttpError(404, "NOT_FOUND", "House not found");
  return h;
}
