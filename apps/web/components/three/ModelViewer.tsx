"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { prepareModel, useHouseGLTF } from "@/game/houses/loader";
import { ModelErrorBoundary } from "@/game/houses/ModelErrorBoundary";

export interface ModelTransform {
  scale?: number;
  rotationY?: number;
  positionY?: number;
  offsetX?: number;
  offsetZ?: number;
}

interface Props {
  url: string;
  /** Applied to the model, as in the city (admin preview). */
  transform?: ModelTransform;
  /** Show a 1 m grid + footprint rectangle (admin). */
  footprint?: { width: number; depth: number } | null;
  showGrid?: boolean;
  autoRotate?: boolean;
  className?: string;
  onLoaded?: (info: { size: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3 }) => void;
}

/** Orbit viewer for one house GLB. Errors are shown, never replaced by another model. */
export default function ModelViewer({
  url,
  transform,
  footprint,
  showGrid = false,
  autoRotate = false,
  className,
  onLoaded,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [url]);

  return (
    <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#cfe8ff] to-[#eef7ff] ${className ?? "h-[420px]"}`}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [16, 11, 18], fov: 40, near: 0.1, far: 800 }}>
        <hemisphereLight args={["#eaf5ff", "#8bc56b", 1.3]} />
        <directionalLight position={[18, 30, 14]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
          <circleGeometry args={[40, 48]} />
          <meshStandardMaterial color="#9fd77f" />
        </mesh>
        {showGrid && <gridHelper args={[40, 40, "#5a8f45", "#86bf6a"]} position={[0, 0.005, 0]} />}
        {footprint && <Footprint width={footprint.width} depth={footprint.depth} />}
        <ModelErrorBoundary key={url} fallback={null} onError={(e) => setError(e.message)}>
          <Suspense fallback={null}>
            <Model url={url} transform={transform} onLoaded={onLoaded} />
          </Suspense>
        </ModelErrorBoundary>
        <OrbitControls makeDefault enableDamping autoRotate={autoRotate} autoRotateSpeed={0.8} maxPolarAngle={Math.PI / 2.05} minDistance={3} maxDistance={120} />
      </Canvas>
      <LoadingBadge url={url} error={error} />
    </div>
  );
}

function LoadingBadge({ url, error }: { url: string; error: string | null }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(false);
    const onLoad = (e: Event) => {
      if ((e as CustomEvent<string>).detail === url) setLoaded(true);
    };
    window.addEventListener("dc:model-loaded", onLoad);
    return () => window.removeEventListener("dc:model-loaded", onLoad);
  }, [url]);
  if (error) {
    return (
      <div role="alert" className="absolute inset-x-4 bottom-4 rounded-2xl bg-white p-3 text-sm font-bold text-[#d92d20] shadow">
        This model couldn&apos;t be displayed: {error}
      </div>
    );
  }
  if (loaded) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <span className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-ink shadow">Loading model…</span>
    </div>
  );
}

function Model({ url, transform, onLoaded }: { url: string; transform?: ModelTransform; onLoaded?: Props["onLoaded"] }) {
  const gltf = useHouseGLTF(url);
  const object = useMemo(() => prepareModel(gltf.scene, true), [gltf]);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;

  // Frame the camera once per model.
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    onLoaded?.({ size, min: box.min.clone(), max: box.max.clone() });
    window.dispatchEvent(new CustomEvent("dc:model-loaded", { detail: url }));
    const s = transform?.scale ?? 1;
    const sphere = Math.max(size.length() / 2, 3) * s;
    const fov = ((camera as THREE.PerspectiveCamera).fov ?? 40) * (Math.PI / 180);
    const dist = (sphere / Math.sin(fov / 2)) * 1.25;
    const target = new THREE.Vector3(0, size.y * 0.45 * s, 0);
    const dir = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
    camera.position.copy(target).addScaledVector(dir, dist);
    if (controls) {
      controls.target.copy(target);
      controls.update();
    } else camera.lookAt(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [object, controls]);

  return (
    <group
      scale={transform?.scale ?? 1}
      rotation={[0, transform?.rotationY ?? 0, 0]}
      position={[transform?.offsetX ?? 0, transform?.positionY ?? 0, transform?.offsetZ ?? 0]}
    >
      <primitive object={object} />
    </group>
  );
}

function Footprint({ width, depth }: { width: number; depth: number }) {
  const outline = useMemo(() => {
    const w = width / 2;
    const d = depth / 2;
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-w, 0.03, -d),
      new THREE.Vector3(w, 0.03, -d),
      new THREE.Vector3(w, 0.03, d),
      new THREE.Vector3(-w, 0.03, d),
      new THREE.Vector3(-w, 0.03, -d),
    ]);
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: "#ff6a3d" }));
  }, [width, depth]);
  useEffect(
    () => () => {
      outline.geometry.dispose();
      (outline.material as THREE.Material).dispose();
    },
    [outline],
  );
  return (
    <group>
      <primitive object={outline} />
      {/* street side marker: the plot front faces +Z */}
      <mesh position={[0, 0.04, depth / 2 + 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, 1.2]} />
        <meshBasicMaterial color="#4a4d55" />
      </mesh>
    </group>
  );
}
