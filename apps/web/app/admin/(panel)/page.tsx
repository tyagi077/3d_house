"use client";

import Link from "next/link";
import type { AdminDashboardDto } from "@dreamer/shared";
import { useApi } from "@/lib/useApi";
import { formatDateTime } from "@/lib/format";
import { AdminTitle, LoadError, Loading, SubmissionChip } from "@/components/admin/ui";

export default function AdminDashboard() {
  const { data, error, reload } = useApi<AdminDashboardDto>("/api/admin/dashboard");
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const s = data.submissions;

  const tiles: [string, number, string][] = [
    ["Waiting for review", s.pending, "/admin/submissions?status=SUBMITTED"],
    ["Approved, not started", s.approved, "/admin/submissions?status=APPROVED"],
    ["Modeling", s.modeling, "/admin/submissions?status=MODELING"],
    ["Needs info", s.needsInfo, "/admin/submissions?status=NEEDS_INFO"],
    ["Removal requests", s.removalRequests, "/admin/submissions?removal=1"],
    ["Published houses", data.houses.published, "/admin/houses?status=PUBLISHED"],
    ["Draft houses", data.houses.drafts, "/admin/houses?status=DRAFT"],
    ["Free plots", data.plots.available, "/admin/city"],
  ];

  return (
    <>
      <AdminTitle title="Dashboard">
        <Link href="/admin/houses?new=1" className="btn-primary">New house</Link>
      </AdminTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, n, href]) => (
          <Link
            key={label}
            href={href}
            className={`card !p-4 transition hover:-translate-y-0.5 ${label === "Removal requests" && n > 0 ? "!bg-[#fff1f0] ring-[#ffd2cc]" : ""}`}
          >
            <p className="text-sm font-extrabold text-ink/55">{label}</p>
            <p className="font-display text-4xl font-extrabold text-ink">{n}</p>
          </Link>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold text-ink/50">
        {s.total} submissions in total · {data.plots.occupied} occupied, {data.plots.reserved} reserved of {data.plots.total} plots
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold">Latest submissions</h2>
            <Link href="/admin/submissions" className="text-sm font-extrabold text-brand">All →</Link>
          </div>
          {data.recentSubmissions.length === 0 ? (
            <p className="text-sm text-ink/55">No submissions yet.</p>
          ) : (
            <ul className="divide-y divide-[#f0e6d4]">
              {data.recentSubmissions.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/submissions/${r.id}`} className="flex items-center gap-3 py-2.5 hover:bg-cream/60">
                    <span className="w-24 shrink-0 text-xs font-extrabold text-ink/45">{r.code}</span>
                    <span className="min-w-0 flex-1 truncate font-bold">@{r.instagramUsername}</span>
                    {r.removalRequested && <span className="chip bg-[#ffe4e2] text-[#b42318]">removal</span>}
                    <SubmissionChip status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 font-display text-xl font-extrabold">Activity</h2>
          {data.recentLogs.length === 0 ? (
            <p className="text-sm text-ink/55">Nothing yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.recentLogs.map((l) => (
                <li key={l.id} className="flex gap-2">
                  <span className="w-32 shrink-0 text-xs font-bold text-ink/45">{formatDateTime(l.createdAt)}</span>
                  <span>
                    <strong>{l.adminName ?? "System"}</strong> <span className="text-ink/65">{l.action.replace(/[._]/g, " ")}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
