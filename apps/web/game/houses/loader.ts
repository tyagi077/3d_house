"use client";

// GLTF loading with Draco, KTX2/Basis and meshopt support. Decoders are
// self-hosted under /decoders (copied from three.js by scripts/copy-decoders.mjs).

import { useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

let draco: DRACOLoader | null = null;
let ktx2: KTX2Loader | null = null;

export function configureLoader(loader: GLTFLoader, gl: THREE.WebGLRenderer) {
  if (!draco) {
    draco = new DRACOLoader();
    draco.setDecoderPath("/decoders/draco/");
  }
  if (!ktx2) {
    ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath("/decoders/basis/");
    ktx2.detectSupport(gl);
  }
  loader.setDRACOLoader(draco);
  loader.setKTX2Loader(ktx2);
  loader.setMeshoptDecoder(MeshoptDecoder);
}

/** Suspends until the model is loaded; results are cached by URL. */
export function useHouseGLTF(url: string): GLTF {
  const gl = useThree((s) => s.gl);
  return useLoader(GLTFLoader, url, (loader) => configureLoader(loader as GLTFLoader, gl));
}

/** Load a GLB outside React (admin validation). */
export async function loadGLTF(url: string, gl: THREE.WebGLRenderer): Promise<GLTF> {
  const loader = new GLTFLoader();
  configureLoader(loader, gl);
  return loader.loadAsync(url);
}

export function prepareModel(scene: THREE.Object3D, shadows: boolean) {
  const clone = scene.clone(true);
  clone.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
    }
  });
  return clone;
}
