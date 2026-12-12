/** Little house-on-a-road mark + wordmark. Pure SVG, no image request. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <rect x="0" y="24" width="34" height="10" rx="3" fill="#4a4d55" />
        <rect x="4" y="28" width="7" height="2" rx="1" fill="#ffcc1a" />
        <rect x="15" y="28" width="7" height="2" rx="1" fill="#ffcc1a" />
        <rect x="26" y="28" width="5" height="2" rx="1" fill="#ffcc1a" />
        <rect x="7" y="12" width="20" height="13" rx="2" fill="#fff" stroke="#1d2433" strokeWidth="2" />
        <path d="M4 14 17 3l13 11" fill="#ff6a3d" stroke="#1d2433" strokeWidth="2" strokeLinejoin="round" />
        <rect x="14.5" y="17" width="5" height="8" rx="1" fill="#ff6a3d" />
      </svg>
      {!compact && (
        <span className="font-display text-[22px] font-extrabold leading-none tracking-tight text-ink">
          Dreamer<span className="text-brand">City</span>
        </span>
      )}
    </span>
  );
}
