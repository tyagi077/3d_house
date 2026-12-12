"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_MAX_MODEL_BYTES,
  formatBytes,
  type AdminBlockDto,
  type AdminHouseDto,
  type AdminPlotDto,
  type ModelValidationReport,
  type UploadSlot,
} from "@dreamer/shared";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { uploadToSlot } from "@/lib/upload";
import { quickCheckGlb } from "@/lib/glb-check";
import { formatDateTime, cx } from "@/lib/format";
import { ActionButton, AdminTitle, ConfirmByTyping, HouseChip, LoadError, Loading, PlotChip } from "@/components/admin/ui";
import { PlotMap } from "@/components/admin/PlotMap";
import { LazyCityPlacementPreview, LazyModelViewer } from "@/components/three/lazy";
import type { Placement } from "@/components/admin/CityPlacementPreview";

type HouseRes = { house: AdminHouseDto; publishProblems: string[] };

const DEG = 180 / Math.PI;
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

function placementOf(h: AdminHouseDto): Placement {
  return { offsetX: h.offsetX, offsetZ: h.offsetZ, positionY: h.position.y, rotationOffset: h.rotationOffset, scale: h.scale };
}

/** Same maths as the API's modelFootprint(): footprint of the scaled, rotated model in plot space. */
function footprint(v: ModelValidationReport | null, p: Placement) {
  if (!v?.bounds) return null;
  const { min, max } = v.bounds;
  const c = Math.cos(p.rotationOffset);
  const s = Math.sin(p.rotationOffset);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const x of [min[0], max[0]])
    for (const z of [min[2], max[2]]) {
      const rx = (x * c + z * s) * p.scale;
      const rz = (-x * s + z * c) * p.scale;
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz); maxZ = Math.max(maxZ, rz);
    }
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ };
}

export default function HouseEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, reload, setData } = useApi<HouseRes>(`/api/admin/houses/${id}`);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return <Editor key={data.house.id} res={data} onChange={setData} />;
}

