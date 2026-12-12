"use client";

import { useState } from "react";
import Link from "next/link";
import { useGame } from "@/stores/gameStore";
import { SITE_URL } from "@/lib/config";
import { formatDate, formatDistance } from "@/lib/format";
import type { Scenery } from "../world/scenery";
import { directionHint, navigateToHouse, teleportTo, visitHouse } from "../navigation";
import { runtime } from "../runtime";
import type { HudSnapshot } from "./useHudSnapshot";

/** Selected house card: username, name, ID, district, date, visit & share. */
export function HouseDetailsPanel() {
  const id = useGame((s) => s.selectedHouseId);
  const house = useGame((s) => (id ? s.houses[id] : null));
  const selectHouse = useGame((s) => s.selectHouse);
  const [copied, setCopied] = useState(false);
  if (!house) return null;
  const url = `${SITE_URL}/house/${house.id}`;

  const share = async () => {
    const data = { title: `${house.houseName} in Dreamer City`, text: `Visit @${house.instagramUsername}'s house in Dreamer City`, url };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* user cancelled share sheet */
    }
  };

  return (
    <div className="absolute bottom-4 left-1/2 z-30 w-[min(440px,calc(100vw-24px))] -translate-x-1/2 rounded-3xl bg-[#fff8ec] p-4 shadow-2xl max-sm:bottom-40">
      <button
        onClick={() => selectHouse(null)}
        className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white text-sm font-bold shadow"
        aria-label="Close"
      >
        ✕
      </button>
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl text-2xl" style={{ background: house.district?.color ?? "#ff6a3d" }}>
          🏠
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-extrabold">@{house.instagramUsername}</p>
          <p className="truncate text-sm font-semibold text-slate-600">{house.houseName}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-white p-2">
          <dt className="text-slate-500">House ID</dt>
          <dd className="font-bold">{house.id}</dd>
        </div>
        <div className="rounded-xl bg-white p-2">
          <dt className="text-slate-500">District</dt>
          <dd className="truncate font-bold">{house.district?.name ?? "—"}</dd>
        </div>
        <div className="rounded-xl bg-white p-2">
          <dt className="text-slate-500">Added</dt>
          <dd className="font-bold">{formatDate(house.publishedAt)}</dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button className="btn-primary !px-2 text-sm" onClick={() => visitHouse(house)}>
          Visit house
        </button>
        <button className="btn-secondary !px-2 text-sm" onClick={() => navigateToHouse(house)}>
          🧭 Navigate
        </button>
        <button className="btn-secondary !px-2 text-sm" onClick={share}>
          {copied ? "Link copied!" : "Share"}
        </button>
      </div>
      <Link href={`/house/${house.id}`} className="mt-2 block text-center text-xs font-semibold text-slate-500 underline">
        Open house page
      </Link>
    </div>
  );
}

/** Navigation banner: destination, distance, ETA and a turn hint. */
export function NavigationBanner({ snap }: { snap: HudSnapshot }) {
  const destination = useGame((s) => s.destination);
  const setDestination = useGame((s) => s.setDestination);
  const houses = useGame((s) => s.houses);
  const mode = useGame((s) => s.mode);
  if (!destination) return null;
  const d = Math.hypot(destination.x - snap.x, destination.z - snap.z);
  const speed = mode === "drive" ? Math.max(8, Math.abs(runtime.car.speed)) : 4.6;
  const hint = directionHint(snap.x, snap.z, snap.heading, destination.x, destination.z);
  const arrived = d < 10;
  const house = destination.houseId ? houses[destination.houseId] : null;

  return (
    <div className="absolute left-1/2 top-[68px] z-30 flex w-[min(460px,calc(100vw-24px))] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#fff8ec] p-2.5 pr-3 shadow-xl max-sm:top-[120px]">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#ff6a3d] text-2xl text-white">{arrived ? "✓" : hint.arrow}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg font-extrabold leading-tight">{destination.label}</p>
        <p className="text-sm font-bold text-[#ff6a3d]">
          {arrived ? "You have arrived" : `${formatDistance(d)} · ${Math.ceil(d / speed)} s · ${hint.text}`}
        </p>
      </div>
      {arrived && house ? (
        <button className="btn-primary !py-1.5 text-sm" onClick={() => visitHouse(house)}>
          Look
        </button>
      ) : null}
      <button className="grid h-8 w-8 place-items-center rounded-full bg-white text-sm font-bold shadow" onClick={() => setDestination(null)} aria-label="Cancel navigation">
        ✕
      </button>
    </div>
  );
}

/** "Where to?" menu with landmarks; pick one to get directions or fly. */
export function DestinationMenu({ scenery, onClose }: { scenery: Scenery; onClose: () => void }) {
  const setDestination = useGame((s) => s.setDestination);
  return (
    <div className="absolute inset-x-0 top-1/2 z-40 mx-auto w-[min(460px,calc(100vw-24px))] -translate-y-1/2 rounded-3xl bg-[#fff8ec] p-5 shadow-2xl">
      <h2 className="font-display text-2xl font-extrabold">🧭 Where to?</h2>
      <p className="text-sm font-semibold text-slate-500">Get in the car and follow the arrow — or fly straight there.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {scenery.landmarks.map((l) => (
          <div key={l.id} className="rounded-2xl bg-white p-2 shadow-sm">
            <p className="px-1 font-extrabold">
              {l.icon} {l.label}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <button
                className="flex-1 rounded-full bg-[#ff6a3d] px-2 py-1 text-xs font-bold text-white"
                onClick={() => {
                  setDestination({ label: l.label, x: l.x, z: l.z });
                  onClose();
                }}
              >
                Directions
              </button>
              <button
                className="flex-1 rounded-full bg-slate-100 px-2 py-1 text-xs font-bold"
                onClick={() => {
                  teleportTo(l.x, l.z);
                  onClose();
                }}
              >
                Fly
              </button>
            </div>
          </div>
        ))}
      </div>
      <button className="btn-secondary mt-4 w-full" onClick={onClose}>
        ✕ Close
      </button>
    </div>
  );
}

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["W A S D / arrows", "Walk or drive"],
    ["Shift", "Run · rocket boost in the car"],
    ["Space", "Jump · brake in the car"],
    ["E or F", "Get in / out of the car (calls it if far away)"],
    ["Drag mouse", "Look around · wheel to zoom"],
    ["C", "Switch camera: follow → aerial → free"],
    ["Q / E", "Free camera down / up"],
    ["M", "City map"],
    ["G", "Destinations"],
    ["/", "Search houses"],
    ["Esc", "Close panels"],
  ];
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-[#fff8ec] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-2xl font-extrabold">How to play</h2>
        <p className="mt-1 text-sm text-slate-600">
          Explore the city, find your friends&apos; houses and click any house to see who lives there. On a phone, use the
          joystick and buttons.
        </p>
        <table className="mt-4 w-full text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-orange-100">
                <td className="py-1.5 pr-3 font-bold">{k}</td>
                <td className="py-1.5 text-slate-600">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn-primary mt-5 w-full" onClick={onClose}>
          Let&apos;s explore
        </button>
      </div>
    </div>
  );
}
