"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AppFrame from "@/components/AppFrame";
import { fetchEvents, fetchRoutes, formatMoney, type Listing } from "@/lib/api";

type HomeTab = "buses" | "tours" | "events" | "parcels";

const TABS: { id: HomeTab; label: string }[] = [
  { id: "buses", label: "Buses" },
  { id: "tours", label: "Tourism & Activities" },
  { id: "events", label: "Events" },
  { id: "parcels", label: "Parcels" },
];

function todayPlus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function splitRoute(title: string) {
  const [origin, ...rest] = title.split("→").map((s) => s.trim());
  return { origin: origin || title, destination: rest.join(" → ") || "" };
}

export default function HomeView() {
  const router = useRouter();
  const params = useSearchParams();
  const requestedTab = params.get("tab");
  const initialTab: HomeTab = (["buses", "tours", "events", "parcels"].includes(requestedTab ?? "") ? requestedTab : "buses") as HomeTab;
  const [tab, setTab] = useState<HomeTab>(initialTab);
  const [tripType, setTripType] = useState<"oneway" | "return">("oneway");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState(todayPlus(1));
  const [passengers, setPassengers] = useState("1 adult");
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [routes, setRoutes] = useState<Listing[]>([]);
  const [events, setEvents] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [r, e] = await Promise.allSettled([fetchRoutes(), fetchEvents()]);
      if (!alive) return;
      setRoutes(r.status === "fulfilled" ? r.value : []);
      setEvents(e.status === "fulfilled" ? e.value : []);
      setFailed(r.status === "rejected" && e.status === "rejected");
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const popular = useMemo(() => {
    const base = [...routes];
    if (base.length < 3) {
      const seen = new Set(base.map((r) => r.title.toLowerCase()));
      for (const e of events) {
        if (!seen.has(e.title.toLowerCase())) base.push(e);
      }
    }
    return base.slice(0, 6);
  }, [routes, events]);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ tab });
    if (tab === "buses" || tab === "parcels") {
      if (from.trim()) params.set("from", from.trim());
      if (to.trim()) params.set("to", to.trim());
      if (date) params.set("date", date);
      if (passengers) params.set("passengers", passengers);
    } else if (tab === "events") {
      if (query.trim()) params.set("q", query.trim());
      if (location.trim()) params.set("location", location.trim());
      if (date) params.set("date", date);
    } else {
      if (query.trim()) params.set("q", query.trim());
      if (location.trim()) params.set("from", location.trim());
      if (date) params.set("date", date);
    }
    router.push(`/tickets?${params.toString()}`);
  }

  return (
    <AppFrame active="home">
      <section className="lt-hero">
        <h1>Where are you going?</h1>
        <form className="lt-search-card" onSubmit={search}>
          <div className="lt-tabs" role="tablist" aria-label="What do you want to book?">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? "is-active" : ""}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {(tab === "buses" || tab === "parcels") && (
            <div className="lt-radio-row">
              <label>
                <input
                  type="radio"
                  name="trip-type"
                  checked={tripType === "oneway"}
                  onChange={() => setTripType("oneway")}
                />
                One way
              </label>
              <label>
                <input
                  type="radio"
                  name="trip-type"
                  checked={tripType === "return"}
                  onChange={() => setTripType("return")}
                />
                Return
              </label>
            </div>
          )}

          <div className="lt-field-grid">
            {(tab === "buses" || tab === "parcels") && (
              <>
                <label className="lt-boxed">
                  {tab === "buses" ? "From" : "Collect from"}
                  <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="e.g. Blantyre" />
                </label>
                <label className="lt-boxed">
                  {tab === "buses" ? "To" : "Deliver to"}
                  <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="e.g. Lilongwe" />
                </label>
                <label className="lt-boxed">
                  Departure date
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
                {tab === "buses" ? (
                  <label className="lt-boxed">
                    Passengers
                    <input value={passengers} onChange={(e) => setPassengers(e.target.value)} placeholder="1 adult" />
                  </label>
                ) : (
                  <label className="lt-boxed">
                    Collection date
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                  </label>
                )}
              </>
            )}

            {tab === "events" && (
              <>
                <label className="lt-boxed">
                  Event or category
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Concerts, summit…" />
                </label>
                <label className="lt-boxed">
                  Location
                  <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Lilongwe" />
                </label>
                <label className="lt-boxed">
                  Date
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
              </>
            )}

            {tab === "tours" && (
              <>
                <label className="lt-boxed">
                  Destination or activity
                  <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Mangochi" />
                </label>
                <label className="lt-boxed">
                  Activity
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Boat tour, safari…" />
                </label>
                <label className="lt-boxed">
                  Date
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
              </>
            )}
          </div>

          <button type="submit" className="lt-btn lt-btn-gold lt-search-submit">
            {tab === "buses"
              ? "Search buses"
              : tab === "tours"
                ? "Search activities"
                : tab === "events"
                  ? "Search events"
                  : "Find parcel services"}
          </button>
        </form>
      </section>

      <section className="lt-section">
        <h2>Popular routes</h2>
        {loading ? (
          <div className="lt-card-grid" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="lt-skeleton-card" />
            ))}
          </div>
        ) : failed ? (
          <div className="lt-empty">
            <p>We couldn&apos;t load routes right now.</p>
            <button type="button" className="lt-btn lt-btn-navy" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        ) : popular.length === 0 ? (
          <div className="lt-empty">
            <p>No routes are open yet. Check back soon.</p>
          </div>
        ) : (
          <div className="lt-card-grid">
            {popular.map((item) => {
              const { origin, destination } = splitRoute(item.title);
              const href =
                item.routeId !== undefined
                  ? `/tickets?tab=buses&from=${encodeURIComponent(origin)}&to=${encodeURIComponent(destination)}`
                  : `/checkout/${encodeURIComponent(item.key)}`;
              return (
                <Link key={item.key} href={href} className="lt-route-card">
                  <strong>{item.title}</strong>
                  <span>
                    {item.routeId !== undefined
                      ? `${item.operator ?? "Bus operator"} · Daily departures`
                      : `${item.place ?? "Malawi"} · ${item.fromPrice > 0 ? `From ${formatMoney(item.fromPrice, item.currency)}` : "See details"}`}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="lt-business-strip">
        <div>
          <strong>Own a business?</strong>
          <span>List your buses, tours, events or parcel service on Lumticket.</span>
        </div>
        <a
          href="https://business.lumticket.com"
          className="lt-btn lt-btn-gold"
          target="_blank"
          rel="noopener noreferrer"
        >
          Switch to Lumticket for business ›
        </a>
      </section>
    </AppFrame>
  );
}
