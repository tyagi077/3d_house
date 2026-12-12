"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Label, YOU_TAG } from "../labels";
import * as THREE from "three";
import { moveAxes, pressed, runtime } from "../runtime";
import { addBox, groundHeightAt, removeBox, resolveCircle, rotatedRectBox } from "../physics/colliders";
import { useGame } from "@/stores/gameStore";
import { CarMesh } from "./CarMesh";

export const MAX_SPEED = 22; // ≈ 79 km/h
const BOOST_SPEED = 34;
const REVERSE_SPEED = 7;
const ACCEL = 12;
const BOOST_ACCEL = 24;
const BRAKE = 32;
const DRAG = 4;
const RADIUS = 1.7;

export const runtimeBoost = { held: false, brake: false };

export function PlayerCar() {
  const group = useRef<THREE.Group>(null);
  const [boosting, setBoosting] = useState(false);
  const mode = useGame((s) => s.mode);
  const cameraMode = useGame((s) => s.cameraMode);
  const setNearCar = useGame((s) => s.setNearCar);
  const tick = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = runtime.car;

    if (mode === "drive") {
      const { x, y } = cameraMode === "free" ? { x: 0, y: 0 } : moveAxes();
      const boost = (pressed("ShiftLeft", "ShiftRight") || runtimeBoost.held) && y > 0;
      const brake = pressed("Space") || runtimeBoost.brake;
      if (brake) {
        c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), BRAKE * dt);
      } else if (y > 0) {
        c.speed += (boost ? BOOST_ACCEL : ACCEL) * y * dt;
      } else if (y < 0) {
        c.speed += (c.speed > 0 ? -BRAKE * 0.7 : -ACCEL * 0.8) * -y * dt;
      } else {
        c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), DRAG * dt);
      }
      const max = boost ? BOOST_SPEED : MAX_SPEED;
      if (c.speed > max) c.speed = Math.max(max, c.speed - BRAKE * dt);
      c.speed = Math.max(-REVERSE_SPEED, c.speed);

      c.steer = THREE.MathUtils.lerp(c.steer, -x, 1 - Math.exp(-10 * dt));
      const grip = THREE.MathUtils.clamp(Math.abs(c.speed) / 5, 0, 1) * (1 - Math.min(0.45, Math.abs(c.speed) / 80));
      c.heading += c.steer * 1.9 * grip * Math.sign(c.speed) * dt;

      c.pos.x += Math.sin(c.heading) * c.speed * dt;
      c.pos.z += Math.cos(c.heading) * c.speed * dt;
      if (resolveCircle(c.pos, RADIUS, 0, 0.3)) c.speed *= -0.25;
      for (const t of trafficPositions) {
        const dx = c.pos.x - t.x;
        const dz = c.pos.z - t.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 0.001) {
          c.pos.x = t.x + (dx / d) * 3.4;
          c.pos.z = t.z + (dz / d) * 3.4;
          c.speed *= -0.3;
        }
      }
      c.pos.y = groundHeightAt(c.pos.x, c.pos.z) > 0 ? 0.15 : 0;
      c.boosting = boost && c.speed > MAX_SPEED * 0.6;
      if (c.boosting !== boosting) setBoosting(c.boosting);
    } else if (boosting) {
      setBoosting(false);
    }

    if (group.current) {
      group.current.position.copy(c.pos);
      group.current.rotation.y = c.heading;
    }

    tick.current += dt;
    if (tick.current > 0.2) {
      tick.current = 0;
      // The parked car is an obstacle for pedestrians.
      if (mode === "walk") addBox(rotatedRectBox("player-car", c.pos.x, c.pos.z, 1.05, 2.1, c.heading, 1.8));
      else removeBox("player-car");
      const near = mode === "walk" && runtime.player.pos.distanceTo(c.pos) < 4.5;
      setNearCar(near);
    }
  });

  return (
    <group ref={group} position={runtime.car.pos.toArray()} rotation={[0, runtime.car.heading, 0]}>
      <CarMesh color="#e5322d" boosting={boosting} />
      {mode === "drive" && (
        <Label spec={YOU_TAG} position={[0, 2.6, 0]} height={0.5} />
      )}
    </group>
  );
}

/** Written by <Traffic/> every frame; read for car-vs-traffic collisions. */
export const trafficPositions: { x: number; z: number }[] = [];
