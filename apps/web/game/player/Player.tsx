"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Label, YOU_TAG } from "../labels";
import * as THREE from "three";
import { moveAxes, pressed, runtime } from "../runtime";
import { resolveCircle, supportHeightAt } from "../physics/colliders";
import { useGame } from "@/stores/gameStore";
import { CharacterMesh, PLAYER_COLORS, type CharacterHandle } from "./CharacterMesh";

const WALK = 4.6;
const RUN = 8.4;
const GRAVITY = 24;
const JUMP_V = 7.6;
const RADIUS = 0.42;

function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function Player({ bounds }: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }) {
  const group = useRef<THREE.Group>(null);
  const char = useRef<CharacterHandle>(null);
  const phase = useRef(0);
  const mode = useGame((s) => s.mode);
  const cameraMode = useGame((s) => s.cameraMode);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = runtime.player;
    if (mode !== "walk") {
      runtime.input.jumpQueued = false;
      return;
    }
    const canMove = cameraMode !== "free";
    const { x, y } = canMove ? moveAxes() : { x: 0, y: 0 };
    const yaw = runtime.camera.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    let dx = fx * y + rx * x;
    let dz = fz * y + rz * x;
    const mag = Math.hypot(dx, dz);
    p.running = pressed("ShiftLeft", "ShiftRight") || runtime.input.joystick.active && Math.hypot(runtime.input.joystick.x, runtime.input.joystick.y) > 0.92;
    const speed = (p.running ? RUN : WALK) * Math.min(1, mag);
    if (mag > 0.05) {
      dx /= mag;
      dz /= mag;
      p.heading = lerpAngle(p.heading, Math.atan2(dx, dz), 1 - Math.exp(-14 * dt));
      p.pos.x += dx * speed * dt;
      p.pos.z += dz * speed * dt;
    }
    p.speed = mag > 0.05 ? speed : 0;

    resolveCircle(p.pos, RADIUS, p.pos.y, 0.55);
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, bounds.minX - 220, bounds.maxX + 220);
    p.pos.z = THREE.MathUtils.clamp(p.pos.z, bounds.minZ - 220, bounds.maxZ + 220);

    // Jumping & gravity
    const support = supportHeightAt(p.pos.x, p.pos.z, p.pos.y);
    if ((runtime.input.jumpQueued || (canMove && pressed("Space"))) && p.grounded) {
      p.vy = JUMP_V;
      p.grounded = false;
    }
    runtime.input.jumpQueued = false;
    p.vy -= GRAVITY * dt;
    p.pos.y += p.vy * dt;
    if (p.pos.y <= support) {
      p.pos.y = support;
      p.vy = 0;
      p.grounded = true;
    } else if (p.grounded && p.pos.y - support < 0.6 && p.vy <= 0) {
      // walking off a kerb: snap down instead of falling
      p.pos.y = support;
      p.vy = 0;
    } else {
      p.grounded = p.pos.y - support < 0.02;
    }

    phase.current += (p.speed * dt) / 0.55;
    char.current?.animate(phase.current, Math.min(1, p.speed / WALK), !p.grounded);
    if (group.current) {
      group.current.position.copy(p.pos);
      group.current.rotation.y = p.heading;
    }
  });

  if (mode !== "walk") return null;
  return (
    <group ref={group} position={runtime.player.pos.toArray()}>
      <CharacterMesh ref={char} colors={PLAYER_COLORS} />
      <Label spec={YOU_TAG} position={[0, 2.55, 0]} height={0.42} />
    </group>
  );
}
