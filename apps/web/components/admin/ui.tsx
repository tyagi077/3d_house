"use client";

import { useState } from "react";
import {
  SUBMISSION_STATUS_LABEL,
  type HouseStatus,
  type PlotStatus,
  type SubmissionStatus,
} from "@dreamer/shared";
import { errorMessage } from "@/lib/api";

const SUB_TONE: Record<SubmissionStatus, string> = {
  SUBMITTED: "bg-[#e6f0ff] text-[#1d4ed8]",
  UNDER_REVIEW: "bg-[#efe7ff] text-[#6d28d9]",
  APPROVED: "bg-[#e3f8e9] text-[#15803d]",
  MODELING: "bg-[#fff1e5] text-[#c2410c]",
  MODEL_READY: "bg-[#fff7d6] text-[#a16207]",
  PUBLISHED: "bg-[#d9f7e0] text-[#166534]",
  REJECTED: "bg-[#ffe4e2] text-[#b42318]",
  NEEDS_INFO: "bg-[#fff4d6] text-[#b45309]",
  ON_HOLD: "bg-[#eceff3] text-[#475569]",
};

export function SubmissionChip({ status }: { status: SubmissionStatus }) {
  return <span className={`chip ${SUB_TONE[status]}`}>{SUBMISSION_STATUS_LABEL[status]}</span>;
}

const HOUSE_TONE: Record<HouseStatus, string> = {
  DRAFT: "bg-[#fff1e5] text-[#c2410c]",
  PUBLISHED: "bg-[#d9f7e0] text-[#166534]",
  UNPUBLISHED: "bg-[#eceff3] text-[#475569]",
};
export function HouseChip({ status }: { status: HouseStatus }) {
  return <span className={`chip ${HOUSE_TONE[status]}`}>{status.toLowerCase()}</span>;
}

export const PLOT_COLOR: Record<PlotStatus, string> = {
  AVAILABLE: "#7fd05a",
  RESERVED: "#ffb020",
  OCCUPIED: "#ff6a3d",
  DISABLED: "#a3a8b3",
};
export function PlotChip({ status }: { status: PlotStatus }) {
  return (
    <span className="chip bg-white text-ink ring-1 ring-[#e8dfcf]">
      <span className="h-2 w-2 rounded-full" style={{ background: PLOT_COLOR[status] }} />
      {status.toLowerCase()}
    </span>
  );
}

export function AdminTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="font-display text-3xl font-extrabold text-ink">{title}</h1>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex items-center justify-between gap-3 !bg-[#fff1f0]">
      <span className="font-bold text-[#b42318]">{message}</span>
      {onRetry && <button type="button" className="btn-secondary !py-1.5 text-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <p className="py-10 text-center font-extrabold text-ink/40">{label}</p>;
}

/**
 * Destructive action guarded by typing a code (e.g. SUB-00012).
 * Errors from `onConfirm` are shown inline.
 */
export function ConfirmByTyping({
  code,
  label,
  description,
  onConfirm,
}: {
  code: string;
  label: string;
  description: string;
  onConfirm: (typed: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" className="btn-danger" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="rounded-2xl bg-[#fff1f0] p-4 ring-1 ring-[#ffd2cc]">
      <p className="text-sm font-bold text-[#7a1a12]">{description}</p>
      <label className="mt-3 block text-sm font-extrabold text-ink" htmlFor={`confirm-${code}`}>
        Type <code className="rounded bg-white px-1">{code}</code> to confirm
      </label>
      <input id={`confirm-${code}`} className="input mt-1" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="btn-danger"
          disabled={typed !== code || busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onConfirm(typed);
            } catch (e) {
              setError(errorMessage(e));
              setBusy(false);
            }
          }}
        >
          {busy ? "Working…" : label}
        </button>
        <button type="button" className="btn-secondary !py-2" onClick={() => { setOpen(false); setTyped(""); setError(null); }} disabled={busy}>
          Cancel
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/** Small async button that shows its own busy and error state. */
export function ActionButton({
  children,
  onClick,
  className = "btn-secondary",
  disabled,
  title,
}: {
  children: React.ReactNode;
  onClick: () => Promise<unknown>;
  className?: string;
  disabled?: boolean;
  title?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className={className}
        title={title}
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onClick();
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : children}
      </button>
      {error && <span className="field-error max-w-xs">{error}</span>}
    </span>
  );
}
