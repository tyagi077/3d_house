import Link from "next/link";
import type { PublicHouse } from "@dreamer/shared";
import { formatDate } from "@/lib/format";

/** A published house. No thumbnails are stored, so the card shows the district colour and the house's facts. */
export function HouseCard({ house }: { house: PublicHouse }) {
  const color = house.district?.color ?? "#ff6a3d";
  return (
    <article className="card flex flex-col !p-0 overflow-hidden">
      <div className="relative h-24" style={{ background: color }}>
        <svg viewBox="0 0 200 60" className="absolute inset-x-0 bottom-0 h-16 w-full" preserveAspectRatio="none" aria-hidden>
          <rect x="0" y="46" width="200" height="14" fill="#4a4d55" />
          <rect x="10" y="52" width="18" height="3" fill="#ffcc1a" />
          <rect x="60" y="52" width="18" height="3" fill="#ffcc1a" />
          <rect x="110" y="52" width="18" height="3" fill="#ffcc1a" />
          <rect x="160" y="52" width="18" height="3" fill="#ffcc1a" />
          <rect x="78" y="20" width="44" height="26" fill="#fff" stroke="#1d2433" strokeWidth="2" />
          <path d="M72 22 100 4l28 18" fill="#fff8ec" stroke="#1d2433" strokeWidth="2" strokeLinejoin="round" />
          <rect x="95" y="30" width="10" height="16" fill={color} />
        </svg>
        <span className="chip absolute top-3 left-3 bg-white/95 text-ink">{house.id}</span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-xl font-extrabold leading-tight text-ink">@{house.instagramUsername}</h3>
        <p className="text-sm font-semibold text-ink/60">{house.houseName}</p>
        <p className="mt-2 text-xs font-bold text-ink/50">
          {house.district?.name ?? "Dreamer City"} · added {formatDate(house.publishedAt)}
        </p>
        <div className="mt-4 flex gap-2">
          <Link href={`/explore?house=${house.id}`} className="btn-primary flex-1 !py-2 text-sm">
            Visit in 3D
          </Link>
          <Link href={`/house/${house.id}`} className="btn-secondary !py-2 text-sm">
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
