"use client";

// Sky, ground, distant mountains and lighting.

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mulberry32, PALETTE } from "./scenery";
import { runtime } from "../runtime";

export function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#4ea7f5") },
          horizon: { value: new THREE.Color("#d4ecff") },
        },
        vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying vec3 vPos;
          void main(){ float h = clamp(vPos.y*1.6, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.7)), 1.0); }`,
      }),
    [],
  );
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[1800, 24, 12]} />
    </mesh>
  );
}

export function Ground({ bounds }: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }) {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.02, cz]} receiveShadow>
      <planeGeometry args={[4000, 4000]} />
      <meshLambertMaterial color="#86cf63" />
    </mesh>
  );
}

/** Low-poly mountains and countryside trees around the city edge. */
export function Countryside({ bounds }: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }) {
  const data = useMemo(() => {
    const rng = mulberry32(42);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const radius = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2;
    const mountains = Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2 + rng() * 0.2;
      const r = radius + 520 + rng() * 260;
      return {
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        h: 140 + rng() * 200,
        w: 120 + rng() * 140,
        color: ["#a9bfd6", "#b8cadf", "#9fb6cf", "#c2d3e4"][Math.floor(rng() * 4)],
      };
    });
    const hills = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3;
      const r = radius + 220 + rng() * 140;
      return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, s: 50 + rng() * 60 };
    });
    const trees: { x: number; z: number; s: number; c: string }[] = [];
    for (let i = 0; i < 260; i++) {
      const a = rng() * Math.PI * 2;
      const r = radius + 30 + rng() * 170;
      trees.push({
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        s: 1 + rng() * 1.2,
        c: PALETTE.pine[Math.floor(rng() * 3)],
      });
    }
    return { mountains, hills, trees };
  }, [bounds]);

  return (
    <group>
      {data.mountains.map((m, i) => (
        <mesh key={i} position={[m.x, m.h / 2 - 2, m.z]}>
          <coneGeometry args={[m.w, m.h, 5]} />
          <meshLambertMaterial color={m.color} flatShading />
        </mesh>
      ))}
      {data.hills.map((h, i) => (
        <mesh key={i} position={[h.x, -h.s * 0.55, h.z]} scale={[1, 0.75, 1]}>
          <icosahedronGeometry args={[h.s, 1]} />
          <meshLambertMaterial color="#6fbf4f" flatShading />
        </mesh>
      ))}
      <instancedMesh
        ref={(m) => {
          if (!m || m.userData.filled) return;
          const mat = new THREE.Matrix4();
          const col = new THREE.Color();
          data.trees.forEach((t, i) => {
            mat.makeScale(1.6 * t.s, 4 * t.s, 1.6 * t.s);
            mat.setPosition(t.x, 2 * t.s, t.z);
            m.setMatrixAt(i, mat);
            m.setColorAt(i, col.set(t.c));
          });
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
          m.computeBoundingSphere();
          m.userData.filled = true;
        }}
        args={[undefined, undefined, data.trees.length]}
      >
        <coneGeometry args={[1, 1, 6]} />
        <meshLambertMaterial color="#ffffff" flatShading />
      </instancedMesh>
    </group>
  );
}

/** Sun + sky light. The shadow camera follows the player for crisp shadows. */
export function Lighting({ shadows, follow }: { shadows: boolean; follow: "walk" | "drive" }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    scene.add(o);
    return o;
  }, [scene]);

  useFrame(() => {
    const p = follow === "drive" ? runtime.car.pos : runtime.player.pos;
    const anchor = runtime.camera.target.lengthSq() > 0 ? runtime.camera.target : p;
    if (sun.current) {
      sun.current.position.set(anchor.x + 60, 110, anchor.z + 40);
      target.position.set(anchor.x, 0, anchor.z);
      sun.current.target = target;
    }
  });

  return (
    <>
      <hemisphereLight args={["#e4f3ff", "#6fae55", 1.25]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        ref={sun}
        intensity={2.1}
        color="#fff6e5"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-near={10}
        shadow-camera-far={320}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}
