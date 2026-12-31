"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import SeatPicker, { type SeatChoice } from "@/components/SeatPicker";
import { fetchEvents, fetchRoutes, formatMoney, type Listing } from "@/lib/api";
import { clearBusChoice, saveBusChoice } from "@/lib/busChoice";

type State =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "missing" }
  | { phase: "ready"; item: Listing };

function dateLabel(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

export default function TripView({ listingKey }: { listingKey: string }) {
  const router = useRouter();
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

  const item = state.phase === "ready" ? state.item : null;
  const isBus = item?.routeId !== undefined;

  if (state.phase !== "ready" || !item) {
    return (
      <AppFrame backHref="/tickets?tab=buses" mobileTitle="Trip details">
        <div className="lt-empty">
          {state.phase === "loading" ? (
            <p>Loading trip…</p>
          ) : (
            <>
              <p>{state.phase === "error" ? "We couldn't load this trip." : "This trip is no longer available."}</p>
              <button type="button" className="lt-btn lt-btn-navy" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw size={15} /> Try again
              </button>
            </>
          )}
        </div>
      </AppFrame>
    );
  }

  function continueWithSeats(choice: SeatChoice) {
    if (!item) return;
    saveBusChoice(item.key, choice);
    router.push(`/checkout/${encodeURIComponent(item.key)}`);
  }

  return (
    <AppFrame
      backHref={`/tickets?tab=${isBus ? "buses" : item.group === "Events" ? "events" : "tours"}`}
      mobileTitle={isBus ? "Choose seats" : "Details"}
    >
      <div className="lt-page-head">
        <Link href={`/tickets?tab=${isBus ? "buses" : item.group === "Events" ? "events" : "tours"}`} className="lt-back-link" aria-label="Back">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1>{item.title}</h1>
          <p>{[item.operator ?? item.subtitle, item.place, dateLabel(item.startsAt)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <div className="lt-detail-layout">
        <section className="lt-card lt-detail-main">
          {isBus ? (
            <>
              <div className="lt-route-summary">
                <div>
                  <span>Route</span>
                  <strong>{item.title}</strong>
                </div>
                <div>
                  <span>Operator</span>
                  <strong>{item.operator ?? "Lumticket partner"}</strong>
                </div>
                <div>
                  <span>Fare</span>
                  <strong>{formatMoney(item.fromPrice, item.currency)} per seat</strong>
                </div>
              </div>
              <SeatPicker routeId={item.routeId!} onConfirm={continueWithSeats} />
            </>
          ) : (
            <>
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="lt-detail-poster" src={item.image} alt={`${item.title} poster`} />
              )}
              <h2 className="lt-card-title">{item.title}</h2>
              <p className="lt-detail-copy">
                {item.subtitle ?? (item.group === "Events" ? "Live event" : "Tourism and activities")}
              </p>
              <dl className="lt-detail-list">
                <div>
                  <dt>When</dt>
                  <dd>{dateLabel(item.startsAt) || "Choose at checkout"}</dd>
                </div>
                <div>
                  <dt>Where</dt>
                  <dd>{item.place ?? "Malawi"}</dd>
                </div>
                <div>
                  <dt>Organiser</dt>
                  <dd>{item.operator ?? "Lumticket partner"}</dd>
                </div>
                {item.tiers && item.tiers.length > 0 && (
                  <div>
                    <dt>Tickets</dt>
                    <dd>
                      {item.tiers.map((t) => `${t.name} · ${formatMoney(t.price, t.currency)}`).join("  |  ")}
                    </dd>
                  </div>
                )}
              </dl>
              <button
                type="button"
                className="lt-btn lt-btn-gold lt-detail-cta"
                onClick={() => {
                  clearBusChoice(item.key);
                  router.push(`/checkout/${encodeURIComponent(item.key)}`);
                }}
              >
                Continue · {item.fromPrice > 0 ? formatMoney(item.fromPrice, item.currency) : "See price"}
              </button>
            </>
          )}
        </section>

        <aside className="lt-card lt-detail-side">
          <h3>Your trip</h3>
          <dl>
            <div><dt>Route</dt><dd>{item.title}</dd></div>
            <div><dt>Operator</dt><dd>{item.operator ?? "Lumticket partner"}</dd></div>
            <div><dt>From</dt><dd>{item.fromPrice > 0 ? formatMoney(item.fromPrice, item.currency) : "See tickets"}</dd></div>
            <div><dt>Status</dt><dd>{item.status.replace("-", " ")}</dd></div>
          </dl>
          <p className="lt-fineprint">No account is needed to book. Enter your email, confirm the code we send, then pay. After payment, we email a password so you can sign in and see your bookings.</p>
        </aside>
      </div>
    </AppFrame>
  );
}
