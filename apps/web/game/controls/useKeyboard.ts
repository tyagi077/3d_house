"use client";

import { useEffect } from "react";
import { useGame } from "@/stores/gameStore";
import { runtime } from "../runtime";
import { cycleCamera, toggleVehicle } from "../actions";

const GAME_KEYS = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Space", "ShiftLeft", "ShiftRight", "KeyQ", "KeyE", "PageUp", "PageDown",
]);

function typing(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
}

export function useKeyboard(onSearchFocus: () => void, onToast: (msg: string) => void) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (GAME_KEYS.has(e.code)) {
        e.preventDefault();
        runtime.input.keys.add(e.code);
      }
      if (e.repeat) return;
      const s = useGame.getState();
      switch (e.code) {
        case "KeyF":
        case "Enter": {
          const r = toggleVehicle();
          if (r === "moving") onToast("Slow down to get out");
          if (r === "summoned") onToast("Your car is here — press F to get in");
          break;
        }
        case "KeyE":
          if (s.cameraMode !== "free") {
            const r = toggleVehicle();
            if (r === "moving") onToast("Slow down to get out");
            if (r === "summoned") onToast("Your car is here — press E to get in");
          }
          break;
        case "KeyC":
          cycleCamera();
          break;
        case "KeyM":
          s.setPanel(s.panel === "map" ? null : "map");
          break;
        case "KeyG":
          s.setPanel(s.panel === "destinations" ? null : "destinations");
          break;
        case "KeyH":
          s.setPanel(s.panel === "help" ? null : "help");
          break;
        case "Slash":
          e.preventDefault();
          onSearchFocus();
          break;
        case "Escape":
          if (s.panel) s.setPanel(null);
          else if (s.selectedHouseId) s.selectHouse(null);
          else if (s.destination) s.setDestination(null);
          break;
      }
    };
    const up = (e: KeyboardEvent) => {
      runtime.input.keys.delete(e.code);
    };
    const blur = () => runtime.input.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [onSearchFocus, onToast]);
}
