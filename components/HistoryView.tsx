"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import { useCustomerAuth } from "@/components/CustomerAuth";
import { ApiError, fetchCustomerBookings, formatMoney, type CustomerBooking } from "@/lib/api";

function dateLabel(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function statusLabel(status: string) {
  return status.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export default function HistoryView() {
  const { user, loading: authLoading } = useCustomerAuth();
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    if (!user) {
      setBookings([]);
      return;
    }
    setLoading(true);
    setError("");
    (async () => {
      try {
        const rows = await fetchCustomerBookings();
        if (alive) setBookings(rows);
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : "Could not load your history.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const history = useMemo(
    () =>
      bookings.filter((b) => {
        const past = b.scheduledFor ? new Date(b.scheduledFor).getTime() < Date.now() : false;
        return past || ["completed", "delivered", "cancelled", "expired"].includes(b.status);
      }),
    [bookings],
  );

  return (
    <AppFrame active="history" mobileTitle="History">
      <div className="lt-page-title-row">
        <h1>History</h1>
      </div>

      {authLoading ? (
        <div className="lt-card lt-muted-line"><Loader2 className="lt-spin" size={17} /> Loading history…</div>
      ) : !user ? (
        <div className="lt-card lt-inline-prompt">
          <div>
            <strong>Sign in to see your history.</strong>
            <span>Your past and cancelled bookings appear here once you sign in with the email you booked with.</span>
          </div>
          <Link href="/signin" className="lt-btn lt-btn-navy">Sign in or sign up</Link>
        </div>
      ) : loading ? (
        <div className="lt-card lt-muted-line"><Loader2 className="lt-spin" size={17} /> Loading history…</div>
      ) : error ? (
        <div className="lt-empty"><p>{error}</p></div>
      ) : history.length === 0 ? (
        <div className="lt-empty">
          <p>No past bookings yet.</p>
          <Link href="/bookings" className="lt-btn lt-btn-navy">Go to my bookings</Link>
        </div>
      ) : (
        <>
          <div className="lt-bookings-table-wrap lt-card">
            <table className="lt-bookings-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Service</th>
                  <th>Provider</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((b) => {
                  const provider = b.detail?.split("·").pop()?.trim() || "Lumticket partner";
                  return (
                    <tr key={b.id}>
                      <td>{dateLabel(b.scheduledFor)}</td>
                      <td><strong>{b.title}</strong></td>
                      <td>{provider}</td>
                      <td>{formatMoney(b.amount, b.currency)}</td>
                      <td><span className={`lt-badge ${b.status === "cancelled" ? "is-danger" : "is-ok"}`}>{statusLabel(b.status)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="lt-history-cards">
            {history.map((b) => {
              const provider = b.detail?.split("·").pop()?.trim() || "Lumticket partner";
              return (
                <article key={b.id} className="lt-card lt-history-card">
                  <div>
                    <h3>{b.title}</h3>
                    <p>{dateLabel(b.scheduledFor)} · {statusLabel(b.status)}</p>
                    <small>{provider}</small>
                  </div>
                  <strong>{formatMoney(b.amount, b.currency)}</strong>
                </article>
              );
            })}
          </div>
        </>
      )}
    </AppFrame>
  );
}
