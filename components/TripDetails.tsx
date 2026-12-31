"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import TicketBackdrop from "@/components/TicketBackdrop";
import BuyModal from "@/components/BuyModal";
import SeatPicker, { type SeatChoice } from "@/components/SeatPicker";
import { fetchEvents, fetchRoutes, formatMoney, type Listing } from "@/lib/api";
import { saveBusChoice, clearBusChoice } from "@/lib/busChoice";

type State = { phase: "loading" } | { phase: "error" } | { phase: "missing" } | { phase: "ready"; item: Listing };

export default function TripDetails({ listingKey }: { listingKey: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busChoice, setBusChoice] = useState<SeatChoice | null>(null);
  const [buyOpen, setBuyOpen] = useState(false);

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

  const item = state.phase === "ready" ? state.item : null;

  const destinationName = useMemo(() => {
    if (!item) return "";
    if (item.routeId !== undefined) {
      const parts = item.title.split("→").map((s) => s.trim());
      return parts[1] || parts[0] || item.place || "";
    }
    return item.place ?? item.title;
  }, [item]);

  if (state.phase === "loading") {
    return (
      <div className="lum-page gl-page">
        <TicketBackdrop />
        <SiteNav />
        <section className="lum-checkout-page">
          <div className="lum-checkout-layout" aria-busy="true">
            <div className="lum-skeleton lum-checkout-skel" />
          </div>
        </section>
      </div>
    );
  }

  if (state.phase === "error" || state.phase === "missing" || !item) {
    return (
      <div className="lum-page gl-page">
        <TicketBackdrop />
        <SiteNav />
        <section className="lum-checkout-page">
          <Link href="/tickets" className="lum-back-link" aria-label="Back to trips">
            <ArrowLeft size={18} />
          </Link>
          <div className="lum-empty-state" role="status">
            <p>{state.phase === "error" ? "We couldn't load this trip." : "This trip is no longer available."}</p>
            <button className="lum-button-outline-sm lum-retry" onClick={() => setAttempt((n) => n + 1)}>
              <RefreshCw size={15} />
              <span>Try again</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const isBus = item.routeId !== undefined;

  return (
    <div className="lum-page gl-page">
      <TicketBackdrop />
      <SiteNav />

      <section className="lum-checkout-page">
        <Link href="/tickets?tab=buses" className="lum-back-link" aria-label="Back to trips">
          <ArrowLeft size={18} />
        </Link>

        <div className="lum-tripdetails">
          <header className="lum-tripdetails-head">
            <h2>{isBus ? item.title : item.title}</h2>
          </header>

          {isBus ? (
            <div className="lum-selectseat-card glass-panel">
              <SeatPicker
                key={listingKey}
                routeId={item.routeId!}
                onConfirm={(choice: SeatChoice) => {
                  saveBusChoice(listingKey, choice);
                  setBusChoice(choice);
                  setBuyOpen(true);
                }}
              />
            </div>
          ) : (
            <>
              <button
                type="button"
                className="lum-button-gold lum-buy-btn"
                onClick={() => setBuyOpen(true)}
              >
                <span>Buy · {formatMoney(item.fromPrice, item.currency)}</span>
              </button>
              <p className="lum-form-fineprint">
                From {formatMoney(item.fromPrice, item.currency)} · {item.meta.filter((m) => !m.includes("★")).join(" · ")}
              </p>
            </>
          )}
        </div>
      </section>

      {buyOpen && (
        <BuyModal
          item={item}
          busChoice={busChoice}
          onClose={() => setBuyOpen(false)}
          onPurchased={() => {
            clearBusChoice(listingKey);
            setBusChoice(null);
          }}
        />
      )}
    </div>
  );
}
