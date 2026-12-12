"use client";

import { useState } from "react";
import {
  BLOCK_TYPES,
  BLOCK_TYPE_LABEL,
  DISTRICT_KINDS,
  type AdminBlockDto,
  type AdminDistrictDto,
  type AdminPlotDto,
  type BlockType,
  type DistrictKind,
} from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { ActionButton, AdminTitle, LoadError, Loading, PlotChip } from "@/components/admin/ui";
import { PlotMap } from "@/components/admin/PlotMap";

export default function CityAdminPage() {
  const districts = useApi<{ items: AdminDistrictDto[] }>("/api/admin/districts");
  const blocks = useApi<{ items: AdminBlockDto[] }>("/api/admin/blocks");
  const plots = useApi<{ items: AdminPlotDto[] }>("/api/admin/plots");
  const [cell, setCell] = useState<{ gridX: number; gridZ: number } | null>(null);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [plotId, setPlotId] = useState<string | null>(null);

  const reloadAll = async () => {
    await Promise.all([districts.reload(), blocks.reload(), plots.reload()]);
  };
  const error = districts.error ?? blocks.error ?? plots.error;
  if (error) return <LoadError message={error} onRetry={reloadAll} />;
  if (!districts.data || !blocks.data || !plots.data) return <Loading />;

  const block = blocks.data.items.find((b) => b.id === blockId) ?? null;
  const plot = plots.data.items.find((p) => p.id === plotId) ?? null;

  return (
    <>
      <AdminTitle title="City & plots" />
      <p className="-mt-3 mb-5 max-w-3xl text-sm text-ink/60">
        The city is a grid of blocks separated by roads. Click an empty cell (+) to add a block, a block to manage it,
        or a plot to edit it. Coordinates are fictional game-world metres. Changes appear in the 3D city on next load.
      </p>
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card !p-3">
          <PlotMap
            blocks={blocks.data.items}
            plots={plots.data.items}
            selectedPlotId={plotId}
            selectedBlockId={blockId}
            onSelect={(p) => { setPlotId(p.id); setBlockId(p.blockId); setCell(null); }}
            onBlockClick={(b) => { setBlockId(b.id); setPlotId(null); setCell(null); }}
            onCellClick={(gridX, gridZ) => { setCell({ gridX, gridZ }); setBlockId(null); setPlotId(null); }}
          />
        </section>
        <div className="space-y-6">
          {cell && <NewBlock cell={cell} districts={districts.data.items} onDone={async (id) => { await reloadAll(); setCell(null); setBlockId(id); }} />}
          {plot && <PlotEditor key={plot.id} plot={plot} onDone={async (deleted) => { await reloadAll(); if (deleted) setPlotId(null); }} />}
          {block && !plot && <BlockPanel key={block.id} block={block} plots={plots.data.items.filter((p) => p.blockId === block.id)} onDone={async (deleted) => { await reloadAll(); if (deleted) setBlockId(null); }} onPlot={setPlotId} />}
          {!cell && !block && !plot && <p className="card text-sm text-ink/60">Select something on the map.</p>}
          <Districts districts={districts.data.items} onDone={reloadAll} />
        </div>
      </div>
    </>
  );
}

function NewBlock({ cell, districts, onDone }: { cell: { gridX: number; gridZ: number }; districts: AdminDistrictDto[]; onDone: (id: string) => Promise<void> }) {
  const [districtId, setDistrictId] = useState(districts[0]?.id ?? "");
  const [type, setType] = useState<BlockType>("RESIDENTIAL");
  return (
    <section className="card space-y-3">
      <h2 className="font-display text-xl font-extrabold">New block at ({cell.gridX}, {cell.gridZ})</h2>
      <div>
        <label className="label" htmlFor="nb-d">Neighbourhood</label>
        <select id="nb-d" className="input" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="nb-t">Type</label>
        <select id="nb-t" className="input" value={type} onChange={(e) => setType(e.target.value as BlockType)}>
          {BLOCK_TYPES.map((t) => <option key={t} value={t}>{BLOCK_TYPE_LABEL[t]}</option>)}
        </select>
      </div>
      <ActionButton
        className="btn-primary !py-2"
        disabled={!districtId}
        onClick={async () => {
          const { block } = await api<{ block: { id: string } }>("/api/admin/blocks", { method: "POST", body: { ...cell, districtId, type, generatePlots: true } });
          await onDone(block.id);
        }}
      >
        Add block
      </ActionButton>
    </section>
  );
}

