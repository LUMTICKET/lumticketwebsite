import type { Metadata } from "next";
import TripView from "@/components/TripView";

export const metadata: Metadata = { title: "Trip details" };

export default async function TripPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <TripView listingKey={decodeURIComponent(key)} />;
}
