"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { moveAxes, pressed, runtime } from "../runtime";
import { useGame } from "@/stores/gameStore";

const _desired = new THREE.Vector3();
const _target = new THREE.Vector3();
const _look = new THREE.Vector3();

function ease(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Third-person, free-fly and aerial cameras with smooth blending between them.
 * Mouse/touch drag on the canvas rotates, wheel/pinch zooms.
 */
export function CameraRig() {
  const { camera, gl } = useThree();
  const mode = useGame((s) => s.mode);
  const cameraMode = useGame((s) => s.cameraMode);
  const blendUntil = useRef(0);
  const lastManualLook = useRef(0);
  const aerialDistance = useRef(150);

  // Smoothly blend when the camera mode changes.
  useEffect(() => {
    blendUntil.current = performance.now() + 1400;
    if (cameraMode === "free") {
      // start the free camera where the current one is
      runtime.camera.freePos.copy(runtime.camera.pos);
      _look.subVectors(runtime.camera.target, runtime.camera.pos).normalize();
      runtime.camera.freeYaw = Math.atan2(-_look.x, -_look.z);
      runtime.camera.freePitch = Math.asin(THREE.MathUtils.clamp(_look.y, -1, 1));
    }
  }, [cameraMode]);

  useEffect(() => {
    blendUntil.current = performance.now() + 900;
  }, [mode]);

  // Pointer drag / wheel / pinch on the canvas.
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      runtime.input.dragDistance = 0;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        runtime.input.zoom += (pinchDist - d) * 4;
        pinchDist = d;
        runtime.input.dragDistance += 20;
        return;
      }
      runtime.input.lookDX += dx;
      runtime.input.lookDY += dy;
      runtime.input.dragDistance += Math.abs(dx) + Math.abs(dy);
      lastManualLook.current = performance.now();
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      runtime.input.zoom += e.deltaY;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.style.touchAction = "none";
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const cam = runtime.camera;
    const input = runtime.input;
    const sens = 0.0055;

    // Consume look input
    if (cameraMode === "free") {
      cam.freeYaw -= input.lookDX * sens;
      cam.freePitch = THREE.MathUtils.clamp(cam.freePitch - input.lookDY * sens, -1.45, 1.2);
    } else {
      cam.yaw -= input.lookDX * sens;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.lookDY * sens, cameraMode === "aerial" ? 0.55 : 0.05, 1.35);
    }
    input.lookDX = 0;
    input.lookDY = 0;
    if (input.zoom !== 0) {
      if (cameraMode === "aerial") aerialDistance.current = THREE.MathUtils.clamp(aerialDistance.current * (1 + input.zoom * 0.001), 50, 420);
      else if (cameraMode === "third") cam.distance = THREE.MathUtils.clamp(cam.distance * (1 + input.zoom * 0.001), 4, 30);
      else cam.freePos.addScaledVector(_look.set(0, 0, -1).applyQuaternion(camera.quaternion), -input.zoom * 0.05);
      input.zoom = 0;
    }

    const driving = mode === "drive";
    const subject = driving ? runtime.car.pos : runtime.player.pos;

    if (cameraMode === "free") {
      const { x, y } = moveAxes();
      const speed = pressed("ShiftLeft", "ShiftRight") ? 90 : 32;
      _look.set(-Math.sin(cam.freeYaw) * Math.cos(cam.freePitch), Math.sin(cam.freePitch), -Math.cos(cam.freeYaw) * Math.cos(cam.freePitch));
      const right = _target.set(Math.cos(cam.freeYaw), 0, -Math.sin(cam.freeYaw));
      cam.freePos.addScaledVector(_look, y * speed * dt).addScaledVector(right, x * speed * dt);
      if (pressed("KeyE", "PageUp")) cam.freePos.y += speed * dt;
      if (pressed("KeyQ", "PageDown")) cam.freePos.y -= speed * dt;
      cam.freePos.y = Math.max(1.5, cam.freePos.y);
      _desired.copy(cam.freePos);
      _target.copy(cam.freePos).add(_look);
    } else if (cameraMode === "aerial") {
      _target.set(subject.x, 0, subject.z);
      const d = aerialDistance.current;
      const pitch = Math.max(cam.pitch, 0.75);
      _desired.set(
        _target.x + Math.sin(cam.yaw) * Math.cos(pitch) * d,
        Math.sin(pitch) * d,
        _target.z + Math.cos(cam.yaw) * Math.cos(pitch) * d,
      );
    } else {
      _target.set(subject.x, subject.y + (driving ? 1.6 : 1.55), subject.z);
      if (driving && performance.now() - lastManualLook.current > 1500 && Math.abs(runtime.car.speed) > 1) {
        // swing behind the car
        const behind = runtime.car.heading + (runtime.car.speed >= 0 ? Math.PI : 0);
        let diff = ((behind - cam.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        cam.yaw += diff * (1 - Math.exp(-2.5 * dt));
      }
      const d = cam.distance + (driving ? 4 : 0);
      _desired.set(
        _target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d,
        _target.y + Math.sin(cam.pitch) * d,
        _target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d,
      );
      _desired.y = Math.max(_desired.y, 0.6);
    }

    const tw = runtime.tween;
    if (tw) {
      tw.t += dt / tw.duration;
      const e = ease(Math.min(1, tw.t));
      cam.pos.lerpVectors(tw.fromPos, tw.toPos, e);
      cam.pos.y += Math.sin(Math.PI * e) * tw.arc;
      cam.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
      if (tw.t >= 1) {
        runtime.tween = null;
        blendUntil.current = performance.now() + 700;
      }
    } else {
      const blending = performance.now() < blendUntil.current;
      const k = cameraMode === "free" ? 12 : blending ? 3.2 : 10;
      const a = 1 - Math.exp(-k * dt);
      cam.pos.lerp(_desired, a);
      cam.target.lerp(_target, blending ? a : 1 - Math.exp(-18 * dt));
    }

    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
  });

  return null;
}
