"use client";

// WebGL components load only in the browser, after the page itself.
import dynamic from "next/dynamic";

export const LazyCityPreview = dynamic(() => import("./CityPreview"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm font-extrabold text-ink/50">Loading 3D…</div>,
});

export const LazyCityPlacementPreview = dynamic(() => import("@/components/admin/CityPlacementPreview"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm font-extrabold text-ink/50">Loading city…</div>,
});

export const LazyModelViewer = dynamic(() => import("./ModelViewer"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[420px] place-items-center rounded-3xl bg-[#e4f1ff] text-sm font-extrabold text-ink/50">
      Loading 3D viewer…
    </div>
  ),
});
