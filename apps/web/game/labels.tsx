"use client";

// Name tags drawn to canvas textures and shown as sprites: no DOM per label,
// always face the camera, cached by content.

import { useMemo } from "react";
import * as THREE from "three";

interface Line {
  text: string;
  size: number;
  weight?: number;
  color: string;
}

interface LabelSpec {
  lines: Line[];
  bg: string;
  /** second-line background pill (optional) */
  radius?: number;
}

const cache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();
const SCALE = 2; // render at 2× for crisp text

function makeLabel(spec: LabelSpec) {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = (l: Line) => `${l.weight ?? 800} ${l.size * SCALE}px "Nunito", system-ui, sans-serif`;
  let w = 0;
  for (const l of spec.lines) {
    g.font = font(l);
    w = Math.max(w, g.measureText(l.text).width);
  }
  const padX = 14 * SCALE;
  const padY = 6 * SCALE;
  const gap = 2 * SCALE;
  const h = spec.lines.reduce((a, l) => a + l.size * SCALE * 1.2, 0) + padY * 2 + gap * (spec.lines.length - 1);
  c.width = Math.ceil(w + padX * 2);
  c.height = Math.ceil(h);
  g.fillStyle = spec.bg;
  const r = Math.min(c.height / 2, (spec.radius ?? 999) * SCALE);
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, r);
  g.fill();
  g.textAlign = "center";
  g.textBaseline = "middle";
  let y = padY;
  for (const l of spec.lines) {
    const lh = l.size * SCALE * 1.2;
    g.font = font(l);
    g.fillStyle = l.color;
    g.fillText(l.text, c.width / 2, y + lh / 2);
    y += lh + gap;
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const out = { texture, aspect: c.width / c.height, pxHeight: c.height / SCALE };
  cache.set(key, out);
  return out;
}

/**
 * A camera-facing label. `height` is its world height in metres
 * (ignored when `screenSize` is set, which keeps it a constant pixel size).
 */
export function Label({
  spec,
  position,
  height = 1,
  renderOrder = 10,
}: {
  spec: LabelSpec;
  position: [number, number, number] | THREE.Vector3;
  height?: number;
  renderOrder?: number;
}) {
  const key = JSON.stringify(spec);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { texture, aspect } = useMemo(() => makeLabel(spec), [key]);
  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={renderOrder}>
      <spriteMaterial map={texture} depthTest={false} depthWrite={false} transparent toneMapped={false} />
    </sprite>
  );
}

export const YOU_TAG: LabelSpec = { lines: [{ text: "You", size: 14, color: "#ffffff" }], bg: "#ff4f8b" };
