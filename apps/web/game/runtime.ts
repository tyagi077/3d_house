// Mutable per-frame game state. Kept outside React so the render loop can
// update it 60 times a second without re-rendering components. The HUD samples
// it on a timer.

import * as THREE from "three";

export type CameraMode = "third" | "free" | "aerial";

export interface CameraTween {
  fromPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPos: THREE.Vector3;
  toTarget: THREE.Vector3;
  t: number;
  duration: number;
  arc: number;
}

export const SPAWN = new THREE.Vector3(0, 0, 32);

export const runtime = {
  player: {
    pos: SPAWN.clone(),
    vy: 0,
    heading: Math.PI,
    grounded: true,
    speed: 0,
    running: false,
  },
  car: {
    pos: new THREE.Vector3(8, 0, 35),
    heading: -Math.PI / 2,
    speed: 0,
    steer: 0,
    boosting: false,
  },
  camera: {
    yaw: 0,
    pitch: 0.42,
    distance: 9,
    /** free-fly camera state */
    freePos: new THREE.Vector3(0, 40, 90),
    freeYaw: 0,
    freePitch: -0.35,
    /** smoothed values actually applied to the camera */
    pos: new THREE.Vector3(0, 30, 80),
    target: new THREE.Vector3(),
  },
  input: {
    keys: new Set<string>(),
    joystick: { x: 0, y: 0, active: false },
    jumpQueued: false,
    lookDX: 0,
    lookDY: 0,
    zoom: 0,
    dragDistance: 0,
  },
  tween: null as CameraTween | null,
};

export function pressed(...codes: string[]) {
  for (const c of codes) if (runtime.input.keys.has(c)) return true;
  return false;
}

/** Movement axes from keyboard + touch joystick. x: right, y: forward. */
export function moveAxes() {
  const i = runtime.input;
  let x = 0;
  let y = 0;
  if (pressed("KeyW", "ArrowUp")) y += 1;
  if (pressed("KeyS", "ArrowDown")) y -= 1;
  if (pressed("KeyD", "ArrowRight")) x += 1;
  if (pressed("KeyA", "ArrowLeft")) x -= 1;
  if (i.joystick.active) {
    x += i.joystick.x;
    y += i.joystick.y;
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

/** The point the game is "about" — used for streaming, minimap and HUD. */
export function focusPoint(mode: "walk" | "drive", cameraMode: CameraMode) {
  if (cameraMode === "free") return runtime.camera.freePos;
  return mode === "drive" ? runtime.car.pos : runtime.player.pos;
}

export function startCameraTween(toPos: THREE.Vector3, toTarget: THREE.Vector3, duration = 1.8) {
  const dist = runtime.camera.pos.distanceTo(toPos);
  runtime.tween = {
    fromPos: runtime.camera.pos.clone(),
    fromTarget: runtime.camera.target.clone(),
    toPos: toPos.clone(),
    toTarget: toTarget.clone(),
    t: 0,
    duration: Math.min(3, Math.max(0.8, duration * Math.min(1.6, dist / 150 + 0.6))),
    arc: Math.min(120, dist * 0.35),
  };
}