function BlockPanel({ block, plots, onDone, onPlot }: { block: AdminBlockDto; plots: AdminPlotDto[]; onDone: (deleted: boolean) => Promise<void>; onPlot: (id: string) => void }) {
  const canHavePlots = block.type === "RESIDENTIAL" || block.type === "VILLAGE";
  const [form, setForm] = useState({ localX: 0, localZ: 0, width: 14, depth: 20, rotationDeg: 0 });
  const num = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: Number(e.target.value) });
  return (
    <section className="card space-y-3">
      <h2 className="font-display text-xl font-extrabold">Block {block.code}</h2>
      <p className="text-sm text-ink/60">
        {block.districtName} · {BLOCK_TYPE_LABEL[block.type]} · grid ({block.gridX}, {block.gridZ}) · {block.occupiedCount}/{block.plotCount} plots in use
      </p>
      {plots.length > 0 && (
        <ul className="divide-y divide-[#f0e6d4] text-sm">
          {plots.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-1.5">
              <button type="button" className="font-extrabold text-brand" onClick={() => onPlot(p.id)}>{p.code}</button>
              <span className="text-ink/55">{p.width}×{p.depth} m</span>
              <PlotChip status={p.status} />
            </li>
          ))}
        </ul>
      )}
      {canHavePlots && (
        <details className="rounded-2xl bg-cream p-3">
          <summary className="cursor-pointer text-sm font-extrabold">Add a custom plot</summary>
          <p className="mt-2 text-xs text-ink/55">Position is relative to the block centre (metres, +Z = south). The usable area is 46 × 46 m.</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {([["localX", "X"], ["localZ", "Z"], ["width", "Width"], ["depth", "Depth"], ["rotationDeg", "Rotation °"]] as [keyof typeof form, string][]).map(([k, label]) => (
              <label key={k} className="font-bold">
                {label}
                <input type="number" className="input !py-1.5" value={form[k]} onChange={num(k)} step={k === "rotationDeg" ? 90 : 0.5} />
              </label>
            ))}
          </div>
          <div className="mt-2">
            <ActionButton
              className="btn-secondary !py-1.5 text-sm"
              onClick={async () => {
                await api("/api/admin/plots", {
                  method: "POST",
                  body: { blockId: block.id, localX: form.localX, localZ: form.localZ, width: form.width, depth: form.depth, rotationY: (form.rotationDeg * Math.PI) / 180 },
                });
                await onDone(false);
              }}
            >
              Add plot
            </ActionButton>
          </div>
        </details>
      )}
      <ActionButton
        className="btn-danger !py-1.5 text-sm"
        disabled={block.occupiedCount > 0}
        title={block.occupiedCount > 0 ? "Move the houses off this block first" : undefined}
        onClick={async () => {
          if (!window.confirm(`Delete block ${block.code} and its ${block.plotCount} empty plots?`)) return;
          await api(`/api/admin/blocks/${block.id}`, { method: "DELETE" });
          await onDone(true);
        }}
      >
        Delete block
      </ActionButton>
    </section>
  );
}

