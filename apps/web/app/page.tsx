import Link from "next/link";
import type { PublicDistrict, PublicHouse, PublicStats } from "@dreamer/shared";
import { serverGetSafe } from "@/lib/server-api";
import { YOUTUBE_URL } from "@/lib/config";
import { SiteShell } from "@/components/site/SiteShell";
import { HouseCard } from "@/components/HouseCard";
import { LazyCityPreview } from "@/components/three/lazy";

export const revalidate = 15;

export default async function HomePage() {
  const [stats, recent, districts] = await Promise.all([
    serverGetSafe<PublicStats>("/api/stats"),
    serverGetSafe<{ items: PublicHouse[]; total: number }>("/api/houses?pageSize=6"),
    serverGetSafe<{ districts: PublicDistrict[] }>("/api/city/districts"),
  ]);

  return (
    <SiteShell>
      {/* ── Hero ── */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-10 pb-12 md:grid-cols-[1fr_1.15fr] md:pt-16">
        <div>
          <p className="chip bg-white text-brand ring-1 ring-[#f3d5c4]">Hand-made, one house at a time</p>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] font-extrabold text-ink md:text-7xl">
            Your Home.
            <br />
            <span className="text-brand">Your City.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink/75">
            Send a few photos of your house. I model it by hand in Blender and give it a plot in Dreamer City — a 3D
            world you can walk, drive and fly through — with your Instagram username floating above it.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/explore" className="btn-primary text-lg">
              Enter the city
            </Link>
            <Link href="/add-your-house" className="btn-secondary text-lg">
              Add your house
            </Link>
          </div>
          <form action="/search" className="mt-6 flex max-w-md gap-2" role="search">
            <label htmlFor="home-q" className="sr-only">
              Find a house by Instagram username or ID
            </label>
            <input id="home-q" name="q" className="input" placeholder="Find @username or DREAM-0001" maxLength={60} />
            <button className="btn-secondary shrink-0 !px-4">Search</button>
          </form>
        </div>
        <div className="relative h-[340px] overflow-hidden rounded-[2rem] bg-[#cfe8ff] ring-4 ring-white shadow-[0_10px_0_#efe3cf] md:h-[460px]">
          <LazyCityPreview />
          <Link
            href="/explore"
            className="absolute right-4 bottom-4 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-ink shadow"
          >
            Live city · Walk in →
          </Link>
        </div>
      </section>

      {/* ── Real stats ── */}
      <section className="mx-auto max-w-6xl px-4" aria-label="City statistics">
        {stats.data ? (
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Houses in the city" value={stats.data.publishedHouses} />
            <Stat label="Houses being modeled" value={stats.data.housesInProgress} />
            <Stat label="Empty plots waiting" value={stats.data.availablePlots} />
            <Stat label="Explorers so far" value={stats.data.explorers} />
          </dl>
        ) : (
          <p className="card text-center font-bold text-ink/60">Live city numbers are unavailable right now.</p>
        )}
      </section>

      {/* ── Recent houses ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <SectionHeading title="Newest houses" action={<Link href="/search" className="font-extrabold text-brand">Find a house →</Link>} />
        {recent.error ? (
          <p className="card font-bold text-ink/60">Couldn&apos;t load houses right now.</p>
        ) : recent.data && recent.data.items.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.data.items.map((h) => (
              <HouseCard key={h.id} house={h} />
            ))}
          </div>
        ) : (
          <div className="card flex flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
            <p className="font-bold text-ink/70">
              No houses have been published yet
              {stats.data && stats.data.housesInProgress > 0
                ? ` — ${stats.data.housesInProgress} ${stats.data.housesInProgress === 1 ? "is" : "are"} being modeled right now.`
                : "."}{" "}
              Yours could be one of the first.
            </p>
            <Link href="/add-your-house" className="btn-primary">
              Add your house
            </Link>
          </div>
        )}
      </section>

      {/* ── Districts ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <SectionHeading title="Neighbourhoods" />
        {districts.data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {districts.data.districts.map((d) => (
              <div key={d.id} className="card flex gap-4">
                <span className="mt-1 h-10 w-10 shrink-0 rounded-2xl" style={{ background: d.color }} aria-hidden />
                <div>
                  <h3 className="font-display text-xl font-extrabold text-ink">{d.name}</h3>
                  {d.description ? <p className="text-sm text-ink/65">{d.description}</p> : null}
                  <p className="mt-1 text-xs font-extrabold text-ink/50">
                    {d.publishedHouses} {d.publishedHouses === 1 ? "house" : "houses"} · {d.availablePlots} free plots
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="card font-bold text-ink/60">Couldn&apos;t load neighbourhoods right now.</p>
        )}
      </section>

      {/* ── How it works ── */}
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <SectionHeading title="How your house gets here" />
        <ol className="grid gap-3 md:grid-cols-4">
          {[
            ["Send photos", "2–5 clear photos of the outside of your house, plus your Instagram username. No account needed."],
            ["I review them", "I check the photos and may ask for another angle. You can follow every step with your private tracking link."],
            ["Modeled by hand", "I build your house in Blender from your photos — no templates, no generic stand-ins."],
            ["It goes live", "Your house gets its own plot and ID, with @you floating above it. Share the link with anyone."],
          ].map(([t, d], i) => (
            <li key={t} className="card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand font-display text-lg font-extrabold text-white">
                {i + 1}
              </span>
              <h3 className="mt-3 font-display text-xl font-extrabold text-ink">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink/70">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm font-semibold text-ink/60">
          Your photos stay private — they&apos;re only used for modeling, and the city never shows your real address.{" "}
          <Link href="/about" className="font-extrabold text-brand">Privacy details</Link>
        </p>
      </section>

      {/* ── YouTube ── */}
      {YOUTUBE_URL ? (
        <section className="mx-auto max-w-6xl px-4 pt-16">
          <div className="flex flex-col items-start gap-4 rounded-[2rem] bg-ink p-8 text-white md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-3xl font-extrabold">Watch the houses being built</h2>
              <p className="mt-1 max-w-xl text-white/70">
                Modeling sessions and city tours go up on YouTube. Watching is optional — every house is added the
                same way, whether or not you follow or subscribe.
              </p>
            </div>
            <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="btn-primary shrink-0 text-lg">
              Open YouTube channel
            </a>
          </div>
        </section>
      ) : null}
    </SiteShell>
  );
}

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="card !p-4">
      <dt className="text-sm font-extrabold text-ink/55">{label}</dt>
      <dd className="font-display text-4xl font-extrabold text-ink">{value === null ? "—" : value.toLocaleString("en-IN")}</dd>
    </div>
  );
}

function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="font-display text-3xl font-extrabold text-ink">{title}</h2>
      {action}
    </div>
  );
}
