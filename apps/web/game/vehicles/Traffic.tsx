"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CITY } from "@dreamer/shared";
import { mulberry32 } from "../world/scenery";
import { CarMesh } from "./CarMesh";
import { trafficPositions } from "./PlayerCar";

interface Lane {
  axis: "x" | "z";
  line: number;
  dir: 1 | -1;
  min: number;
  max: number;
}

const COLORS = ["#f4f4f4", "#c9ced6", "#3d7be0", "#f2c230", "#7a8796", "#ffffff", "#2fa36b"];

/** Ambient cars driving on the left along the road grid. */
export function Traffic({
  bounds,
  count,
}: {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  count: number;
}) {
  const cars = useMemo(() => {
    const rng = mulberry32(7);
    const C = CITY.CELL_SIZE;
    const lines: Lane[] = [];
    for (let z = bounds.minZ; z <= bounds.maxZ + 0.1; z += C) {
      lines.push({ axis: "x", line: z, dir: 1, min: bounds.minX, max: bounds.maxX });
      lines.push({ axis: "x", line: z, dir: -1, min: bounds.minX, max: bounds.maxX });
    }
    for (let x = bounds.minX; x <= bounds.maxX + 0.1; x += C) {
      lines.push({ axis: "z", line: x, dir: 1, min: bounds.minZ, max: bounds.maxZ });
      lines.push({ axis: "z", line: x, dir: -1, min: bounds.minZ, max: bounds.maxZ });
    }
    return Array.from({ length: count }, (_, i) => {
      const lane = lines[Math.floor(rng() * lines.length)];
      return {
        lane,
        t: lane.min + rng() * (lane.max - lane.min),
        speed: 7 + rng() * 6,
        color: COLORS[i % COLORS.length],
      };
    });
  }, [bounds, count]);

  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    trafficPositions.length = cars.length;
    cars.forEach((car, i) => {
      const { lane } = car;
      car.t += car.speed * lane.dir * dt;
      if (car.t > lane.max + 10) car.t = lane.min - 10;
      if (car.t < lane.min - 10) car.t = lane.max + 10;
      // Keep left: offset to the driver's left side.
      const heading = lane.axis === "x" ? (lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : lane.dir > 0 ? 0 : Math.PI;
      const leftX = Math.cos(heading);
      const leftZ = -Math.sin(heading);
      const x = (lane.axis === "x" ? car.t : lane.line) + leftX * 3;
      const z = (lane.axis === "x" ? lane.line : car.t) + leftZ * 3;
      trafficPositions[i] = { x, z };
      const g = refs.current[i];
      if (g) {
        g.position.set(x, 0, z);
        g.rotation.y = heading;
      }
    });
  });

  return (
    <group>
      {cars.map((c, i) => (
        <CarMesh
          key={i}
          color={c.color}
          castShadow={false}
          ref={(el) => {
            refs.current[i] = el;
          }}
        />
      ))}
    </group>
  );
}