function PlotEditor({ plot, onDone }: { plot: AdminPlotDto; onDone: (deleted: boolean) => Promise<void> }) {
  const [width, setWidth] = useState(plot.width);
  const [depth, setDepth] = useState(plot.depth);
  const inUse = Boolean(plot.house);
  return (
    <section className="card space-y-3">
      <h2 className="font-display text-xl font-extrabold">Plot {plot.code}</h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <PlotChip status={plot.status} />
        <span className="text-ink/60">{plot.districtName} · block {plot.blockCode} · centre ({plot.x.toFixed(0)}, {plot.z.toFixed(0)})</span>
      </div>
      {plot.house && (
        <p className="text-sm">
          House: <a className="font-extrabold text-brand" href={`/admin/houses/${plot.house.id}`}>{plot.house.code} @{plot.house.instagramUsername}</a>
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 text-sm">
        <label className="font-bold">Width (m)<input type="number" className="input !py-1.5" value={width} min={4} max={46} step={0.5} onChange={(e) => setWidth(Number(e.target.value))} disabled={inUse} /></label>
        <label className="font-bold">Depth (m)<input type="number" className="input !py-1.5" value={depth} min={4} max={46} step={0.5} onChange={(e) => setDepth(Number(e.target.value))} disabled={inUse} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton className="btn-secondary !py-1.5 text-sm" disabled={inUse || (width === plot.width && depth === plot.depth)} onClick={async () => { await api(`/api/admin/plots/${plot.id}`, { method: "PATCH", body: { width, depth } }); await onDone(false); }}>
          Save size
        </ActionButton>
        {plot.status === "AVAILABLE" && (
          <ActionButton className="btn-secondary !py-1.5 text-sm" onClick={async () => { await api(`/api/admin/plots/${plot.id}`, { method: "PATCH", body: { status: "DISABLED" } }); await onDone(false); }}>
            Disable
          </ActionButton>
        )}
        {plot.status === "DISABLED" && (
          <ActionButton className="btn-secondary !py-1.5 text-sm" onClick={async () => { await api(`/api/admin/plots/${plot.id}`, { method: "PATCH", body: { status: "AVAILABLE" } }); await onDone(false); }}>
            Make available
          </ActionButton>
        )}
        <ActionButton
          className="btn-danger !py-1.5 text-sm"
          disabled={inUse}
          onClick={async () => {
            if (!window.confirm(`Delete plot ${plot.code}?`)) return;
            await api(`/api/admin/plots/${plot.id}`, { method: "DELETE" });
            await onDone(true);
          }}
        >
          Delete plot
        </ActionButton>
      </div>
      {inUse && <p className="text-xs font-bold text-ink/50">A house is on this plot, so it can&apos;t be resized, disabled or deleted.</p>}
    </section>
  );
}

const EMPTY_DISTRICT = { name: "", slug: "", kind: "RESIDENTIAL" as DistrictKind, color: "#7fd05a", description: "" };

function Districts({ districts, onDone }: { districts: AdminDistrictDto[]; onDone: () => Promise<void> }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_DISTRICT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const open = (d: AdminDistrictDto | null) => {
    setError(null);
    setEditing(d ? d.id : "new");
    setForm(d ? { name: d.name, slug: d.slug, kind: d.kind, color: d.color, description: d.description ?? "" } : EMPTY_DISTRICT);
  };
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (editing === "new") await api("/api/admin/districts", { method: "POST", body: form });
      else {
        const { slug: _slug, ...rest } = form;
        await api(`/api/admin/districts/${editing}`, { method: "PATCH", body: rest });
      }
      await onDone();
      setEditing(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold">Neighbourhoods</h2>
        <button type="button" className="text-sm font-extrabold text-brand" onClick={() => open(null)}>+ New</button>
      </div>
      <ul className="space-y-1.5 text-sm">
        {districts.map((d) => (
          <li key={d.id} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded" style={{ background: d.color }} />
            <button type="button" className="font-extrabold hover:text-brand" onClick={() => open(d)}>{d.name}</button>
            <span className="ml-auto text-ink/50">{d.blockCount} blocks · {d.plotCount} plots</span>
          </li>
        ))}
      </ul>
      {editing && (
        <div className="space-y-2 rounded-2xl bg-cream p-3 text-sm">
          <label className="block font-bold">Name<input className="input !py-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="block font-bold">
            Slug (used in plot codes; can&apos;t change later)
            <input className="input !py-1.5" value={form.slug} disabled={editing !== "new"} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="font-bold">Kind
              <select className="input !py-1.5" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as DistrictKind })}>
                {DISTRICT_KINDS.map((k) => <option key={k} value={k}>{k.toLowerCase()}</option>)}
              </select>
            </label>
            <label className="font-bold">Colour<input type="color" className="input !h-10 !p-1" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></label>
          </div>
          <label className="block font-bold">Description<textarea rows={2} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          {error && <p className="field-error">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-primary !py-1.5 text-sm" onClick={submit} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            <button type="button" className="btn-secondary !py-1.5 text-sm" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
