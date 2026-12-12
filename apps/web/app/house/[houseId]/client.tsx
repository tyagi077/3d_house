"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { LazyModelViewer } from "@/components/three/lazy";

export function HouseViewer({ url }: { url: string }) {
  return (
    <div>
      <LazyModelViewer url={url} autoRotate className="h-[360px] md:h-[480px]" />
      <p className="mt-2 text-center text-xs font-bold text-ink/45">Drag to rotate · scroll or pinch to zoom</p>
    </div>
  );
}

/** Counts a page view once per load (anonymous, rate-limited server-side). */
export function VisitPing({ id }: { id: string }) {
  useEffect(() => {
    api(`/api/houses/${id}/visit`, { method: "POST", body: { source: "link" } }).catch((e) =>
      console.warn("[dreamer-city] visit not recorded:", e),
    );
  }, [id]);
  return null;
}

export function ShareButton({ id, username }: { id: string; username: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const url = `${window.location.origin}/house/${id}`;
    const text = `@${username}'s house in Dreamer City`;
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // user closed the share sheet
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <button type="button" onClick={share} className="btn-secondary">
      {state === "copied" ? "Link copied!" : state === "failed" ? "Couldn't copy — use the address bar" : "Share"}
    </button>
  );
}
