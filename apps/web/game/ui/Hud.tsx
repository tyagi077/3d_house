"use client";

import { useEffect, useState, type RefObject } from "react";
import Link from "next/link";
import { useGame } from "@/stores/gameStore";
import { formatDistance } from "@/lib/format";
import type { Scenery } from "../world/scenery";
import { useHudSnapshot } from "./useHudSnapshot";
import { Minimap } from "./Minimap";
import { FullMap } from "./FullMap";
import { SearchBox } from "./SearchBox";
import { DestinationMenu, HelpOverlay, HouseDetailsPanel, NavigationBanner } from "./Panels";
import { ActionButtons, Joystick } from "./Controls";

export function Hud({
  scenery,
  searchRef,
  onToast,
}: {
  scenery: Scenery;
  searchRef: RefObject<HTMLInputElement | null>;
  onToast: (m: string) => void;
}) {
  const snap = useHudSnapshot();
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  const mode = useGame((s) => s.mode);
  const quality = useGame((s) => s.quality);
  const setQuality = useGame((s) => s.setQuality);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    if (!localStorage.getItem("dc_help_seen")) {
      localStorage.setItem("dc_help_seen", "1");
      setPanel("help");
    }
  }, [setPanel]);

  const status = [
    snap.nearest && snap.nearest.distance < 400
      ? `@${snap.nearest.house.instagramUsername} · 🏠 ${formatDistance(snap.nearest.distance)}`
      : snap.districtName ?? "Dreamer City",
    mode === "drive" || snap.speedKmh > 0 ? `${snap.speedKmh} km/h` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="pointer-events-none absolute inset-0 z-10 [&>*]:pointer-events-auto">
      {/* top-left: back + search */}
      <div className="absolute left-3 top-3 flex items-center gap-2">
        <Link
          href="/"
          className="grid h-11 w-11 place-items-center rounded-full bg-white/95 text-xl font-black shadow-lg"
          aria-label="Back to home"
        >
          ‹
        </Link>
        <SearchBox inputRef={searchRef} />
      </div>

      {/* status pill */}
      <div className="absolute left-1/2 top-3 -translate-x-1/2 max-sm:top-[62px]">
        <div className="pointer-events-none whitespace-nowrap rounded-full bg-white/95 px-4 py-2 text-[14px] font-extrabold text-[#1d2433] shadow-lg">
          {status}
        </div>
      </div>

      {/* minimap */}
      <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
        <Minimap snap={snap} />
        <div className="flex gap-1.5">
          <button
            className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold shadow"
            onClick={() => setPanel("help")}
            title="Controls (H)"
          >
            ❔ Help
          </button>
          <button
            className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold shadow"
            onClick={() => setQuality(quality === "high" ? "low" : "high")}
            title="Graphics quality"
          >
            {quality === "high" ? "✨ High" : "⚡ Fast"}
          </button>
        </div>
      </div>

      <NavigationBanner snap={snap} />
      <HouseDetailsPanel />

      {/* bottom-left joystick (touch) */}
      {touch && (
        <div className="absolute bottom-6 left-5">
          <Joystick />
        </div>
      )}

      {/* bottom-right actions */}
      <div className="absolute bottom-6 right-4">
        <ActionButtons onToast={onToast} touch={touch} />
      </div>

      {!touch && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/35 px-3 py-1 text-[11px] font-semibold text-white">
          WASD move · Shift run/boost · Space jump/brake · E car · C camera · M map · drag to look
        </div>
      )}

      {panel === "map" && <FullMap scenery={scenery} snap={snap} onClose={() => setPanel(null)} />}
      {panel === "destinations" && <DestinationMenu scenery={scenery} onClose={() => setPanel(null)} />}
      {panel === "help" && <HelpOverlay onClose={() => setPanel(null)} />}
    </div>
  );
}
