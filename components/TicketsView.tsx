"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import { API_BASE, fetchEvents, fetchRoutes, formatMoney, type Listing } from "@/lib/api";

type Tab = "buses" | "tours" | "events" | "parcels";

interface ParcelItem {
  key: string;
  name: string;
  operator: string;
  originCoverage: string[];
  destinationCoverage: string[];
  description: string;
  days: string;
  price: number;
  currency: string;
  phone: string | null;
}

const TAB_META: Record<Tab, { title: string; unit: string }> = {
  buses: { title: "buses", unit: "buses" },
  tours: { title: "activities", unit: "activities" },
  events: { title: "events", unit: "events" },
  parcels: { title: "parcel services", unit: "parcel services" },
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");
const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
};

function normalizeParcels(data: unknown): ParcelItem[] {
  const raw = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).parcelServices)
      ? ((data as Record<string, unknown>).parcelServices as unknown[])
      : [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, index) => {
      const operatorRaw = item.operator as Record<string, unknown> | undefined;
      const minDays = num(item.expectedDeliveryMinDays);
      const maxDays = num(item.expectedDeliveryMaxDays);
      const days =
        minDays && maxDays && minDays !== maxDays
          ? `${minDays} to ${maxDays} days`
          : minDays
            ? `${minDays} day${minDays > 1 ? "s" : ""}`
            : "Delivery time confirmed at booking";
      return {
        key: `parcel-${str(item.id) || index}`,
        name: str(item.name) || "Parcel service",
        operator: str(operatorRaw?.businessName) || "Courier",
        originCoverage: Array.isArray(item.originCoverage) ? item.originCoverage.map(String) : [],
        destinationCoverage: Array.isArray(item.destinationCoverage) ? item.destinationCoverage.map(String) : [],
        description: str(item.description) || "Courier service",
        days,
        price: num(item.baseFee),
        currency: str(item.currency) || "MWK",
        phone: str(item.contactPhone) || str(operatorRaw?.phone) || null,
      };
    });
}