function Editor({ res, onChange }: { res: HouseRes; onChange: (r: HouseRes) => void }) {
  const router = useRouter();
  const h = res.house;
  const [placement, setPlacement] = useState<Placement>(placementOf(h));
  const saved = placementOf(h);
  const dirty = (Object.keys(saved) as (keyof Placement)[]).some((k) => Math.abs(saved[k] - placement[k]) > 1e-6);
  const [view, setView] = useState<"model" | "city">("model");

  // Server is the source of truth after each save.
  useEffect(() => setPlacement(placementOf(h)), [h.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const fp = footprint(h.modelValidation, placement);
  const fits =
    fp && h.plot
      ? Math.abs((fp.minX + fp.maxX) / 2 + placement.offsetX) + fp.width / 2 <= h.plot.width / 2 + 0.01 &&
        Math.abs((fp.minZ + fp.maxZ) / 2 + placement.offsetZ) + fp.depth / 2 <= h.plot.depth / 2 + 0.01
      : null;

  const save = async () => onChange(await api<HouseRes>(`/api/admin/houses/${h.id}`, { method: "PATCH", body: placement }));

  return (
    <>
      <Link href="/admin/houses" className="text-sm font-extrabold text-brand">← Houses</Link>
      <AdminTitle title={`${h.code} · @${h.instagramUsername}`}>
        <HouseChip status={h.status} />
        {h.status === "PUBLISHED" ? (
          <>
            <Link href={`/house/${h.code}`} target="_blank" className="btn-secondary !py-2">Public page ↗</Link>
            <Link href={`/explore?house=${h.code}`} target="_blank" className="btn-secondary !py-2">In the city ↗</Link>
            <ActionButton
              className="btn-secondary !py-2"
              onClick={async () => {
                if (!window.confirm(`Take ${h.code} out of the public city? It keeps its plot and model.`)) return;
                onChange(await api<HouseRes>(`/api/admin/houses/${h.id}/unpublish`, { method: "POST" }));
              }}
            >
              Unpublish
            </ActionButton>
          </>
        ) : (
          <ActionButton
            className="btn-primary !py-2"
            disabled={res.publishProblems.length > 0 || dirty}
            title={dirty ? "Save the placement first" : res.publishProblems[0]}
            onClick={async () => onChange(await api<HouseRes>(`/api/admin/houses/${h.id}/publish`, { method: "POST" }))}
          >
            {h.status === "UNPUBLISHED" ? "Republish" : "Publish to the city"}
          </ActionButton>
        )}
      </AdminTitle>

      {h.submissionId && (
        <p className="-mt-4 mb-5 text-sm font-bold text-ink/55">
          From submission{" "}
          <Link href={`/admin/submissions/${h.submissionId}`} className="text-brand">{h.submissionCode}</Link> — open it to see the photos.
        </p>
      )}

      {res.publishProblems.length > 0 && (
        <div className="card mb-6 !bg-[#fff8e1] ring-[#f6e2a6]">
          <p className="font-extrabold text-ink">{h.status === "PUBLISHED" ? "Needs attention" : "Before publishing"}</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-ink/75">
            {res.publishProblems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <section className="card !p-3">
            <div className="mb-3 flex gap-2 px-2 pt-1">
              {(["model", "city"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  disabled={v === "city" && !h.plot}
                  title={v === "city" && !h.plot ? "Assign a plot first" : undefined}
                  className={cx("rounded-full px-4 py-1.5 text-sm font-extrabold disabled:opacity-40", view === v ? "bg-ink text-white" : "bg-cream text-ink/70")}
                >
                  {v === "model" ? "Model on plot" : "In the city"}
                </button>
              ))}
              {dirty && <span className="ml-auto self-center text-xs font-extrabold text-[#b45309]">Unsaved placement</span>}
            </div>
            {!h.modelPreviewUrl ? (
              <div className="grid h-[440px] place-items-center rounded-3xl bg-[#e4f1ff] p-6 text-center font-bold text-ink/55">
                No model yet — upload the .glb you made in Blender.
              </div>
            ) : view === "model" || !h.plot ? (
              <LazyModelViewer
                url={h.modelPreviewUrl}
                showGrid
                footprint={h.plot ? { width: h.plot.width, depth: h.plot.depth } : null}
                transform={{ scale: placement.scale, rotationY: placement.rotationOffset, positionY: placement.positionY, offsetX: placement.offsetX, offsetZ: placement.offsetZ }}
                className="h-[440px]"
              />
            ) : (
              <div className="h-[440px] overflow-hidden rounded-3xl">
                <LazyCityPlacementPreview modelUrl={h.modelPreviewUrl} plot={h.plot} placement={placement} excludeHouseCode={h.code} />
              </div>
            )}
            <p className="px-2 pt-2 text-xs font-bold text-ink/45">
              Orange outline = plot. Dark strip = street side (the model&apos;s front, Blender −Y / glTF +Z, should face it). Grid squares are 1 m.
            </p>
          </section>
          <ModelUpload house={h} onChange={onChange} />
        </div>

        <div className="space-y-6">
          <PlacementPanel house={h} placement={placement} setPlacement={setPlacement} fp={fp} fits={fits} dirty={dirty} onSave={save} onReset={() => setPlacement(saved)} />
          <PlotPanel house={h} onChange={onChange} />
          <DetailsPanel house={h} onChange={onChange} />
          <section className="card space-y-3">
            <h2 className="font-display text-xl font-extrabold">Danger zone</h2>
            <ConfirmByTyping
              code={h.code}
              label="Delete house"
              description={`Deletes ${h.code} and its models and frees its plot. The submission (and its photos) stays.`}
              onConfirm={async (typed) => {
                await api(`/api/admin/houses/${h.id}`, { method: "DELETE", body: { confirm: typed } });
                router.replace("/admin/houses");
              }}
            />
          </section>
        </div>
      </div>
    </>
  );
}

function ModelUpload({ house, onChange }: { house: AdminHouseDto; onChange: (r: HouseRes) => void }) {
  const [phase, setPhase] = useState<"idle" | "checking" | "uploading" | "validating">("idle");
  const [progress, setProgress] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [report, setReport] = useState<ModelValidationReport | null>(house.modelValidation);
  useEffect(() => setReport(house.modelValidation), [house.modelValidation]);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setErrors([]);
    setPhase("checking");
    try {
      const check = await quickCheckGlb(file, DEFAULT_MAX_MODEL_BYTES);
      if (!check.ok) {
        setErrors(check.errors);
        return;
      }
      setPhase("uploading");
      setProgress(0.01);
      const { upload: slot } = await api<{ upload: UploadSlot }>("/api/admin/uploads/model-url", {
        method: "POST",
        body: { houseId: house.id, size: file.size, fileName: file.name },
      });
      await uploadToSlot(slot, file, setProgress);
      setPhase("validating");
      const r = await api<HouseRes & { report: ModelValidationReport }>(`/api/admin/houses/${house.id}/model`, {
        method: "POST",
        body: { key: slot.key },
      });
      setReport(r.report);
      onChange({ house: r.house, publishProblems: r.publishProblems });
    } catch (e) {
      if (e instanceof ApiError && e.code === "MODEL_INVALID" && e.details) {
        const rep = e.details as ModelValidationReport;
        setReport(rep);
        setErrors(rep.errors);
      } else setErrors([errorMessage(e)]);
    } finally {
      setPhase("idle");
    }
  };

  const busy = phase !== "idle";
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold">House model</h2>
          <p className="text-sm text-ink/55">
            {house.hasModel
              ? `Version ${house.modelVersion} · ${house.modelFileSize ? formatBytes(house.modelFileSize) : ""}${house.status === "PUBLISHED" ? " · replacing it updates the live city immediately" : ""}`
              : "Self-contained .glb exported from Blender (Draco/KTX2/meshopt supported)."}
          </p>
        </div>
        <label className={cx("btn-primary cursor-pointer", busy && "pointer-events-none opacity-60")}>
          {phase === "checking" ? "Checking…" : phase === "uploading" ? `Uploading ${Math.round(progress * 100)}%` : phase === "validating" ? "Validating…" : house.hasModel ? "Replace model" : "Upload .glb"}
          <input type="file" accept=".glb,model/gltf-binary" className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {phase === "uploading" && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-cream" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-brand transition-[width]" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      {errors.length > 0 && (
        <ul role="alert" className="mt-3 list-disc rounded-2xl bg-[#fff1f0] py-3 pr-3 pl-8 text-sm font-bold text-[#b42318]">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {report && (
        <div className="mt-4">
          <p className="text-xs font-extrabold text-ink/45 uppercase">
            Validation {report.ok ? "passed" : "failed"} · {formatDateTime(report.checkedAt)}
          </p>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-sm sm:grid-cols-6">
            {([
              ["Size", formatBytes(report.fileSize)],
              ["Triangles", report.triangleCount.toLocaleString()],
              ["Meshes", report.meshCount],
              ["Materials", report.materialCount],
              ["Textures", report.textureCount],
              ["Bounds (m)", report.size ? report.size.map((n) => n.toFixed(1)).join(" × ") : "—"],
            ] as [string, string | number][]).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-cream p-2">
                <dt className="text-[11px] font-extrabold text-ink/45">{k}</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          {report.extensionsUsed.length > 0 && <p className="mt-2 text-xs text-ink/55">Extensions: {report.extensionsUsed.join(", ")}</p>}
          {report.warnings.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-sm text-[#a16207]">
              {report.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const id = `s-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-extrabold text-ink">{label}</label>
        <span className="flex items-center gap-1">
          <input
            type="number"
            className="input !w-24 !px-2 !py-1 text-right text-sm"
            value={round(value, 3)}
            step={step}
            min={min}
            max={max}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
            }}
            aria-label={`${label} value`}
          />
          {unit && <span className="text-xs font-bold text-ink/50">{unit}</span>}
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[#ff6a3d]" />
    </div>
  );
}

function PlacementPanel({
  house,
  placement,
  setPlacement,
  fp,
  fits,
  dirty,
  onSave,
  onReset,
}: {
  house: AdminHouseDto;
  placement: Placement;
  setPlacement: (p: Placement) => void;
  fp: ReturnType<typeof footprint>;
  fits: boolean | null;
  dirty: boolean;
  onSave: () => Promise<void>;
  onReset: () => void;
}) {
  const set = (patch: Partial<Placement>) => setPlacement({ ...placement, ...patch });
  const v = house.modelValidation;
  const halfW = house.plot ? house.plot.width / 2 : 20;
  const halfD = house.plot ? house.plot.depth / 2 : 20;

  const fitToPlot = () => {
    if (!v?.bounds || !house.plot) return;
    const unit = footprint(v, { ...placement, scale: 1 })!;
    const scale = round(Math.min((house.plot.width - 1) / unit.width, (house.plot.depth - 1) / unit.depth), 3);
    set({
      scale,
      offsetX: round(-((unit.minX + unit.maxX) / 2) * scale),
      offsetZ: round(-((unit.minZ + unit.maxZ) / 2) * scale),
    });
  };
  const snapToGround = () => v?.bounds && set({ positionY: round(-v.bounds.min[1] * placement.scale, 3) });

  return (
    <section className="card space-y-4">
      <h2 className="font-display text-xl font-extrabold">Placement</h2>
      <div>
        <p className="mb-1 text-sm font-extrabold">Facing</p>
        <div className="flex flex-wrap gap-1.5">
          {[0, 90, 180, -90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => set({ rotationOffset: d / DEG })}
              className={cx("rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-[#eadfca]", Math.abs(placement.rotationOffset * DEG - d) < 0.5 ? "bg-ink text-white" : "bg-white")}
            >
              {d === 0 ? "Front → street" : `${d}°`}
            </button>
          ))}
        </div>
      </div>
      <Slider label="Rotation" value={round(placement.rotationOffset * DEG, 1)} min={-180} max={180} step={1} unit="°" onChange={(d) => set({ rotationOffset: d / DEG })} />
      <Slider label="Scale" value={placement.scale} min={0.05} max={5} step={0.01} unit="×" onChange={(s) => set({ scale: s })} />
      <Slider label="Ground height" value={placement.positionY} min={-10} max={20} step={0.01} unit="m" onChange={(y) => set({ positionY: y })} />
      <Slider label="Offset left / right" value={placement.offsetX} min={-halfW} max={halfW} step={0.05} unit="m" onChange={(x) => set({ offsetX: x })} />
      <Slider label="Offset back / front" value={placement.offsetZ} min={-halfD} max={halfD} step={0.05} unit="m" onChange={(z) => set({ offsetZ: z })} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary !py-1.5 text-sm" onClick={fitToPlot} disabled={!v?.bounds || !house.plot}>Fit to plot</button>
        <button type="button" className="btn-secondary !py-1.5 text-sm" onClick={snapToGround} disabled={!v?.bounds}>Snap to ground</button>
      </div>

      {fp && (
        <p className={cx("rounded-xl p-2 text-sm font-bold", fits === false ? "bg-[#fff1f0] text-[#b42318]" : "bg-cream text-ink/70")}>
          Footprint {fp.width.toFixed(1)} × {fp.depth.toFixed(1)} m
          {house.plot ? ` on a ${house.plot.width} × ${house.plot.depth} m plot — ${fits ? "fits ✓" : "does not fit"}` : ""}
        </p>
      )}

      <div className="flex gap-2 border-t border-[#f0e6d4] pt-3">
        <ActionButton className="btn-primary !py-2" disabled={!dirty} onClick={onSave}>Save placement</ActionButton>
        <button type="button" className="btn-secondary !py-2" disabled={!dirty} onClick={onReset}>Reset</button>
      </div>
      {house.status === "PUBLISHED" && <p className="text-xs font-bold text-ink/50">Saved changes apply to the live city straight away.</p>}
    </section>
  );
}

function PlotPanel({ house, onChange }: { house: AdminHouseDto; onChange: (r: HouseRes) => void }) {
  const [picking, setPicking] = useState(!house.plot);
  const [selected, setSelected] = useState<AdminPlotDto | null>(null);
  const plots = useApi<{ items: AdminPlotDto[] }>(picking ? "/api/admin/plots" : null);
  const blocks = useApi<{ items: AdminBlockDto[] }>(picking ? "/api/admin/blocks" : null);

  const fpFor = useMemo(() => {
    const v = house.modelValidation;
    return v?.bounds ? footprint(v, placementOf(house)) : null;
  }, [house]);

  const assign = async (plotId: string | null) => {
    onChange(await api<HouseRes>(`/api/admin/houses/${house.id}`, { method: "PATCH", body: { plotId } }));
    setSelected(null);
    setPicking(false);
    plots.reload();
  };

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold">Plot</h2>
        {house.plot && (
          <button type="button" className="text-sm font-extrabold text-brand" onClick={() => setPicking((p) => !p)}>
            {picking ? "Close map" : "Change plot"}
          </button>
        )}
      </div>
      {house.plot ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong>{house.plot.code}</strong>
          <span className="text-ink/60">{house.plot.districtName} · {house.plot.width} × {house.plot.depth} m</span>
          <PlotChip status={house.plot.status} />
        </div>
      ) : (
        <p className="text-sm text-ink/60">Not on a plot yet. Pick a green (available) plot on the map.</p>
      )}

      {picking && (
        <>
          {plots.error || blocks.error ? (
            <LoadError message={plots.error ?? blocks.error ?? ""} onRetry={() => { plots.reload(); blocks.reload(); }} />
          ) : !plots.data || !blocks.data ? (
            <Loading label="Loading plots…" />
          ) : (
            <PlotMap
              blocks={blocks.data.items}
              plots={plots.data.items}
              selectedPlotId={selected?.id}
              highlightPlotId={house.plot?.id}
              canSelect={(p) => p.status === "AVAILABLE"}
              onSelect={setSelected}
            />
          )}
          {selected && (
            <div className="rounded-2xl bg-cream p-3 text-sm">
              <p>
                <strong>{selected.code}</strong> · {selected.districtName} · {selected.width} × {selected.depth} m
              </p>
              {fpFor && (fpFor.width > selected.width || fpFor.depth > selected.depth) && (
                <p className="font-bold text-[#b45309]">
                  The model ({fpFor.width.toFixed(1)} × {fpFor.depth.toFixed(1)} m) is bigger than this plot — you&apos;ll need to adjust scale.
                </p>
              )}
              <div className="mt-2 flex gap-2">
                <ActionButton className="btn-primary !py-1.5 text-sm" onClick={() => assign(selected.id)}>
                  {house.plot ? "Move here" : "Assign this plot"}
                </ActionButton>
                <button type="button" className="btn-secondary !py-1.5 text-sm" onClick={() => setSelected(null)}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}

      {house.plot && house.status !== "PUBLISHED" && (
        <ActionButton className="btn-secondary !py-1.5 text-sm" onClick={() => assign(null)}>Release plot</ActionButton>
      )}
    </section>
  );
}

function DetailsPanel({ house, onChange }: { house: AdminHouseDto; onChange: (r: HouseRes) => void }) {
  const [houseName, setName] = useState(house.houseName);
  const [instagramUsername, setIg] = useState(house.instagramUsername);
  const dirty = houseName !== house.houseName || instagramUsername !== house.instagramUsername;
  return (
    <section className="card space-y-3">
      <h2 className="font-display text-xl font-extrabold">Label</h2>
      <div>
        <label className="label" htmlFor="d-ig">Instagram username (shown above the house)</label>
        <input id="d-ig" className="input" value={instagramUsername} onChange={(e) => setIg(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="d-name">House name</label>
        <input id="d-name" className="input" value={houseName} onChange={(e) => setName(e.target.value)} />
      </div>
      <ActionButton
        className="btn-secondary !py-1.5 text-sm"
        disabled={!dirty}
        onClick={async () => onChange(await api<HouseRes>(`/api/admin/houses/${house.id}`, { method: "PATCH", body: { houseName, instagramUsername } }))}
      >
        Save label
      </ActionButton>
    </section>
  );
}
