"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import {
  HOUSE_TYPE_LABEL,
  PHOTO_MIME_TYPES,
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABEL,
  formatBytes,
  type AdminHouseDto,
  type AdminSubmissionDetail,
  type SubmissionStatus,
  type UploadSlot,
} from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { uploadToSlot } from "@/lib/upload";
import { formatDateTime } from "@/lib/format";
import { ActionButton, AdminTitle, ConfirmByTyping, HouseChip, LoadError, Loading, SubmissionChip } from "@/components/admin/ui";

type Detail = { submission: AdminSubmissionDetail };

export default function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, error, reload, setData } = useApi<Detail>(`/api/admin/submissions/${id}`);
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const s = data.submission;
  const update = (d: Detail) => setData(d);

  return (
    <>
      <Link href="/admin/submissions" className="text-sm font-extrabold text-brand">← Submissions</Link>
      <AdminTitle title={`${s.code} · @${s.instagramUsername}`}>
        <SubmissionChip status={s.status} />
      </AdminTitle>

      {s.removalRequestedAt && (
        <div role="alert" className="card mb-6 !bg-[#fff1f0] ring-[#ffd2cc]">
          <p className="font-extrabold text-[#b42318]">The submitter requested removal on {formatDateTime(s.removalRequestedAt)}.</p>
          <p className="text-sm text-[#7a1a12]">Delete the submission below — that removes the house from the city, deletes its models and permanently deletes the photos.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Photos s={s} onChange={update} />
          <section className="card">
            <h2 className="mb-3 font-display text-xl font-extrabold">Details</h2>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Field k="House name" v={s.houseName} />
              <Field k="Type" v={HOUSE_TYPE_LABEL[s.houseType]} />
              <Field k="Floors" v={String(s.floorCount)} />
              <Field k="City / village" v={s.cityOrVillage} />
              <Field k="Preferred neighbourhood" v={s.preferredNeighborhood ?? "—"} />
              <Field k="Permission given" v={s.permissionAccepted ? "Yes" : "No"} />
              <Field k="Architectural details" v={s.architecturalDetails ?? "—"} wide />
              <Field k="Instructions" v={s.instructions ?? "—"} wide />
            </dl>
          </section>
          <Notes s={s} onChange={update} />
        </div>

        <div className="space-y-6">
          <HouseLink s={s} onCreated={(houseId) => router.push(`/admin/houses/${houseId}`)} />
          <StatusControl s={s} onChange={update} />
          <section className="card">
            <h2 className="mb-2 font-display text-xl font-extrabold">Public history</h2>
            <ul className="space-y-2 text-sm">
              {[...s.events].reverse().map((e, i) => (
                <li key={i}>
                  <span className="block text-xs font-bold text-ink/45">{formatDateTime(e.createdAt)}</span>
                  <strong>{SUBMISSION_STATUS_LABEL[e.status]}</strong>
                  {e.message ? <span className="text-ink/65"> — {e.message}</span> : null}
                </li>
              ))}
            </ul>
          </section>
          <section className="card space-y-3">
            <h2 className="font-display text-xl font-extrabold">Danger zone</h2>
            <ActionButton
              disabled={s.photos.length === 0}
              onClick={async () => {
                if (!window.confirm(`Permanently delete all ${s.photos.length} photos of ${s.code}? This cannot be undone.`)) return;
                update(await api<Detail>(`/api/admin/submissions/${s.id}/purge-photos`, { method: "POST" }));
              }}
            >
              Delete all photos ({s.photos.length})
            </ActionButton>
            <ConfirmByTyping
              code={s.code}
              label="Delete submission"
              description={`Permanently deletes ${s.code}, its photos${s.house ? `, and house ${s.house.code} (removed from the city, models deleted, plot freed)` : ""}. This cannot be undone.`}
              onConfirm={async (typed) => {
                await api(`/api/admin/submissions/${s.id}`, { method: "DELETE", body: { confirm: typed } });
                router.replace("/admin/submissions");
              }}
            />
          </section>
        </div>
      </div>
    </>
  );
}

function Field({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-extrabold text-ink/45 uppercase">{k}</dt>
      <dd className="font-semibold whitespace-pre-wrap text-ink">{v}</dd>
    </div>
  );
}

function Photos({ s, onChange }: { s: AdminSubmissionDetail; onChange: (d: Detail) => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) return setError("Only JPG, PNG or WebP.");
    try {
      setProgress(0.02);
      const { upload } = await api<{ upload: UploadSlot }>("/api/admin/uploads/photo-url", {
        method: "POST",
        body: { submissionId: s.id, contentType: file.type, size: file.size },
      });
      await uploadToSlot(upload, file, (f) => setProgress(Math.max(0.02, f)));
      onChange(await api<Detail>(`/api/admin/submissions/${s.id}/photos`, { method: "POST", body: { key: upload.key } }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold">Photos · private</h2>
        <label className="btn-secondary cursor-pointer !py-1.5 text-sm">
          {progress !== null ? `Uploading ${Math.round(progress * 100)}%` : "Add photo"}
          <input type="file" accept={PHOTO_MIME_TYPES.join(",")} className="sr-only" disabled={progress !== null} onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {s.photos.length === 0 ? (
        <p className="text-sm text-ink/55">No photos (they may have been deleted).</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {s.photos.map((p, i) => (
            <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-2xl ring-2 ring-[#eadfca]">
              {/* eslint-disable-next-line @next/next/no-img-element -- private, cookie-authenticated image */}
              <img src={p.url} alt={`Photo ${i + 1} of ${s.code}`} className="aspect-[4/3] w-full object-cover transition group-hover:scale-[1.03]" loading="lazy" />
              <span className="block bg-white px-2 py-1 text-xs font-bold text-ink/55">{formatBytes(p.sizeBytes)} · open full size</span>
            </a>
          ))}
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </section>
  );
}

function StatusControl({ s, onChange }: { s: AdminSubmissionDetail; onChange: (d: Detail) => void }) {
  const [status, setStatus] = useState<SubmissionStatus>(s.status === "PUBLISHED" ? "PUBLISHED" : s.status);
  const [message, setMessage] = useState("");
  const settable = SUBMISSION_STATUSES.filter((x) => x !== "PUBLISHED");
  const quick: [SubmissionStatus, string][] = [
    ["UNDER_REVIEW", "Start review"],
    ["APPROVED", "Approve"],
    ["NEEDS_INFO", "Request info"],
    ["REJECTED", "Reject"],
  ];
  const send = async (to: SubmissionStatus, msg?: string) => {
    onChange(await api<Detail>(`/api/admin/submissions/${s.id}/status`, { method: "PATCH", body: { status: to, publicMessage: msg || undefined } }));
    setMessage("");
  };

  return (
    <section className="card space-y-3">
      <h2 className="font-display text-xl font-extrabold">Status</h2>
      {s.status === "PUBLISHED" ? (
        <p className="text-sm text-ink/60">Published. Unpublish from the house editor to change this.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {quick.filter(([to]) => to !== s.status).map(([to, label]) => (
              <ActionButton key={to} className={to === "REJECTED" ? "btn-secondary !py-1.5 text-sm text-[#b42318]" : "btn-secondary !py-1.5 text-sm"} onClick={() => send(to, message.trim())}>
                {label}
              </ActionButton>
            ))}
          </div>
          <div className="border-t border-[#f0e6d4] pt-3">
            <label className="label" htmlFor="status">Set any status</label>
            <select id="status" className="input" value={status} onChange={(e) => setStatus(e.target.value as SubmissionStatus)}>
              {settable.map((x) => (
                <option key={x} value={x}>{SUBMISSION_STATUS_LABEL[x]}</option>
              ))}
            </select>
            <label className="label mt-3" htmlFor="msg">Message to the submitter (optional)</label>
            <textarea id="msg" rows={3} maxLength={600} className="input" placeholder="Shown on their tracking page. Leave empty for the default message." value={message} onChange={(e) => setMessage(e.target.value)} />
            <div className="mt-2">
              <ActionButton className="btn-primary !py-2" disabled={status === s.status && !message.trim()} onClick={() => send(status, message.trim())}>
                Update status
              </ActionButton>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Notes({ s, onChange }: { s: AdminSubmissionDetail; onChange: (d: Detail) => void }) {
  const [body, setBody] = useState("");
  return (
    <section className="card">
      <h2 className="mb-1 font-display text-xl font-extrabold">Internal notes</h2>
      <p className="mb-3 text-xs font-bold text-ink/45">Only admins see these.</p>
      <textarea rows={3} maxLength={4000} className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Modeling notes, what's missing…" aria-label="New note" />
      <div className="mt-2">
        <ActionButton
          className="btn-secondary !py-1.5 text-sm"
          disabled={!body.trim()}
          onClick={async () => {
            onChange(await api<Detail>(`/api/admin/submissions/${s.id}/notes`, { method: "POST", body: { body: body.trim() } }));
            setBody("");
          }}
        >
          Add note
        </ActionButton>
      </div>
      <ul className="mt-4 space-y-3">
        {s.notes.map((n) => (
          <li key={n.id} className="rounded-2xl bg-cream p-3 text-sm">
            <p className="whitespace-pre-wrap">{n.body}</p>
            <p className="mt-1 text-xs font-bold text-ink/45">{n.adminName} · {formatDateTime(n.createdAt)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HouseLink({ s, onCreated }: { s: AdminSubmissionDetail; onCreated: (houseId: string) => void }) {
  if (s.house) {
    return (
      <section className="card">
        <h2 className="mb-2 font-display text-xl font-extrabold">House</h2>
        <div className="flex items-center gap-2">
          <Link href={`/admin/houses/${s.house.id}`} className="font-extrabold text-brand">{s.house.code} · {s.house.houseName}</Link>
          <HouseChip status={s.house.status} />
        </div>
      </section>
    );
  }
  const canStart = s.status === "APPROVED" || s.status === "MODELING";
  return (
    <section className="card">
      <h2 className="mb-2 font-display text-xl font-extrabold">House</h2>
      <p className="mb-3 text-sm text-ink/60">
        {canStart
          ? "Create the house record when you start modeling. You'll upload your .glb there."
          : "Approve the submission first, then create the house record to start modeling."}
      </p>
      <ActionButton
        className="btn-primary !py-2"
        disabled={!canStart}
        onClick={async () => {
          const { house } = await api<{ house: AdminHouseDto }>("/api/admin/houses", {
            method: "POST",
            body: { submissionId: s.id, houseName: s.houseName, instagramUsername: s.instagramUsername },
          });
          onCreated(house.id);
        }}
      >
        Start modeling · create house
      </ActionButton>
    </section>
  );
}
