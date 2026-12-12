"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_MAX_PHOTO_BYTES, PHOTO_MIME_TYPES, formatBytes, type UploadSlot } from "@dreamer/shared";
import { api } from "@/lib/api";
import { uploadToSlot } from "@/lib/upload";

export interface PickedPhoto {
  id: string;
  file: File;
  url: string;
  progress: number;
}

const ACCEPT = PHOTO_MIME_TYPES.join(",");

/** Photo selection with previews, per-file progress bars and client-side checks (the server re-checks everything). */
export function PhotoPicker({
  photos,
  onChange,
  max,
  disabled,
  error,
}: {
  photos: PickedPhoto[];
  onChange: (next: PickedPhoto[]) => void;
  max: number;
  disabled?: boolean;
  error?: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const latest = useRef(photos);
  latest.current = photos;

  // Free preview URLs when the component goes away.
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const add = (files: FileList | null) => {
    if (!files) return;
    const next = [...photos];
    const issues: string[] = [];
    for (const file of Array.from(files)) {
      if (next.length >= max) {
        issues.push(`You can add up to ${max} photos.`);
        break;
      }
      if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) {
        const heic = /\.hei[cf]$/i.test(file.name) || /heic|heif/i.test(file.type);
        issues.push(
          heic
            ? `${file.name}: HEIC photos aren't supported. On iPhone, choose "Most Compatible" in Settings → Camera → Formats, or send a screenshot.`
            : `${file.name}: only JPG, PNG or WebP images.`,
        );
        continue;
      }
      if (file.size > DEFAULT_MAX_PHOTO_BYTES) {
        issues.push(`${file.name}: too large (${formatBytes(file.size)}). Max ${formatBytes(DEFAULT_MAX_PHOTO_BYTES)}.`);
        continue;
      }
      if (next.some((p) => p.file.name === file.name && p.file.size === file.size)) continue;
      next.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), progress: 0 });
    }
    setProblems(issues);
    onChange(next);
    if (input.current) input.current.value = "";
  };

  const remove = (id: string) => {
    const p = photos.find((x) => x.id === id);
    if (p) URL.revokeObjectURL(p.url);
    onChange(photos.filter((x) => x.id !== id));
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <figure key={p.id} className="relative overflow-hidden rounded-2xl bg-white ring-2 ring-[#eadfca]">
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
            <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
            <figcaption className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-bold text-ink/60">
              <span className="truncate">{formatBytes(p.file.size)}</span>
              {!disabled && (
                <button type="button" onClick={() => remove(p.id)} className="font-extrabold text-[#d92d20]">
                  Remove
                </button>
              )}
            </figcaption>
            {p.progress > 0 && (
              <div className="absolute inset-x-0 top-0 h-1.5 bg-black/10" role="progressbar" aria-valuenow={Math.round(p.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Upload progress photo ${i + 1}`}>
                <div className="h-full bg-brand transition-[width]" style={{ width: `${p.progress * 100}%` }} />
              </div>
            )}
          </figure>
        ))}
        {photos.length < max && !disabled && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="grid aspect-[4/3] place-items-center rounded-2xl border-2 border-dashed border-[#e2cfb0] bg-white/60 p-3 text-center transition hover:border-brand hover:bg-white"
          >
            <span>
              <span className="block font-display text-3xl font-extrabold text-brand">+</span>
              <span className="text-sm font-extrabold text-ink/70">Add photo</span>
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => add(e.target.files)}
      />
      {problems.map((m) => (
        <p key={m} className="field-error">{m}</p>
      ))}
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

/** Uploads photos to signed slots from `slotsPath`, reporting progress into the photo list. */
export async function uploadPhotos(
  slotsPath: string,
  photos: PickedPhoto[],
  setProgress: (id: string, progress: number) => void,
) {
  const { uploadId, uploads } = await api<{ uploadId: string; uploads: UploadSlot[] }>(slotsPath, {
    method: "POST",
    body: { files: photos.map((p) => ({ contentType: p.file.type, size: p.file.size })) },
  });
  await Promise.all(
    photos.map((p, i) => uploadToSlot(uploads[i], p.file, (f) => setProgress(p.id, Math.max(0.02, f)))),
  );
  return { uploadId, photoKeys: uploads.map((u) => u.key) };
}
