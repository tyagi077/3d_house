import type { Metadata } from "next";
import ExploreClient from "./ExploreClient";

export const metadata: Metadata = {
  title: "Explore the city",
  description: "Walk, drive and fly around Dreamer City. Find any house by Instagram username.",
};

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ house?: string }> }) {
  const { house } = await searchParams;
  const houseId = typeof house === "string" && /^DREAM-\d{1,9}$/i.test(house) ? house.toUpperCase() : undefined;
  return <ExploreClient initialHouseId={houseId} />;
}
