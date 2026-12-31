import type { Metadata } from "next";
import TripView from "@/components/TripView";

export const metadata: Metadata = { title: "Select seat" };

export default async function SeatsPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <TripView listingKey={decodeURIComponent(key)} />;
}
