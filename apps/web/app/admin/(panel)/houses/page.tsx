"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { HOUSE_STATUSES, createHouseSchema, type AdminHouseDto, type Paginated } from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { formatDate } from "@/lib/format";
import { AdminTitle, HouseChip, LoadError, Loading } from "@/components/admin/ui";

export default function HousesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <HousesList />
    </Suspense>
  );
}

function HousesList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get("status") ?? "";
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const [creating, setCreating] = useState(params.get("new") === "1");
  useEffect(() => setSearch(q), [q]);

  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  const { data, error, loading, reload } = useApi<Paginated<AdminHouseDto>>(`/api/admin/houses?${qs}`);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    next.delete("new");
    router.replace(`${pathname}?${next}`);
  };

  return (
    <>
      <AdminTitle title="Houses">
        <button type="button" className="btn-primary" onClick={() => setCreating((c) => !c)}>
          {creating ? "Close" : "New house"}
        </button>
      </AdminTitle>
      {creating && <NewHouseForm onCreated={(id) => router.push(`/admin/houses/${id}`)} />}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go({ q: search.trim() || null }); }}>
          <input className="input !py-2" placeholder="@username, name or DREAM-0001" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search houses" />
          <button className="btn-secondary !py-2">Search</button>
        </form>
        <select className="input !w-auto !py-2" value={status} onChange={(e) => go({ status: e.target.value || null })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {HOUSE_STATUSES.map((s) => (
            <option key={s} value={s}>{s.toLowerCase()}</option>
          ))}
        </select>
      </div>

      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.items.length === 0 ? (
        <p className="card text-ink/60">No houses yet. Create one from an approved submission, or with “New house”.</p>
      ) : (
        <div className={`card overflow-x-auto !p-0 ${loading ? "opacity-60" : ""}`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-cream text-xs font-extrabold text-ink/55 uppercase">
              <tr>
                <th className="px-4 py-3">House</th>
                <th className="px-4 py-3">Instagram</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Plot</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e6d4]">
              {data.items.map((h) => (
                <tr key={h.id} className="hover:bg-cream/50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/houses/${h.id}`} className="font-extrabold text-brand">{h.code}</Link>
                    <span className="block text-xs text-ink/55">{h.houseName}</span>
                  </td>
                  <td className="px-4 py-3 font-bold">@{h.instagramUsername}</td>
                  <td className="px-4 py-3"><HouseChip status={h.status} /></td>
                  <td className="px-4 py-3">
                    {!h.hasModel ? (
                      <span className="text-ink/45">none</span>
                    ) : h.modelValidation?.ok ? (
                      <span className="font-bold text-[#15803d]">v{h.modelVersion} ✓</span>
                    ) : (
                      <span className="font-bold text-[#b42318]">v{h.modelVersion} invalid</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{h.plot?.code ?? <span className="text-ink/45">—</span>}</td>
                  <td className="px-4 py-3 text-ink/60">{formatDate(h.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

type NewIn = z.input<typeof createHouseSchema>;
type NewOut = z.output<typeof createHouseSchema>;

function NewHouseForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<NewIn, unknown, NewOut>({
    resolver: zodResolver(createHouseSchema),
  });
  return (
    <form
      className="card mb-6 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
      noValidate
      onSubmit={handleSubmit(async (v) => {
        setError(null);
        try {
          const { house } = await api<{ house: AdminHouseDto }>("/api/admin/houses", { method: "POST", body: v });
          onCreated(house.id);
        } catch (e) {
          setError(errorMessage(e));
        }
      })}
    >
      <p className="text-sm text-ink/60 md:col-span-3">
        For houses that didn&apos;t come through the form (e.g. sent by DM with the owner&apos;s permission). Houses
        from submissions are created on the submission page so they stay linked.
      </p>
      <div>
        <label className="label" htmlFor="nh-ig">Instagram username</label>
        <input id="nh-ig" className="input" {...register("instagramUsername")} />
        {errors.instagramUsername && <p className="field-error">{errors.instagramUsername.message}</p>}
      </div>
      <div>
        <label className="label" htmlFor="nh-name">House name</label>
        <input id="nh-name" className="input" {...register("houseName")} />
        {errors.houseName && <p className="field-error">{errors.houseName.message}</p>}
      </div>
      <button className="btn-primary" disabled={isSubmitting}>{isSubmitting ? "Creating…" : "Create house"}</button>
      {error && <p className="field-error md:col-span-3">{error}</p>}
    </form>
  );
}
