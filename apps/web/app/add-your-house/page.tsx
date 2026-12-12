import type { Metadata } from "next";
import type { PublicDistrict } from "@dreamer/shared";
import { serverGetSafe } from "@/lib/server-api";
import { PageTitle, SiteShell } from "@/components/site/SiteShell";
import { SubmissionForm } from "./SubmissionForm";
import { SavedLinks } from "./SavedLinks";

export const metadata: Metadata = {
  title: "Add your house",
  description: "Send a few photos of your house and I'll model it by hand for Dreamer City. Free, no account needed.",
};

export const revalidate = 60;

export default async function AddYourHousePage() {
  const districts = await serverGetSafe<{ districts: PublicDistrict[] }>("/api/city/districts", 60);
  const neighbourhoods = (districts.data?.districts ?? [])
    .filter((d) => d.kind === "RESIDENTIAL" || d.kind === "VILLAGE")
    .map((d) => d.name);

  return (
    <SiteShell>
      <PageTitle kicker="Free · no account needed" title="Add your house">
        Send 2–5 photos of the outside of your home. I&apos;ll model it by hand in Blender and give it a plot in
        Dreamer City with your username above it.
      </PageTitle>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-[1.5fr_1fr]">
        <SubmissionForm neighbourhoods={neighbourhoods} />
        <aside className="space-y-4">
          <SavedLinks />
          <div className="card">
            <h2 className="font-display text-xl font-extrabold text-ink">Photo tips</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/70">
              <li>The front of the house, straight on, in daylight.</li>
              <li>One or two from the corners so I can see the sides.</li>
              <li>The roof or terrace if it&apos;s visible.</li>
              <li>Try to avoid people, vehicle number plates and street signs.</li>
            </ul>
          </div>
          <div className="card">
            <h2 className="font-display text-xl font-extrabold text-ink">Your privacy</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/70">
              <li>Photos are stored privately and only used to model your house.</li>
              <li>Don&apos;t send your street address — just your city or village.</li>
              <li>The house goes on a fictional plot, not its real location.</li>
              <li>You can ask for removal at any time from your tracking link.</li>
              <li>Never share your Instagram password with anyone, including us.</li>
            </ul>
          </div>
          <div className="card">
            <h2 className="font-display text-xl font-extrabold text-ink">What happens next</h2>
            <p className="mt-2 text-sm text-ink/70">
              You&apos;ll get a private tracking link showing each step: review, modeling and publishing. Modeling by
              hand takes time, so please be patient — there&apos;s no fixed date. Adding your house never requires
              following, subscribing or liking anything.
            </p>
          </div>
        </aside>
      </div>
    </SiteShell>
  );
}
