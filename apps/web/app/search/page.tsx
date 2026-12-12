import type { Metadata } from "next";
import Link from "next/link";
import type { PublicHouse } from "@dreamer/shared";
import { serverGet } from "@/lib/server-api";
import { PageTitle, SiteShell } from "@/components/site/SiteShell";
import { HouseCard } from "@/components/HouseCard";

export const metadata: Metadata = {
  title: "Find a house",
  description: "Search Dreamer City by Instagram username, house name or house ID.",
};

type Result = { kind: "idle" } | { kind: "ok"; items: PublicHouse[] } | { kind: "error"; message: string };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().slice(0, 60);

  let result: Result = { kind: "idle" };
  if (q.length > 0) {
    try {
      const data = await serverGet<{ items: PublicHouse[] }>(`/api/houses/search?q=${encodeURIComponent(q)}`, 10);
      result = { kind: "ok", items: data?.items ?? [] };
    } catch {
      result = { kind: "error", message: "Search is unavailable right now. Please try again in a moment." };
    }
  }

  return (
    <SiteShell>
      <PageTitle kicker="Search" title="Find a house">
        Type an Instagram username, a house name, or a house ID like DREAM-0001.
      </PageTitle>
      <div className="mx-auto max-w-6xl px-4">
        <form action="/search" role="search" className="flex max-w-xl gap-2">
          <label htmlFor="q" className="sr-only">Search</label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            className="input !py-3 text-lg"
            placeholder="@username or DREAM-0001"
            maxLength={60}
            autoFocus
            autoComplete="off"
          />
          <button className="btn-primary shrink-0">Search</button>
        </form>

        <div className="mt-8">
          {result.kind === "error" && <p role="alert" className="card font-bold text-[#d92d20]">{result.message}</p>}
          {result.kind === "ok" &&
            (result.items.length > 0 ? (
              <>
                <p className="mb-3 text-sm font-extrabold text-ink/55">
                  {result.items.length} {result.items.length === 1 ? "house" : "houses"} matching “{q}”
                </p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {result.items.map((h) => (
                    <HouseCard key={h.id} house={h} />
                  ))}
                </div>
              </>
            ) : (
              <div className="card max-w-xl">
                <p className="font-bold text-ink">No published house matches “{q}”.</p>
                <p className="mt-1 text-sm text-ink/65">
                  If you sent your house recently it may still be in review or being modeled — check your tracking
                  link. Haven&apos;t sent it yet?
                </p>
                <Link href="/add-your-house" className="btn-primary mt-4">Add your house</Link>
              </div>
            ))}
        </div>
      </div>
    </SiteShell>
  );
}
