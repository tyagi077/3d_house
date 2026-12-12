"use client";

// Decides which chunks are near the point of interest, fetches their house
// lists on demand and registers house collision boxes. Houses in far chunks
// are not loaded at all.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { chunkBounds, type ChunkPayload, type PublicHouse } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { api } from "@/lib/api";
import { addBox, removeByPrefix, rotatedRectBox } from "../physics/colliders";

const RADIUS = { high: 210, low: 140 };
const KEEP_EXTRA = 50; // hysteresis so chunks don't flicker at the edge
const RETRY_MS = 15_000;

export function registerHouseCollider(h: PublicHouse) {
  removeByPrefix(`house:${h.id}`);
  if (!h.bounds) return;
  const { min, max } = h.bounds;
  const s = h.scale;
  const cxL = ((min[0] + max[0]) / 2) * s;
  const czL = ((min[2] + max[2]) / 2) * s;
  const c = Math.cos(h.rotationY);
  const sn = Math.sin(h.rotationY);
  const cx = h.position.x + cxL * c + czL * sn;
  const cz = h.position.z - cxL * sn + czL * c;
  // Slightly inset so porches/eaves don't block the pavement.
  addBox(
    rotatedRectBox(
      `house:${h.id}`,
      cx,
      cz,
      Math.max(0.5, ((max[0] - min[0]) / 2) * s - 0.4),
      Math.max(0.5, ((max[2] - min[2]) / 2) * s - 0.4),
      h.rotationY,
      max[1] * s,
    ),
  );
}

export async function loadChunk(id: string) {
  const store = useGame.getState();
  if (store.chunks[id]?.status === "loading" || store.chunks[id]?.status === "loaded") return;
  store.setChunkLoading(id);
  try {
    const payload = await api<ChunkPayload>(`/api/city/chunks/${encodeURIComponent(id)}`);
    for (const h of payload.houses) registerHouseCollider(h);
    useGame.getState().setChunkLoaded(payload);
  } catch (e) {
    console.warn(`[dreamer-city] chunk ${id} failed`, e);
    useGame.getState().setChunkError(id);
  }
}

export function ChunkStreamer({ focus }: { focus: () => { x: number; z: number } }) {
  const acc = useRef(1);
  const failedAt = useRef<Record<string, number>>({});

  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.5) return;
    acc.current = 0;
    const { layout, chunks, activeChunks, quality, setActiveChunks } = useGame.getState();
    if (!layout) return;
    const f = focus();
    const radius = RADIUS[quality];
    const active: { id: string; d: number }[] = [];
    for (const ch of layout.chunks) {
      const b = chunkBounds(ch.chunkX, ch.chunkZ);
      const dx = Math.max(b.minX - f.x, 0, f.x - b.maxX);
      const dz = Math.max(b.minZ - f.z, 0, f.z - b.maxZ);
      const d = Math.hypot(dx, dz);
      const limit = activeChunks.includes(ch.id) ? radius + KEEP_EXTRA : radius;
      if (d <= limit) active.push({ id: ch.id, d });
    }
    active.sort((a, b) => a.d - b.d); // nearest first
    setActiveChunks(active.map((a) => a.id).sort());
    for (const { id } of active) {
      const st = chunks[id]?.status;
      if (!st) void loadChunk(id);
      else if (st === "error") {
        const last = failedAt.current[id] ?? 0;
        if (Date.now() - last > RETRY_MS) {
          failedAt.current[id] = Date.now();
          useGame.setState((s) => {
            const next = { ...s.chunks };
            delete next[id];
            return { chunks: next };
          });
        }
      }
    }
  });
  return null;
}
