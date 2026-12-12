"use client";

import Link from "next/link";
import { useState } from "react";
import { formatBytes, type AdminHouseDto, type AdminLogDto, type Paginated } from "@dreamer/shared";
import { useApi } from "@/lib/useApi";
import { formatDateTime } from "@/lib/format";
import { AdminTitle, HouseChip, LoadError, Loading } from "@/components/admin/ui";

export default function AssetsPage() {
  const houses = useApi<Paginated<AdminHouseDto>>("/api/admin/houses?pageSize=100");
  const [logPage, setLogPage] = useState(1);
  const logs = useApi<{ items: AdminLogDto[]; page: number }>(`/api/admin/logs?page=${logPage}`);

  if (houses.error) return <LoadError message={houses.error} onRetry={houses.reload} />;
  if (!houses.data) return <Loading />;
  const withModel = houses.data.items.filter((h) => h.hasModel);
  const totalBytes = withModel.reduce((a, h) => a + (h.modelFileSize ?? 0), 0);
  const tris = withModel.reduce((a, h) => a + (h.modelValidation?.triangleCount ?? 0), 0);

  return (
    <>
      <AdminTitle title="Models" />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="card !p-4"><p className="text-sm font-extrabold text-ink/55">Models</p><p className="font-display text-3xl font-extrabold">{withModel.length}</p></div>
        <div className="card !p-4"><p className="text-sm font-extrabold text-ink/55">Total size</p><p className="font-display text-3xl font-extrabold">{formatBytes(totalBytes)}</p></div>
        <div className="card !p-4"><p className="text-sm font-extrabold text-ink/55">Triangles</p><p className="font-display text-3xl font-extrabold">{tris.toLocaleString()}</p></div>
      </div>
      {houses.data.total > houses.data.items.length && (
        <p className="mb-3 text-sm font-bold text-ink/55">Showing the 100 most recently updated houses.</p>
      )}

      {withModel.length === 0 ? (
        <p className="card text-ink/60">No models uploaded yet.</p>
      ) : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream text-xs font-extrabold text-ink/55 uppercase">
              <tr>
                <th className="px-4 py-3">House</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Triangles</th>
                <th className="px-4 py-3">Check</th>
                <th className="px-4 py-3">Files</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e6d4]">
              {withModel.map((h) => {
                const v = h.modelValidation;
                return (
                  <tr key={h.id}>
                    <td className="px-4 py-3">
                      <Link href={`/admin/houses/${h.id}`} className="font-extrabold text-brand">{h.code}</Link>
                      <span className="block text-xs text-ink/55">@{h.instagramUsername}</span>
                    </td>
                    <td className="px-4 py-3"><HouseChip status={h.status} /></td>
                    <td className="px-4 py-3">v{h.modelVersion}</td>
                    <td className="px-4 py-3">{h.modelFileSize ? formatBytes(h.modelFileSize) : "—"}</td>
                    <td className="px-4 py-3">{v?.triangleCount.toLocaleString() ?? "—"}</td>
                    <td className="px-4 py-3">
                      {v?.ok ? <span className="font-bold text-[#15803d]">ok{v.warnings.length ? ` · ${v.warnings.length} warning(s)` : ""}</span> : <span className="font-bold text-[#b42318]">failed</span>}
                    </td>
                    <td className="px-4 py-3 text-xs font-extrabold">
                      {h.modelPreviewUrl && <a className="text-brand" href={h.modelPreviewUrl} download={`${h.code}-v${h.modelVersion}.glb`}>Draft .glb</a>}
                      {h.publicModelUrl && <a className="ml-3 text-brand" href={h.publicModelUrl} target="_blank" rel="noopener noreferrer">Public ↗</a>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-10 mb-3 font-display text-2xl font-extrabold">Audit log</h2>
      {logs.error ? (
        <LoadError message={logs.error} onRetry={logs.reload} />
      ) : !logs.data ? (
        <Loading />
      ) : (
        <div className="card">
          <ul className="space-y-2 text-sm">
            {logs.data.items.map((l) => (
              <li key={l.id} className="flex gap-3">
                <span className="w-40 shrink-0 text-xs font-bold text-ink/45">{formatDateTime(l.createdAt)}</span>
                <span className="font-bold">{l.adminName ?? "System"}</span>
                <span className="text-ink/65">{l.action}</span>
                <span className="truncate text-ink/40">{l.entityType}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-secondary !py-1 text-sm" disabled={logPage <= 1} onClick={() => setLogPage((p) => p - 1)}>← Newer</button>
            <button type="button" className="btn-secondary !py-1 text-sm" disabled={logs.data.items.length === 0} onClick={() => setLogPage((p) => p + 1)}>Older →</button>
          </div>
        </div>
      )}
    </>
  );
}
