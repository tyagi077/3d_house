"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import * as THREE from "three";

export interface CharacterColors {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
}

export interface CharacterHandle {
  /** phase advances with distance walked; amount 0..1 blends idle→walk */
  animate: (phase: number, amount: number, airborne?: boolean) => void;
}

/** Chunky low-poly person (~1.9 m) with pivoting limbs. Faces +Z. */
export const CharacterMesh = forwardRef<CharacterHandle, { colors: CharacterColors; castShadow?: boolean }>(
  function CharacterMesh({ colors, castShadow = true }, ref) {
    const lArm = useRef<THREE.Group>(null);
    const rArm = useRef<THREE.Group>(null);
    const lLeg = useRef<THREE.Group>(null);
    const rLeg = useRef<THREE.Group>(null);
    const body = useRef<THREE.Group>(null);

    useImperativeHandle(ref, () => ({
      animate(phase, amount, airborne = false) {
        const swing = Math.sin(phase) * 0.75 * amount;
        if (airborne) {
          lArm.current?.rotation.set(-2.4, 0, 0.2);
          rArm.current?.rotation.set(-2.4, 0, -0.2);
          lLeg.current?.rotation.set(0.5, 0, 0);
          rLeg.current?.rotation.set(-0.3, 0, 0);
          return;
        }
        lArm.current?.rotation.set(swing, 0, 0.06);
        rArm.current?.rotation.set(-swing, 0, -0.06);
        lLeg.current?.rotation.set(-swing, 0, 0);
        rLeg.current?.rotation.set(swing, 0, 0);
        if (body.current) body.current.position.y = Math.abs(Math.cos(phase)) * 0.06 * amount;
      },
    }));

    const m = (c: string) => <meshLambertMaterial color={c} flatShading />;
    return (
      <group ref={body}>
        {/* legs */}
        <group ref={lLeg} position={[-0.17, 0.82, 0]}>
          <mesh position={[0, -0.36, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.26, 0.72, 0.28]} />
            {m(colors.pants)}
          </mesh>
          <mesh position={[0, -0.76, 0.05]} castShadow={castShadow}>
            <boxGeometry args={[0.28, 0.12, 0.38]} />
            {m(colors.shoes)}
          </mesh>
        </group>
        <group ref={rLeg} position={[0.17, 0.82, 0]}>
          <mesh position={[0, -0.36, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.26, 0.72, 0.28]} />
            {m(colors.pants)}
          </mesh>
          <mesh position={[0, -0.76, 0.05]} castShadow={castShadow}>
            <boxGeometry args={[0.28, 0.12, 0.38]} />
            {m(colors.shoes)}
          </mesh>
        </group>
        {/* torso */}
        <mesh position={[0, 1.18, 0]} castShadow={castShadow}>
          <boxGeometry args={[0.66, 0.74, 0.36]} />
          {m(colors.shirt)}
        </mesh>
        {/* arms */}
        <group ref={lArm} position={[-0.43, 1.48, 0]}>
          <mesh position={[0, -0.3, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.2, 0.62, 0.22]} />
            {m(colors.shirt)}
          </mesh>
          <mesh position={[0, -0.66, 0]}>
            <boxGeometry args={[0.18, 0.14, 0.2]} />
            {m(colors.skin)}
          </mesh>
        </group>
        <group ref={rArm} position={[0.43, 1.48, 0]}>
          <mesh position={[0, -0.3, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.2, 0.62, 0.22]} />
            {m(colors.shirt)}
          </mesh>
          <mesh position={[0, -0.66, 0]}>
            <boxGeometry args={[0.18, 0.14, 0.2]} />
            {m(colors.skin)}
          </mesh>
        </group>
        {/* head */}
        <mesh position={[0, 1.78, 0]} castShadow={castShadow}>
          <boxGeometry args={[0.46, 0.46, 0.44]} />
          {m(colors.skin)}
        </mesh>
        <mesh position={[0, 2.03, -0.03]}>
          <boxGeometry args={[0.5, 0.12, 0.5]} />
          {m(colors.hair)}
        </mesh>
        <mesh position={[0, 1.85, -0.2]}>
          <boxGeometry args={[0.5, 0.3, 0.12]} />
          {m(colors.hair)}
        </mesh>
        {/* eyes */}
        <mesh position={[-0.1, 1.82, 0.225]}>
          <boxGeometry args={[0.06, 0.07, 0.02]} />
          <meshBasicMaterial color="#1d1d1d" />
        </mesh>
        <mesh position={[0.1, 1.82, 0.225]}>
          <boxGeometry args={[0.06, 0.07, 0.02]} />
          <meshBasicMaterial color="#1d1d1d" />
        </mesh>
      </group>
    );
  },
);

export const PLAYER_COLORS: CharacterColors = {
  skin: "#c98b5a",
  hair: "#2b1d14",
  shirt: "#7b3fe4",
  pants: "#2f3a4a",
  shoes: "#1c1c1c",
};
