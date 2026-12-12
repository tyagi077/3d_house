"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  MAX_PHOTOS,
  SUBMISSION_FLOW,
  SUBMISSION_STATUS_LABEL,
  type SubmissionStatus,
  type SubmissionTrackingDto,
} from "@dreamer/shared";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { forgetTrackingLink } from "@/lib/tracking";
import { PhotoPicker, uploadPhotos, type PickedPhoto } from "@/components/submission/PhotoPicker";

type Load = { kind: "loading" } | { kind: "ok"; data: SubmissionTrackingDto } | { kind: "missing" } | { kind: "error"; message: string };

const STEP_HELP: Partial<Record<SubmissionStatus, string>> = {
  SUBMITTED: "Your photos arrived safely. They'll be reviewed soon.",
  UNDER_REVIEW: "I'm looking through your photos.",
  APPROVED: "Your house is approved and waiting in the modeling queue.",
  MODELING: "Your house is being modeled by hand in Blender.",
  MODEL_READY: "The model is finished and being placed on its plot.",
  PUBLISHED: "Your house is live in Dreamer City!",
};

export function TrackingView({ token, justCreated }: { token: string; justCreated: boolean }) {
  const [state, setState] = useState<Load>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      const data = await api<SubmissionTrackingDto>(`/api/submissions/status/${encodeURIComponent(token)}`);
      setState({ kind: "ok", data });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setState({ kind: "missing" });
      else setState({ kind: "error", message: errorMessage(e) });
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.kind === "loading") {
    return <p className="mx-auto max-w-3xl px-4 py-20 text-center font-extrabold text-ink/50">Loading your submission…</p>;
  }
  if (state.kind === "missing") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-extrabold text-ink">Tracking link not found</h1>
        <p className="mt-2 text-ink/65">Check that you copied the whole link. If the submission was deleted, the link stops working.</p>
        <button type="button" className="btn-secondary mt-5" onClick={() => { forgetTrackingLink(token); window.location.href = "/"; }}>
          Forget this link &amp; go home
        </button>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p role="alert" className="font-bold text-[#d92d20]">{state.message}</p>
        <button type="button" className="btn-primary mt-4" onClick={() => { setState({ kind: "loading" }); load(); }}>Try again</button>
      </div>
    );
  }

  const s = state.data;
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10">
      {justCreated && <SavedLinkNotice token={token} />}
      <p className="text-sm font-extrabold tracking-wider text-brand uppercase">{s.submissionId}</p>
      <h1 className="font-display text-4xl font-extrabold text-ink">@{s.instagramUsername}</h1>
      <p className="font-bold text-ink/60">
        {s.houseName} · sent {formatDate(s.createdAt)} · {s.photoCount} photos
      </p>

      <StatusBanner s={s} />
      {s.status === "NEEDS_INFO" && <MorePhotos token={token} current={s.photoCount} onDone={load} />}
      <Timeline s={s} />
      <Removal token={token} requestedAt={s.removalRequestedAt} onDone={load} />
    </div>
  );
}

function SavedLinkNotice({ token }: { token: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/submission/${token}` : "";
  return (
    <div className="card mb-8 !bg-[#f0fbe9] ring-[#c9ecb4]">
      <h2 className="font-display text-2xl font-extrabold text-ink">Thank you — your house was sent! 🏠</h2>
      <p className="mt-1 text-sm text-ink/70">
        This page is your private tracking link. Save it: it&apos;s the only way to check progress or ask for removal.
        It&apos;s also remembered in this browser.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={url} className="input font-mono !text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Your tracking link" />
        <button
          type="button"
          className="btn-primary shrink-0"
          onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setCopied(false))}
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
      </div>
      {copied === false && <p className="field-error">Couldn&apos;t copy automatically — select the link and copy it.</p>}
    </div>
  );
}

function StatusBanner({ s }: { s: SubmissionTrackingDto }) {
  const special = s.status === "REJECTED" || s.status === "NEEDS_INFO" || s.status === "ON_HOLD";
  const tone =
    s.status === "REJECTED" ? "bg-[#fff1f0] ring-[#ffd2cc]" : special ? "bg-[#fff8e1] ring-[#f6e2a6]" : "bg-white ring-[#f0e6d4]";
  return (
    <div className={`card mt-6 ${tone}`}>
      <p className="text-xs font-extrabold text-ink/50 uppercase">Current status</p>
      <p className="font-display text-3xl font-extrabold text-ink">{SUBMISSION_STATUS_LABEL[s.status]}</p>
      <p className="mt-1 text-ink/70">
        {s.statusMessage ??
          (s.status === "NEEDS_INFO"
            ? "I need a bit more to model your house — please add more photos below."
            : s.status === "ON_HOLD"
              ? "Your submission is paused for now."
              : s.status === "REJECTED"
                ? "Sorry, this submission can't be added."
                : STEP_HELP[s.status])}
      </p>
      {s.house && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/explore?house=${s.house.id}`} className="btn-primary">Visit your house in 3D</Link>
          <Link href={`/house/${s.house.id}`} className="btn-secondary">House page · {s.house.id}</Link>
        </div>
      )}
    </div>
  );
}

