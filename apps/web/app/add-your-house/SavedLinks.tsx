"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { savedTrackingLinks, type SavedTracking } from "@/lib/tracking";
import { formatDate } from "@/lib/format";

/** Tracking links remembered in this browser, so returning submitters can check progress. */
export function SavedLinks() {
  const [links, setLinks] = useState<SavedTracking[]>([]);
  useEffect(() => setLinks(savedTrackingLinks()), []);
  if (links.length === 0) return null;
  return (
    <div className="card !bg-[#f0fbe9]">
      <h2 className="font-display text-xl font-extrabold text-ink">Already sent a house?</h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {links.map((l) => (
          <li key={l.token}>
            <Link href={`/submission/${l.token}`} className="font-extrabold text-brand">
              {l.submissionId} · @{l.instagramUsername}
            </Link>{" "}
            <span className="text-ink/50">sent {formatDate(l.createdAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
