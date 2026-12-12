"use client";

// Shared low-poly geometries/materials and an instanced renderer for scenery
// parts. One draw call per part type per chunk.

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { Part } from "./scenery";

function lambert(color: string, extra: THREE.MeshLambertMaterialParameters = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  trunk: new THREE.CylinderGeometry(0.22, 0.3, 2.2, 6),
  canopy: new THREE.IcosahedronGeometry(1, 0),
  pine: new THREE.ConeGeometry(1, 1, 7),
  pole: new THREE.CylinderGeometry(0.1, 0.13, 1, 6),
  cone4: new THREE.ConeGeometry(1, 1, 4),
};

export const MAT = {
  tinted: lambert("#ffffff"),
  tintedBasic: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
  lane: lambert("#ffcc1a"),
  crosswalk: lambert("#ffffff"),
  hedge: lambert("#2f8a3e"),
  trunk: lambert("#7a5230"),
  pole: lambert("#5d6168"),
  lampHead: new THREE.MeshBasicMaterial({ color: "#fff3c4" }),
  signalBox: lambert("#2b2d31"),
  mailbox: lambert("#e0372b"),
  post: lambert("#77736b"),
  signBoard: lambert("#ff6a3d"),
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

interface Props {
  parts: Part[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/** Renders a list of parts as one InstancedMesh. Colours use instanceColor. */
export function InstancedParts({ parts, geometry, material, castShadow = false, receiveShadow = false }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let colored = false;
    parts.forEach((p, i) => {
      _e.set(0, p.ry ?? 0, p.rz ?? 0);
      _q.setFromEuler(_e);
      _p.set(p.x, p.y, p.z);
      _s.set(p.sx, p.sy, p.sz);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
      if (p.color) {
        mesh.setColorAt(i, _c.set(p.color));
        colored = true;
      } else if (mesh.instanceColor) {
        mesh.setColorAt(i, _c.set("#ffffff"));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (colored && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.computeBoundingBox();
  }, [parts]);

  if (parts.length === 0) return null;
  return (
    <instancedMesh
      key={parts.length}
      ref={ref}
      args={[geometry, material, parts.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled
    />
  );
}
