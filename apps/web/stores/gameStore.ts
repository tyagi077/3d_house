import { create } from "zustand";
import type { CityLayout, ChunkPayload, PublicHouse } from "@dreamer/shared";
import type { CameraMode } from "@/game/runtime";

export type Quality = "high" | "low";

export interface Destination {
  label: string;
  x: number;
  z: number;
  houseId?: string;
}

interface ChunkState {
  status: "loading" | "loaded" | "error";
  houseIds: string[];
}

interface GameState {
  layout: CityLayout | null;
  layoutError: string | null;
  chunks: Record<string, ChunkState>;
  houses: Record<string, PublicHouse>;
  /** Chunks whose houses should currently be rendered. */
  activeChunks: string[];

  mode: "walk" | "drive";
  cameraMode: CameraMode;
  quality: Quality;
  nearCar: boolean;

  selectedHouseId: string | null;
  destination: Destination | null;
  panel: null | "map" | "destinations" | "help";

  setLayout: (l: CityLayout) => void;
  setLayoutError: (e: string | null) => void;
  setChunkLoading: (id: string) => void;
  setChunkLoaded: (c: ChunkPayload) => void;
  setChunkError: (id: string) => void;
  upsertHouse: (h: PublicHouse) => void;
  setActiveChunks: (ids: string[]) => void;
  setMode: (m: "walk" | "drive") => void;
  setCameraMode: (m: CameraMode) => void;
  setQuality: (q: Quality) => void;
  setNearCar: (v: boolean) => void;
  selectHouse: (id: string | null) => void;
  setDestination: (d: Destination | null) => void;
  setPanel: (p: GameState["panel"]) => void;
}

export const useGame = create<GameState>((set) => ({
  layout: null,
  layoutError: null,
  chunks: {},
  houses: {},
  activeChunks: [],
  mode: "walk",
  cameraMode: "third",
  quality: "high",
  nearCar: false,
  selectedHouseId: null,
  destination: null,
  panel: null,

  setLayout: (layout) => set({ layout, layoutError: null }),
  setLayoutError: (layoutError) => set({ layoutError }),
  setChunkLoading: (id) =>
    set((s) => ({ chunks: { ...s.chunks, [id]: { status: "loading", houseIds: s.chunks[id]?.houseIds ?? [] } } })),
  setChunkLoaded: (c) =>
    set((s) => {
      const houses = { ...s.houses };
      for (const h of c.houses) houses[h.id] = h;
      return { houses, chunks: { ...s.chunks, [c.id]: { status: "loaded", houseIds: c.houses.map((h) => h.id) } } };
    }),
  setChunkError: (id) =>
    set((s) => ({ chunks: { ...s.chunks, [id]: { status: "error", houseIds: s.chunks[id]?.houseIds ?? [] } } })),
  upsertHouse: (h) => set((s) => ({ houses: { ...s.houses, [h.id]: h } })),
  setActiveChunks: (activeChunks) =>
    set((s) =>
      s.activeChunks.length === activeChunks.length && s.activeChunks.every((c, i) => c === activeChunks[i])
        ? s
        : { activeChunks },
    ),
  setMode: (mode) => set({ mode }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setQuality: (quality) => set({ quality }),
  setNearCar: (nearCar) => set((s) => (s.nearCar === nearCar ? s : { nearCar })),
  selectHouse: (selectedHouseId) => set({ selectedHouseId }),
  setDestination: (destination) => set({ destination }),
  setPanel: (panel) => set({ panel }),
}));