function dateLabel(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export default function TicketsView() {
  const router = useRouter();
  const params = useSearchParams();
  const initialTab = (["buses", "tours", "events", "parcels"].includes(params.get("tab") ?? "")
    ? params.get("tab")
    : "buses") as Tab;

  const [tab, setTab] = useState<Tab>(initialTab);
  const [routes, setRoutes] = useState<Listing[]>([]);
  const [events, setEvents] = useState<Listing[]>([]);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [from] = useState(params.get("from") ?? "");
  const [to] = useState(params.get("to") ?? "");
  const [query, setQuery] = useState(params.get("q") ?? params.get("location") ?? "");
  const [date] = useState(params.get("date") ?? "");
  const [sort, setSort] = useState<"recommended" | "cheapest" | "earliest">("recommended");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    (async () => {
      const [r, e, p] = await Promise.allSettled([
        fetchRoutes(),
        fetchEvents(),
        fetch(`${API_BASE}/api/catalog/parcel-services`, { cache: "no-store" }).then((res) =>
          res.ok ? res.json() : Promise.reject(new Error("parcel catalog failed")),
        ),
      ]);
      if (!alive) return;
      setRoutes(r.status === "fulfilled" ? r.value : []);
      setEvents(e.status === "fulfilled" ? e.value : []);
      setParcels(p.status === "fulfilled" ? normalizeParcels(p.value) : []);
      setFailed(r.status === "rejected" && e.status === "rejected" && p.status === "rejected");
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  const listings = useMemo(() => {
    const base = tab === "buses" ? routes : tab === "tours" ? events.filter((e) => e.group === "Travel & Tourism") : tab === "events" ? events.filter((e) => e.group === "Events") : [];
    const term = query.trim().toLowerCase();
    let result = base.filter((item) => {
      if (from && !`${item.title} ${item.place ?? ""}`.toLowerCase().includes(from.toLowerCase())) return false;
      if (to && !`${item.title} ${item.place ?? ""}`.toLowerCase().includes(to.toLowerCase())) return false;
      if (term) {
        const haystack = [item.title, item.operator, item.place, ...item.meta].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (filter !== "all" && (item.operator ?? "") !== filter) return false;
      return true;
    });
    if (sort === "cheapest") result = [...result].sort((a, b) => a.fromPrice - b.fromPrice);
    if (sort === "earliest") {
      result = [...result].sort((a, b) => {
        const at = a.startsAt ? new Date(a.startsAt).getTime() : Number.MAX_SAFE_INTEGER;
        const bt = b.startsAt ? new Date(b.startsAt).getTime() : Number.MAX_SAFE_INTEGER;
        return at - bt;
      });
    }
    return result;
  }, [tab, routes, events, from, to, query, sort, filter]);

  const parcelResults = useMemo(() => {
    const term = query.trim().toLowerCase();
    let result = parcels.filter((item) => {
      const coverage = [...item.originCoverage, ...item.destinationCoverage, item.name, item.operator, item.description].join(" ").toLowerCase();
      if (from && !coverage.includes(from.toLowerCase())) return false;
      if (to && !coverage.includes(to.toLowerCase())) return false;
      if (term && !coverage.includes(term)) return false;
      if (filter !== "all" && item.operator !== filter) return false;
      return true;
    });
    if (sort === "cheapest") result = [...result].sort((a, b) => a.price - b.price);
    return result;
  }, [parcels, query, from, to, sort, filter]);

  const operators = useMemo(() => {
    if (tab === "parcels") return Array.from(new Set(parcels.map((p) => p.operator))).filter(Boolean);
    return Array.from(new Set(listings.map((i) => i.operator).filter((v): v is string => Boolean(v))));
  }, [tab, listings, parcels]);

  const subtitle =
    tab === "parcels"
      ? [from, to, date ? dateLabel(date) : ""].filter(Boolean).join(" · ") || "All parcel services"
      : [from, to, query, date ? dateLabel(date) : ""].filter(Boolean).join(" · ") ||
        (tab === "buses" ? "All routes" : `All ${TAB_META[tab].title}`);

  const changeSearch = () => {
    if (tab === "buses") router.push("/");
    else router.push(`/?tab=${tab}`);
  };

  return (
    <AppFrame backHref="/" mobileTitle={tab === "buses" ? "Bus results" : tab === "events" ? "Events" : tab === "tours" ? "Activities" : "Parcel services"}>
      <div className="lt-results-head">
        <Link href="/" className="lt-back-link" aria-label="Back to home">
          <ArrowLeft size={18} />
        </Link>
        <div className="lt-results-title">
          <h1>
            {tab === "buses"
              ? from || to
                ? `${from || "Anywhere"} → ${to || "Anywhere"}`
                : "Bus results"
              : tab === "events"
                ? "Events"
                : tab === "tours"
                  ? "Tourism & activities"
                  : "Parcel services"}
          </h1>
          <p>{subtitle}</p>
        </div>
        <button type="button" className="lt-btn lt-btn-outline lt-change-search" onClick={changeSearch}>
          Change search
        </button>
      </div>

      <div className="lt-results-layout">
        <aside className="lt-filters">
          <label className="lt-filter-field">
            <span>{tab === "buses" ? "Search route" : tab === "parcels" ? "Search service" : "Search"}</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type to filter…" />
          </label>
          <label className="lt-filter-field">
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="recommended">Recommended</option>
              <option value="cheapest">Cheapest first</option>
              <option value="earliest">Earliest</option>
            </select>
          </label>
          <label className="lt-filter-field">
            <span>Provider</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All providers</option>
              {operators.map((operator) => (
                <option key={operator} value={operator}>
                  {operator}
                </option>
              ))}
            </select>
          </label>
          <div className="lt-filter-note">Filters use the live Lumticket catalog.</div>
        </aside>

        <section className="lt-results-list" aria-live="polite">
          {loading ? (
            <>
              <div className="lt-skeleton-row" />
              <div className="lt-skeleton-row" />
              <div className="lt-skeleton-row" />
            </>
          ) : failed ? (
            <div className="lt-empty">
              <p>We couldn&apos;t load results right now.</p>
              <button type="button" className="lt-btn lt-btn-navy" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw size={15} /> Try again
              </button>
            </div>
          ) : tab === "parcels" ? (
            parcelResults.length === 0 ? (
              <NoResults onRetry={() => { setQuery(""); setFilter("all"); }} />
            ) : (
              <>
                <p className="lt-result-count">{parcelResults.length} parcel service{parcelResults.length === 1 ? "" : "s"} found</p>
                {parcelResults.map((p) => (
                  <article key={p.key} className="lt-result-card">
                    <div className="lt-result-main">
                      <div className="lt-result-logo">{p.operator.slice(0, 1)}</div>
                      <div>
                        <h2>{p.name}</h2>
                        <p className="lt-result-sub">
                          {p.operator} · {p.originCoverage.join(", ") || "Malawi"} → {p.destinationCoverage.join(", ") || "Nationwide"}
                        </p>
                        <p className="lt-result-desc">{p.description}</p>
                        <p className="lt-result-meta">{p.days} · Contact provider to book</p>
                      </div>
                    </div>
                    <div className="lt-result-side">
                      <strong>{p.price > 0 ? formatMoney(p.price, p.currency) : "Quote on request"}</strong>
                      {p.phone ? (
                        <a href={`tel:${p.phone}`} className="lt-btn lt-btn-gold">
                          Call provider
                        </a>
                      ) : (
                        <span className="lt-badge">Contact provider</span>
                      )}
                    </div>
                  </article>
                ))}
              </>
            )
          ) : listings.length === 0 ? (
            <NoResults onRetry={() => { setQuery(""); setFilter("all"); setSort("recommended"); }} />
          ) : (
            <>
              <p className="lt-result-count">
                {listings.length} {TAB_META[tab].unit} found
              </p>
              {listings.map((item) => (
                <article key={item.key} className="lt-result-card">
                  <div className="lt-result-main">
                    <div className="lt-result-logo">{item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" />
                    ) : (
                      (item.operator ?? item.title).slice(0, 1).toUpperCase()
                    )}</div>
                    <div>
                      <h2>{item.title}</h2>
                      <p className="lt-result-sub">
                        {[item.operator ?? item.subtitle, item.place].filter(Boolean).join(" · ")}
                      </p>
                      <p className="lt-result-desc">
                        {item.startsAt ? dateLabel(item.startsAt) : item.meta.filter((m) => !m.includes("★")).join(" · ") || "Daily departures"}
                      </p>
                      {item.tiers && item.tiers.length > 0 && (
                        <p className="lt-result-meta">{item.tiers.map((t) => t.name).join(", ")}</p>
                      )}
                    </div>
                  </div>
                  <div className="lt-result-side">
                    <strong>{item.fromPrice > 0 ? formatMoney(item.fromPrice, item.currency) : "See details"}</strong>
                    <span className="lt-result-unit">{tab === "buses" ? "per person" : "from"}</span>
                    <Link
                      href={
                        item.routeId !== undefined
                          ? `/trip/${encodeURIComponent(item.key)}`
                          : `/checkout/${encodeURIComponent(item.key)}`
                      }
                      className="lt-btn lt-btn-gold"
                    >
                      Book
                    </Link>
                  </div>
                </article>
              ))}
            </>
          )}
        </section>
      </div>
    </AppFrame>
  );
}

function NoResults({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="lt-empty">
      <h2>No results</h2>
      <p>Try a different route, date or search term.</p>
      <button type="button" className="lt-btn lt-btn-navy" onClick={onRetry}>
        Clear filters
      </button>
    </div>
  );
}
