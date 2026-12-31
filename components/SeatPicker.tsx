"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Clock, Loader2, RefreshCw } from "lucide-react";
import { fetchDepartures, fetchSeatMap, formatMoney, type Departure, type SeatMap } from "@/lib/api";

export interface SeatChoice {
  departure: Departure;
  seats: string[];
}

function when(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: iso, time: "" };
  return {
    day: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function SeatPicker({
  routeId,
  initial,
  error,
  onConfirm,
}: {
  routeId: number;
  initial?: SeatChoice | null;
  error?: string;
  onConfirm: (choice: SeatChoice) => void;
}) {
  const [departures, setDepartures] = useState<Departure[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [departure, setDeparture] = useState<Departure | null>(initial?.departure ?? null);
  const [map, setMap] = useState<SeatMap | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [picked, setPicked] = useState<string[]>(initial?.seats ?? []);
  const [note, setNote] = useState("");

  const loadDepartures = useCallback(async () => {
    setLoadFailed(false);
    setDepartures(null);
    try {
      const ds = await fetchDepartures(routeId);
      setDepartures(ds);
      if (ds.length === 1) {
        setDeparture(ds[0]);
        setPicked([]);
        setNote("");
      }
    } catch {
      setLoadFailed(true);
    }
  }, [routeId]);

  useEffect(() => {
    void loadDepartures();
  }, [loadDepartures]);

  useEffect(() => {
    if (!departure) return;
    let alive = true;
    const load = async () => {
      try {
        const next = await fetchSeatMap(departure.id);
        if (!alive) return;
        setMap(next);
        setMapFailed(false);
        setPicked((cur) => {
          const stillFree = cur.filter((s) => !next.taken.includes(s));
          if (stillFree.length !== cur.length) setNote("A seat you chose was just taken. Please pick another.");
          return stillFree;
        });
      } catch {
        if (alive) setMapFailed(true);
      }
    };
    setMap(null);
    void load();
    const timer = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [departure]);

  const taken = useMemo(() => new Set(map?.taken ?? []), [map]);
  const max = Math.max(1, map?.maxPerOrder ?? 1);

  function toggle(seat: string) {
    setNote("");
    setPicked((cur) => {
      if (cur.includes(seat)) return cur.filter((s) => s !== seat);
      if (cur.length >= max) {
        setNote(`You can book up to ${max} seat${max > 1 ? "s" : ""} at a time.`);
        return cur;
      }
      return [...cur, seat].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    });
  }

  if (!departure) {
    return (
      <div className="lt-seatpicker">
        {error && <p className="lt-alert">{error}</p>}
        <h2 className="lt-card-title">Choose a departure</h2>
        {loadFailed ? (
          <div className="lt-empty lt-empty-inline">
            <p>We couldn&apos;t load departures.</p>
            <button type="button" className="lt-btn lt-btn-outline" onClick={loadDepartures}>
              <RefreshCw size={15} /> Try again
            </button>
          </div>
        ) : departures === null ? (
          <p className="lt-muted-line">
            <Loader2 className="lt-spin" size={17} /> Loading departures…
          </p>
        ) : departures.length === 0 ? (
          <p className="lt-muted-line">No departures are open for booking on this route yet. Please check back soon.</p>
        ) : (
          <div className="lt-departure-list">
            {departures.map((d) => {
              const w = when(d.departureAt);
              const full = d.seatsLeft <= 0;
              return (
                <button
                  key={d.id}
                  type="button"
                  disabled={full}
                  className="lt-departure-card"
                  onClick={() => {
                    setDeparture(d);
                    setPicked([]);
                    setNote("");
                  }}
                >
                  <span className="lt-departure-when">
                    <span><CalendarDays size={16} /> {w.day}</span>
                    <span><Clock size={16} /> {w.time}</span>
                  </span>
                  <span className="lt-departure-meta">
                    <strong>{formatMoney(d.price, d.currency)}</strong>
                    <small className={d.seatsLeft <= 5 ? "is-low" : ""}>
                      {full ? "Full" : `${d.seatsLeft} seat${d.seatsLeft === 1 ? "" : "s"} left`}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const w = when(departure.departureAt);
  const seats = Array.from({ length: map?.seatsTotal ?? departure.seatsTotal }, (_, i) => String(i + 1));
  const total = picked.length * departure.price;

  return (
    <div className="lt-seatpicker">
      <div className="lt-seatpicker-head">
        <button type="button" className="lt-back-link" onClick={() => { setDeparture(null); setPicked([]); setMap(null); }}>
          <ArrowLeft size={17} />
        </button>
        <div>
          <h2 className="lt-card-title">Choose {max > 1 ? "your" : "a"} seat</h2>
          <p className="lt-muted-line">
            {w.day} · {w.time}
          </p>
        </div>
      </div>

      <div className="lt-seat-legend">
        <span><i className="lt-seat-dot is-selected" /> Selected</span>
        <span><i className="lt-seat-dot is-taken" /> Taken</span>
        <span><i className="lt-seat-dot" /> Available</span>
      </div>

      {error && <p className="lt-alert">{error}</p>}
      {mapFailed && <p className="lt-alert">The seat map couldn&apos;t refresh. Showing the last known seats.</p>}
      {map === null ? (
        <p className="lt-muted-line">
          <Loader2 className="lt-spin" size={17} /> Loading seats…
        </p>
      ) : (
        <div className="lt-seat-grid" role="group" aria-label="Seats">
          {seats.map((seat) => {
            const isTaken = taken.has(seat);
            const isPicked = picked.includes(seat);
            return (
              <button
                key={seat}
                type="button"
                disabled={isTaken}
                aria-pressed={isPicked}
                aria-label={`Seat ${seat}${isTaken ? " taken" : isPicked ? " selected" : " available"}`}
                className={`lt-seat${isPicked ? " is-selected" : ""}${isTaken ? " is-taken" : ""}`}
                onClick={() => toggle(seat)}
              >
                {isTaken ? "×" : isPicked ? `✓ ${seat}` : seat}
              </button>
            );
          })}
        </div>
      )}

      {note && <p className="lt-alert">{note}</p>}

      <div className="lt-seat-footer">
        <div>
          <span>Seats {picked.length ? picked.join(", ") : "none selected"}</span>
          <strong>{picked.length ? formatMoney(total, departure.currency) : "Select a seat"}</strong>
        </div>
        <button
          type="button"
          className="lt-btn lt-btn-gold"
          disabled={picked.length === 0 || !map}
          onClick={() => onConfirm({ departure, seats: picked })}
        >
          Continue with {picked.length || "seat"}
        </button>
      </div>
    </div>
  );
}
