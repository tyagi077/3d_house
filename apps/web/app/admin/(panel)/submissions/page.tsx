"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  HOUSE_TYPE_LABEL,
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABEL,
  type AdminSubmissionRow,
  type Paginated,
} from "@dreamer/shared";
import { useApi } from "@/lib/useApi";
import { formatDate } from "@/lib/format";
import { AdminTitle, LoadError, Loading, SubmissionChip } from "@/components/admin/ui";

export default function SubmissionsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SubmissionsList />
    </Suspense>
  );
}

function SubmissionsList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get("status") ?? "";
  const removal = params.get("removal") === "1";
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);

  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  if (removal) qs.set("removal", "1");
  if (q) qs.set("q", q);
  qs.set("page", String(page));
  qs.set("pageSize", "25");
  const { data, error, loading, reload } = useApi<Paginated<AdminSubmissionRow>>(`/api/admin/submissions?${qs}`);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!("page" in patch)) next.delete("page");
    router.replace(`${pathname}?${next}`);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <AdminTitle title="Submissions" />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go({ q: search.trim() || null });
          }}
        >
          <input className="input !py-2" placeholder="@username, name or SUB-00001" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search submissions" />
          <button className="btn-secondary !py-2">Search</button>
        </form>
        <select className="input !w-auto !py-2" value={status} onChange={(e) => go({ status: e.target.value || null })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {SUBMISSION_STATUSES.map((s) => (
            <option key={s} value={s}>{SUBMISSION_STATUS_LABEL[s]}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm font-extrabold text-ink/70">
          <input type="checkbox" checked={removal} onChange={(e) => go({ removal: e.target.checked ? "1" : null })} className="h-4 w-4 accent-[#ff6a3d]" />
          Removal requested
        </label>
      </div>

      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.items.length === 0 ? (
        <p className="card text-ink/60">No submissions match.</p>
      ) : (
        <div className={`card overflow-x-auto !p-0 ${loading ? "opacity-60" : ""}`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-cream text-xs font-extrabold text-ink/55 uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Instagram</th>
                <th className="px-4 py-3">House</th>
                <th className="px-4 py-3">Photos</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Sent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e6d4]">
              {data.items.map((r) => (
                <tr key={r.id} className="hover:bg-cream/50">
                  <td className="px-4 py-3 font-extrabold">
                    <Link href={`/admin/submissions/${r.id}`} className="text-brand">{r.code}</Link>
                  </td>
                  <td className="px-4 py-3 font-bold">@{r.instagramUsername}</td>
                  <td className="px-4 py-3">
                    {r.houseName}
                    <span className="block text-xs text-ink/50">{HOUSE_TYPE_LABEL[r.houseType]}</span>
                  </td>
                  <td className="px-4 py-3">{r.photoCount}</td>
                  <td className="px-4 py-3">
                    <SubmissionChip status={r.status} />
                    {r.removalRequested && <span className="chip ml-1 bg-[#ffe4e2] text-[#b42318]">removal</span>}
                  </td>
                  <td className="px-4 py-3 text-ink/60">{formatDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && pages > 1 && (
        <div className="mt-4 flex items-center gap-3">
          <button type="button" className="btn-secondary !py-1.5 text-sm" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}>← Prev</button>
          <span className="text-sm font-bold text-ink/60">Page {page} of {pages} · {data.total} total</span>
          <button type="button" className="btn-secondary !py-1.5 text-sm" disabled={page >= pages} onClick={() => go({ page: String(page + 1) })}>Next →</button>
        </div>
      )}
    </>
  );
}
