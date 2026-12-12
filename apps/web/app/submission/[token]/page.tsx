import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { TrackingView } from "./TrackingView";

// The token in the URL is a secret: never index, never leak it in Referer headers.
export const metadata: Metadata = {
  title: "Your submission",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SubmissionPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { token } = await params;
  const { new: isNew } = await searchParams;
  return (
    <SiteShell>
      <TrackingView token={token} justCreated={isNew === "1"} />
    </SiteShell>
  );
}
