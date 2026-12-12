import type { Metadata } from "next";
import Link from "next/link";
import { INSTAGRAM_URL, YOUTUBE_URL } from "@/lib/config";
import { PageTitle, SiteShell } from "@/components/site/SiteShell";

export const metadata: Metadata = {
  title: "About & privacy",
  description: "How Dreamer City works, what happens to your photos, and how to remove a house.",
};

export default function AboutPage() {
  return (
    <SiteShell>
      <PageTitle kicker="About" title="A city made of real homes">
        Dreamer City is a 3D world where every house is a hand-made model of a real home, sent in by the person who
        lives there.
      </PageTitle>
      <div className="mx-auto grid max-w-6xl gap-4 px-4 md:grid-cols-2">
        <Section title="How houses are made">
          <p>
            Every house is modeled by hand in Blender from the photos its owner sends. There are no templates and no
            automatic generators — if a house isn&apos;t finished yet, it simply isn&apos;t in the city yet. Modeling
            takes time, so houses are added one by one.
          </p>
        </Section>
        <Section title="Your photos are private">
          <ul className="list-disc space-y-1 pl-5">
            <li>Photos are stored privately and are only seen by me while modeling your house.</li>
            <li>They are never shown in the city, on house pages, or through any public link.</li>
            <li>Only the finished 3D model is public.</li>
            <li>You can ask for your photos to be deleted at any time (see below).</li>
          </ul>
        </Section>
        <Section title="No real addresses">
          <p>
            We only ask for your city or village name, to help with the style of the model. Houses are placed on
            fictional plots in fictional neighbourhoods — the location in Dreamer City has nothing to do with where
            you live. Please don&apos;t include street addresses or anything that identifies people in your photos.
          </p>
        </Section>
        <Section title="Free, with no strings attached">
          <p>
            Adding your house is free. It never depends on following, subscribing, liking, commenting or watching
            anything. We will never ask for your Instagram or YouTube password.
          </p>
        </Section>
        <Section title="Remove a house or your photos" id="removal">
          <p>
            Open the private tracking link you got when you sent your house and press{" "}
            <strong>“Request removal”</strong>. That flags your submission for removal; I then take your house out
            of the city and permanently delete your photos (this is done by hand, usually within a few days). If you lost your link, message the Instagram account below from the
            same Instagram account you used for the submission.
          </p>
        </Section>
        <Section title="Get in touch">
          <ul className="space-y-1">
            {INSTAGRAM_URL ? (
              <li><a className="font-extrabold text-brand" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram ↗</a></li>
            ) : null}
            {YOUTUBE_URL ? (
              <li><a className="font-extrabold text-brand" href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer">YouTube ↗</a></li>
            ) : null}
            {!INSTAGRAM_URL && !YOUTUBE_URL ? <li>Contact links haven&apos;t been set up yet.</li> : null}
          </ul>
        </Section>
      </div>
      <div className="mx-auto mt-8 flex max-w-6xl flex-wrap gap-3 px-4">
        <Link href="/add-your-house" className="btn-primary">Add your house</Link>
        <Link href="/explore" className="btn-secondary">Explore the city</Link>
      </div>
    </SiteShell>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-24 leading-relaxed text-ink/75">
      <h2 className="mb-2 font-display text-2xl font-extrabold text-ink">{title}</h2>
      {children}
    </section>
  );
}
