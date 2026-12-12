"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { PublicHouse } from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { visitHouse } from "../navigation";

/** Search by @username, house name or DREAM-ID; picking a result flies there. */
export function SearchBox({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PublicHouse[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults(null);
      setError(null);
      return;
    }
    const t = setTimeout(() => {
      ctrl.current?.abort();
      const c = new AbortController();
      ctrl.current = c;
      setLoading(true);
      api<{ items: PublicHouse[] }>(`/api/houses/search?q=${encodeURIComponent(term)}`, { signal: c.signal })
        .then((r) => {
          setResults(r.items);
          setError(null);
        })
        .catch((e) => {
          if ((e as Error).name !== "AbortError") setError(errorMessage(e));
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const pick = (h: PublicHouse) => {
    visitHouse(h);
    setOpen(false);
    setQ("");
    inputRef.current?.blur();
  };

  return (
    <div className="relative w-[min(340px,calc(100vw-180px))] max-sm:w-[calc(100vw-160px)]">
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === "Enter" && results?.[0]) pick(results[0]);
        }}
        placeholder="Search @username or house…"
        className="h-11 w-full rounded-full border-0 bg-white/95 pl-10 pr-4 text-[15px] font-semibold text-slate-800 shadow-lg outline-none ring-2 ring-transparent focus:ring-[#ff6a3d]"
        aria-label="Search houses"
      />
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg">🔎</span>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-40 max-h-80 overflow-auto rounded-2xl bg-white p-1.5 shadow-2xl">
          {loading && <div className="p-3 text-sm text-slate-500">Searching…</div>}
          {error && <div className="p-3 text-sm text-red-600">{error}</div>}
          {!loading && !error && results?.length === 0 && (
            <div className="p-3 text-sm text-slate-500">No published house matches “{q.trim()}”.</div>
          )}
          {results?.map((h) => (
            <button
              key={h.id}
              onClick={() => pick(h)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-orange-50"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fff1e8] text-lg">🏠</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-extrabold">@{h.instagramUsername}</span>
                <span className="block truncate text-xs text-slate-500">
                  {h.houseName} · {h.district?.name ?? "Dreamer City"} · {h.id}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
