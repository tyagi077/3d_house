"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  HOUSE_TYPES,
  HOUSE_TYPE_LABEL,
  MAX_PHOTOS,
  MIN_PHOTOS,
  submissionDetailsSchema,
  type CreatedSubmissionDto,
} from "@dreamer/shared";
import { api, errorMessage } from "@/lib/api";
import { PhotoPicker, uploadPhotos, type PickedPhoto } from "@/components/submission/PhotoPicker";
import { rememberTrackingLink } from "@/lib/tracking";

type FormIn = z.input<typeof submissionDetailsSchema>;
type FormOut = z.output<typeof submissionDetailsSchema>;

type Phase = { kind: "idle" } | { kind: "uploading" } | { kind: "saving" } | { kind: "error"; message: string };

export function SubmissionForm({ neighbourhoods }: { neighbourhoods: string[] }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const busy = phase.kind === "uploading" || phase.kind === "saving";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(submissionDetailsSchema),
    defaultValues: { houseType: "INDEPENDENT_HOUSE", floorCount: 1, permissionAccepted: false as unknown as true },
  });

  const setProgress = (id: string, progress: number) =>
    setPhotos((list) => list.map((p) => (p.id === id ? { ...p, progress } : p)));

  const checkPhotos = () => {
    if (photos.length < MIN_PHOTOS) {
      setPhotoError(`Add at least ${MIN_PHOTOS} photos.`);
      return false;
    }
    setPhotoError(null);
    return true;
  };

  const onSubmit = async (details: FormOut) => {
    if (!checkPhotos()) return;
    try {
      setPhase({ kind: "uploading" });
      setPhotos((list) => list.map((p) => ({ ...p, progress: 0.02 })));
      const { uploadId, photoKeys } = await uploadPhotos("/api/submissions/upload-urls", photos, setProgress);
      setPhase({ kind: "saving" });
      const created = await api<CreatedSubmissionDto>("/api/submissions", {
        method: "POST",
        body: { ...details, uploadId, photoKeys },
      });
      rememberTrackingLink({
        token: created.trackingToken,
        submissionId: created.submissionId,
        instagramUsername: created.instagramUsername,
        createdAt: created.createdAt,
      });
      router.push(`/submission/${created.trackingToken}?new=1`);
    } catch (e) {
      setPhotos((list) => list.map((p) => ({ ...p, progress: 0 })));
      setPhase({ kind: "error", message: errorMessage(e) });
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit, () => checkPhotos())}
      noValidate
      className="card space-y-6 !p-6"
      aria-busy={busy}
    >
      <fieldset disabled={busy} className="space-y-5">
        <legend className="font-display text-2xl font-extrabold text-ink">About you &amp; your house</legend>

        <div>
          <label htmlFor="instagramUsername" className="label">Instagram username *</label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-bold text-ink/40">@</span>
            <input id="instagramUsername" className="input !pl-8" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="your_username" {...register("instagramUsername")} />
          </div>
          <p className="mt-1 text-xs text-ink/50">Shown above your house in the city. We never ask for your password.</p>
          {errors.instagramUsername && <p className="field-error">{errors.instagramUsername.message}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="houseName" className="label">House name *</label>
            <input id="houseName" className="input" placeholder="e.g. Sharma Niwas" {...register("houseName")} />
            {errors.houseName && <p className="field-error">{errors.houseName.message}</p>}
          </div>
          <div>
            <label htmlFor="cityOrVillage" className="label">City or village *</label>
            <input id="cityOrVillage" className="input" placeholder="e.g. Jaipur" {...register("cityOrVillage")} />
            <p className="mt-1 text-xs text-ink/50">Just the name — no street address.</p>
            {errors.cityOrVillage && <p className="field-error">{errors.cityOrVillage.message}</p>}
          </div>
          <div>
            <label htmlFor="houseType" className="label">House type *</label>
            <select id="houseType" className="input" {...register("houseType")}>
              {HOUSE_TYPES.map((t) => (
                <option key={t} value={t}>{HOUSE_TYPE_LABEL[t]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="floorCount" className="label">Number of floors *</label>
            <input id="floorCount" type="number" min={1} max={60} inputMode="numeric" className="input" {...register("floorCount")} />
            {errors.floorCount && <p className="field-error">{errors.floorCount.message}</p>}
          </div>
        </div>
      </fieldset>

      <fieldset disabled={busy} className="space-y-2">
        <legend className="font-display text-2xl font-extrabold text-ink">Photos *</legend>
        <p className="text-sm text-ink/60">
          {MIN_PHOTOS}–{MAX_PHOTOS} photos · JPG, PNG or WebP · up to 10 MB each
        </p>
        <PhotoPicker photos={photos} onChange={(p) => { setPhotos(p); if (p.length >= MIN_PHOTOS) setPhotoError(null); }} max={MAX_PHOTOS} disabled={busy} error={photoError} />
      </fieldset>

      <fieldset disabled={busy} className="space-y-5">
        <legend className="font-display text-2xl font-extrabold text-ink">Optional details</legend>
        <div>
          <label htmlFor="architecturalDetails" className="label">Anything special about the house?</label>
          <textarea id="architecturalDetails" rows={3} className="input" placeholder="Colours, a rooftop garden, a blue gate…" {...register("architecturalDetails")} />
          {errors.architecturalDetails && <p className="field-error">{errors.architecturalDetails.message}</p>}
        </div>
        <div>
          <label htmlFor="preferredNeighborhood" className="label">Preferred neighbourhood</label>
          <select id="preferredNeighborhood" className="input" {...register("preferredNeighborhood")}>
            <option value="">No preference</option>
            {neighbourhoods.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/50">A wish, not a promise — it depends on free plots.</p>
        </div>
        <div>
          <label htmlFor="instructions" className="label">Notes for me</label>
          <textarea id="instructions" rows={2} className="input" placeholder="e.g. the second floor is new, photo 3 is old" {...register("instructions")} />
          {errors.instructions && <p className="field-error">{errors.instructions.message}</p>}
        </div>
      </fieldset>

      <div>
        <label className="flex items-start gap-3 rounded-2xl bg-cream p-4 ring-1 ring-[#eadfca]">
          <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#ff6a3d]" disabled={busy} {...register("permissionAccepted")} />
          <span className="text-sm font-semibold text-ink/80">
            This is my house (or I have the owner&apos;s permission), and I allow Dreamer City to recreate it as a 3D
            model and show it publicly in the city with my Instagram username. My photos stay private and I can ask for
            removal at any time.
          </span>
        </label>
        {errors.permissionAccepted && <p className="field-error">{errors.permissionAccepted.message}</p>}
      </div>

      {phase.kind === "error" && (
        <p role="alert" className="rounded-2xl bg-[#fff1f0] p-3 text-sm font-bold text-[#d92d20]">
          {phase.message} Your details are still here — you can try again.
        </p>
      )}

      <button type="submit" className="btn-primary w-full text-lg" disabled={busy}>
        {phase.kind === "uploading" ? "Uploading photos…" : phase.kind === "saving" ? "Sending…" : "Send my house"}
      </button>
    </form>
  );
}
