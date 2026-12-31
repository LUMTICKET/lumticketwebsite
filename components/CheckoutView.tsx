"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import CheckoutPanel from "@/components/CheckoutPanel";
import { fetchEvents, fetchRoutes, type Listing } from "@/lib/api";
import { loadBusChoice } from "@/lib/busChoice";

type State = { phase: "loading" } | { phase: "error" } | { phase: "missing" } | { phase: "ready"; item: Listing };

export default function CheckoutView({ listingKey }: { listingKey: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ phase: "loading" });
    (async () => {
      const [events, routes] = await Promise.allSettled([fetchEvents(), fetchRoutes()]);
      if (!alive) return;
      const all = [
        ...(routes.status === "fulfilled" ? routes.value : []),
        ...(events.status === "fulfilled" ? events.value : []),
      ];
      const item = all.find((i) => i.key === listingKey);
      if (item) setState({ phase: "ready", item });
      else if (events.status === "rejected" || routes.status === "rejected") setState({ phase: "error" });
      else setState({ phase: "missing" });
    })();
    return () => {
      alive = false;
    };
  }, [listingKey, attempt]);

  if (state.phase !== "ready") {
    return (
      <AppFrame backHref="/tickets?tab=buses" mobileTitle="Checkout">
        <div className="lt-empty">
          {state.phase === "loading" ? (
            <p>Loading checkout…</p>
          ) : (
            <>
              <p>{state.phase === "error" ? "We couldn't load this ticket right now." : "This ticket is no longer available."}</p>
              <button type="button" className="lt-btn lt-btn-navy" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw size={15} /> Try again
              </button>
              <Link href="/tickets" className="lt-inline-link">
                Browse tickets
              </Link>
            </>
          )}
        </div>
      </AppFrame>
    );
  }

  const item = state.item;
  const isBus = item.routeId !== undefined;
  const savedChoice = isBus ? loadBusChoice(listingKey) : null;

  return (
    <AppFrame
      backHref={
        isBus
          ? `/trip/${encodeURIComponent(listingKey)}`
          : `/trip/${encodeURIComponent(listingKey)}`
      }
      mobileTitle="Review and pay"
    >
      <div className="lt-page-head">
        <Link href={`/trip/${encodeURIComponent(listingKey)}`} className="lt-back-link" aria-label="Back">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1>{item.title}</h1>
          <p>{[item.operator ?? item.subtitle, item.place].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <CheckoutPanel key={listingKey} item={item} initialBusChoice={savedChoice} />
    </AppFrame>
  );
}
