"use client";

import { useGame } from "@/stores/gameStore";
import { runtime, type CameraMode } from "./runtime";
import { resolveCircle } from "./physics/colliders";

export type VehicleResult = "entered" | "exited" | "summoned" | "moving";

/** Enter the car if close, exit if driving (when slow), or call it over. */
export function toggleVehicle(): VehicleResult {
  const s = useGame.getState();
  const car = runtime.car;
  if (s.mode === "drive") {
    if (Math.abs(car.speed) > 3) return "moving";
    car.speed = 0;
    const lx = Math.cos(car.heading);
    const lz = -Math.sin(car.heading);
    runtime.player.pos.set(car.pos.x + lx * 2.4, car.pos.y, car.pos.z + lz * 2.4);
    resolveCircle(runtime.player.pos, 0.45);
    runtime.player.heading = car.heading;
    s.setMode("walk");
    return "exited";
  }
  if (runtime.player.pos.distanceTo(car.pos) < 4.5) {
    s.setMode("drive");
    runtime.camera.yaw = car.heading + Math.PI;
    return "entered";
  }
  // Summon: park the car beside the player.
  const p = runtime.player;
  const rx = -Math.cos(p.heading);
  const rz = Math.sin(p.heading);
  car.pos.set(p.pos.x + rx * 3.2, 0, p.pos.z + rz * 3.2);
  car.heading = p.heading;
  car.speed = 0;
  resolveCircle(car.pos, 1.8);
  return "summoned";
}

const ORDER: CameraMode[] = ["third", "aerial", "free"];
export function cycleCamera() {
  const s = useGame.getState();
  const next = ORDER[(ORDER.indexOf(s.cameraMode) + 1) % ORDER.length];
  s.setCameraMode(next);
  return next;
}

export const CAMERA_LABEL: Record<CameraMode, string> = {
  third: "Follow camera",
  aerial: "Aerial camera",
  free: "Free camera",
};
