"use client";

import * as THREE from "three";
import type { PublicHouse } from "@dreamer/shared";
import { useGame } from "@/stores/gameStore";
import { api } from "@/lib/api";
import { runtime, startCameraTween } from "./runtime";
import { loadChunk } from "./chunks/ChunkStreamer";
import { houseTopY } from "./houses/HouseLayer";

/** Where to stand in front of a house (on its street side). */
export function frontOfHouse(h: PublicHouse) {
  const depth = h.bounds ? Math.max(Math.abs(h.bounds.max[2]), Math.abs(h.bounds.min[2])) * h.scale : 8;
  const dist = Math.max(6, depth + 4);
  return {
    x: h.position.x + Math.sin(h.rotationY) * dist,
    z: h.position.z + Math.cos(h.rotationY) * dist,
  };
}

const visited = new Set<string>();
function recordVisit(id: string, source: "city" | "link") {
  if (visited.has(id)) return;
  visited.add(id);
  api(`/api/houses/${encodeURIComponent(id)}/visit`, { method: "POST", body: { source } }).catch(() => undefined);
}

/**
 * Fly to a house: load its chunk, place the player in front of it, glide the
 * camera over, highlight it and open its details.
 */
export function visitHouse(h: PublicHouse, source: "city" | "link" = "city") {
  const store = useGame.getState();
  store.upsertHouse(h);
  if (h.chunkId) void loadChunk(h.chunkId);
  if (store.mode === "drive") {
    // park the car where we are and walk in
    store.setMode("walk");
    runtime.car.speed = 0;
  }
  const front = frontOfHouse(h);
  runtime.player.pos.set(front.x, 0.15, front.z);
  runtime.player.vy = 0;
  runtime.player.heading = h.rotationY + Math.PI; // face the house
  runtime.camera.yaw = h.rotationY; // camera behind the player
  runtime.camera.pitch = 0.32;
  runtime.camera.distance = 10;
  if (store.cameraMode !== "third") store.setCameraMode("third");

  const target = new THREE.Vector3(h.position.x, houseTopY(h) * 0.5, h.position.z);
  const camPos = new THREE.Vector3(
    front.x + Math.sin(h.rotationY) * 14,
    10,
    front.z + Math.cos(h.rotationY) * 14,
  );
  startCameraTween(camPos, target, 2);
  store.selectHouse(h.id);
  store.setDestination(null);
  recordVisit(h.id, source);
}

export function navigateToHouse(h: PublicHouse) {
  const store = useGame.getState();
  store.upsertHouse(h);
  if (h.chunkId) void loadChunk(h.chunkId);
  const f = frontOfHouse(h);
  store.setDestination({ label: `@${h.instagramUsername}`, x: f.x, z: f.z, houseId: h.id });
}

export function teleportTo(x: number, z: number, label?: string) {
  const store = useGame.getState();
  if (store.mode === "drive") {
    runtime.car.pos.set(x, 0, z);
    runtime.car.speed = 0;
  } else {
    runtime.player.pos.set(x, 0.15, z);
  }
  const p = new THREE.Vector3(x, 0, z);
  startCameraTween(
    new THREE.Vector3(x + Math.sin(runtime.camera.yaw) * 12, 9, z + Math.cos(runtime.camera.yaw) * 12),
    p.setY(1.5),
    1.6,
  );
  if (label) store.setDestination(null);
}

export function directionHint(fromX: number, fromZ: number, heading: number, toX: number, toZ: number) {
  const want = Math.atan2(toX - fromX, toZ - fromZ);
  let d = ((want - heading + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  const deg = (d * 180) / Math.PI;
  if (Math.abs(deg) < 25) return { text: "Go straight", arrow: "⬆" };
  if (Math.abs(deg) > 150) return { text: "Turn around", arrow: "⬇" };
  return deg > 0 ? { text: "Turn left", arrow: "⬅" } : { text: "Turn right", arrow: "➡" };
}
