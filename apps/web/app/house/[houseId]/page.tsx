import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parseHouseCode, houseCode, type PublicHouse } from "@dreamer/shared";
import { serverGet } from "@/lib/server-api";
import { formatDate } from "@/lib/format";
import { SITE_URL } from "@/lib/config";
import { SiteShell } from "@/components/site/SiteShell";
import { HouseViewer, ShareButton, VisitPing } from "./client";

export const revalidate = 15;

async function load(raw: string) {
  const n = parseHouseCode(raw);
  if (!n) return null;
  const res = await serverGet<{ house: PublicHouse }>(`/api/houses/${houseCode(n)}`);
  return res?.house ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ houseId: string }> }): Promise<Metadata> {
  const { houseId } = await params;
  try {
    const h = await load(houseId);
    if (!h) return { title: "House not found" };
    const title = `@${h.instagramUsername}'s house · ${h.id}`;
    return {
      title,
      description: `${h.houseName} — hand-modeled and standing in ${h.district?.name ?? "Dreamer City"}. Visit it in 3D.`,
      alternates: { canonical: `${SITE_URL}/house/${h.id}` },
      openGraph: { title, url: `${SITE_URL}/house/${h.id}` },
    };
  } catch {
    return { title: "House" };
  }
}

export default async function HousePage({ params }: { params: Promise<{ houseId: string }> }) {
  const { houseId } = await params;
  const house = await load(houseId); // throws → error.tsx when the API is down
  if (!house) notFound();

  const facts: [string, string][] = [
    ["House ID", house.id],
    ["Neighbourhood", house.district?.name ?? "—"],
    ["Plot", house.plotCode ?? "—"],
    ["Added to the city", formatDate(house.publishedAt)],
  ];

  return (
    <SiteShell>
      <VisitPing id={house.id} />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 md:grid-cols-[1.4fr_1fr]">
        <HouseViewer url={house.modelUrl} />
        <div>
          <p className="chip text-white" style={{ background: house.district?.color ?? "#ff6a3d" }}>
            {house.district?.name ?? "Dreamer City"}
          </p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-extrabold break-words text-ink">
            @{house.instagramUsername}
          </h1>
          <p className="text-lg font-bold text-ink/65">{house.houseName}</p>

          <dl className="card mt-5 grid grid-cols-2 gap-x-4 gap-y-3 !p-4">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-extrabold text-ink/50 uppercase">{k}</dt>
                <dd className="font-bold text-ink">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/explore?house=${house.id}`} className="btn-primary">
              Visit in the 3D city
            </Link>
            <ShareButton id={house.id} username={house.instagramUsername} />
          </div>
          <a
            href={`https://www.instagram.com/${house.instagramUsername}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm font-extrabold text-brand"
          >
            @{house.instagramUsername} on Instagram ↗
          </a>
          <p className="mt-6 text-xs leading-relaxed text-ink/50">
            Modeled by hand from photos sent in by the owner. The house&apos;s spot in Dreamer City is fictional and
            not its real location. Is this your house and you want it removed?{" "}
            <Link href="/about#removal" className="font-bold underline">
              Here&apos;s how
            </Link>
            .
          </p>
        </div>
      </div>
    </SiteShell>
  );
}
