import { Suspense } from "react";
import type { Metadata } from "next";
import TicketsView from "@/components/TicketsView";

export const metadata: Metadata = { title: "Search trips & events" };

export default function TicketsPage() {
  return (
    <Suspense fallback={<div className="lt-page-loading">Loading results…</div>}>
      <TicketsView />
    </Suspense>
  );
}