function Timeline({ s }: { s: SubmissionTrackingDto }) {
  const offPath = !SUBMISSION_FLOW.includes(s.status);
  // Furthest happy-path step reached, from history.
  const reached = Math.max(
    0,
    ...s.events.map((e) => SUBMISSION_FLOW.indexOf(e.status)),
    SUBMISSION_FLOW.indexOf(s.status),
  );
  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl font-extrabold text-ink">Progress</h2>
      <ol className="mt-3 grid gap-2 sm:grid-cols-6">
        {SUBMISSION_FLOW.map((step, i) => {
          const done = i < reached || (i === reached && s.status === "PUBLISHED");
          const current = i === reached && !offPath && s.status !== "PUBLISHED";
          return (
            <li
              key={step}
              className={`rounded-2xl p-3 text-sm font-extrabold ring-1 ${
                done ? "bg-grass/25 text-ink ring-grass/50" : current ? "bg-brand text-white ring-brand" : "bg-white text-ink/40 ring-[#f0e6d4]"
              }`}
              aria-current={current ? "step" : undefined}
            >
              <span className="block text-xs opacity-70">{i + 1}</span>
              {SUBMISSION_STATUS_LABEL[step]}
            </li>
          );
        })}
      </ol>
      <h3 className="mt-6 font-display text-xl font-extrabold text-ink">History</h3>
      <ul className="mt-2 space-y-2">
        {[...s.events].reverse().map((e, i) => (
          <li key={`${e.createdAt}-${i}`} className="flex gap-3 text-sm">
            <span className="w-40 shrink-0 font-bold text-ink/45">{formatDateTime(e.createdAt)}</span>
            <span>
              <strong className="text-ink">{SUBMISSION_STATUS_LABEL[e.status]}</strong>
              {e.message ? <span className="text-ink/65"> — {e.message}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MorePhotos({ token, current, onDone }: { token: string; current: number; onDone: () => void }) {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const room = Math.max(0, Math.min(MAX_PHOTOS, 10 - current));

  const send = async () => {
    if (photos.length === 0) return setError("Add at least one photo.");
    setBusy(true);
    setError(null);
    try {
      const base = `/api/submissions/status/${encodeURIComponent(token)}`;
      const { uploadId, photoKeys } = await uploadPhotos(`${base}/upload-urls`, photos, (id, progress) =>
        setPhotos((l) => l.map((p) => (p.id === id ? { ...p, progress } : p))),
      );
      await api(`${base}/photos`, { method: "POST", body: { uploadId, photoKeys } });
      setPhotos([]);
      onDone();
    } catch (e) {
      setPhotos((l) => l.map((p) => ({ ...p, progress: 0 })));
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (room === 0) {
    return <p className="card mt-4 text-sm font-bold text-ink/70">This submission already has the maximum number of photos.</p>;
  }
  return (
    <section className="card mt-4">
      <h2 className="font-display text-xl font-extrabold text-ink">Add more photos</h2>
      <p className="mb-3 text-sm text-ink/60">Up to {room} more · JPG, PNG or WebP</p>
      <PhotoPicker photos={photos} onChange={setPhotos} max={room} disabled={busy} error={error} />
      <button type="button" className="btn-primary mt-4" onClick={send} disabled={busy || photos.length === 0}>
        {busy ? "Uploading…" : `Send ${photos.length || ""} photo${photos.length === 1 ? "" : "s"}`}
      </button>
    </section>
  );
}

function Removal({ token, requestedAt, onDone }: { token: string; requestedAt: string | null; onDone: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (requestedAt) {
    return (
      <section className="card mt-10 !bg-[#fff8e1]">
        <h2 className="font-display text-xl font-extrabold text-ink">Removal requested</h2>
        <p className="text-sm text-ink/70">
          You asked for removal on {formatDate(requestedAt)}. Your house will be taken out of the city and your photos
          permanently deleted. Once that&apos;s done, this link will stop working.
        </p>
      </section>
    );
  }

  const request = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/submissions/status/${encodeURIComponent(token)}/removal`, { method: "POST" });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-10 border-t-2 border-[#f0e6d4] pt-6">
      <h2 className="font-display text-xl font-extrabold text-ink">Changed your mind?</h2>
      <p className="text-sm text-ink/65">You can ask for your house to be removed and your photos deleted at any time.</p>
      {!confirming ? (
        <button type="button" className="btn-secondary mt-3" onClick={() => setConfirming(true)}>
          Request removal
        </button>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-ink">Remove my house and delete my photos?</span>
          <button type="button" className="btn-danger" onClick={request} disabled={busy}>
            {busy ? "Sending…" : "Yes, request removal"}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>
            Cancel
          </button>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </section>
  );
}
