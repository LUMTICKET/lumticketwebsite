"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import { useCustomerAuth } from "@/components/CustomerAuth";
import {
  ApiError,
  fetchCustomerBookings,
  formatMoney,
  lookupGuestBooking,
  type CustomerBooking,
} from "@/lib/api";

type Tab = "upcoming" | "completed" | "cancelled";

function whenLabel(iso: string) {
  if (!iso) return "Date to be confirmed";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function timeLabel(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

const KIND_LABEL: Record<string, string> = {
  bus: "Bus",
  event: "Event",
  parcel: "Parcel",
};

function statusClass(status: string) {
  if (status === "cancelled" || status === "expired") return "is-danger";
  if (status === "completed" || status === "confirmed" || status === "upcoming" || status === "delivered") return "is-ok";
  return "is-warn";
}

function tabOf(booking: CustomerBooking): Tab {
  if (booking.status === "cancelled" || booking.status === "expired") return "cancelled";
  if (booking.status === "completed" || booking.status === "delivered") return "completed";
  return "upcoming";
}

export default function BookingsView() {
  const { user, loading: authLoading } = useCustomerAuth();
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("upcoming");
  const [selected, setSelected] = useState<CustomerBooking | null>(null);
  const [reference, setReference] = useState("");
  const [contact, setContact] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [guestFound, setGuestFound] = useState<CustomerBooking | null>(null);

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
        if (alive) setError(err instanceof ApiError ? err.message : "Could not load your bookings.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const filtered = useMemo(() => bookings.filter((b) => tabOf(b) === tab), [bookings, tab]);

  async function findGuest(e: React.FormEvent) {
    e.preventDefault();
    setLookupError("");
    setGuestFound(null);
    setLookupBusy(true);
    try {
      const found = await lookupGuestBooking(reference.trim(), contact.trim());
      setGuestFound(found);
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : "Could not find that booking.");
    } finally {
      setLookupBusy(false);
    }
  }

  const detail = selected ?? guestFound;

  return (
    <AppFrame active="bookings" mobileTitle="My bookings">
      <div className="lt-page-title-row">
        <h1>My bookings</h1>
        {user && <span className="lt-muted-line">Signed in as {user.email}</span>}
      </div>

      {!authLoading && !user && (
        <div className="lt-card lt-inline-prompt">
          <div>
            <strong>Keep every ticket in one place.</strong>
            <span>Sign in with your email or Google. Booked without signing in? Use the password we emailed after your booking.</span>
          </div>
          <Link href="/signin" className="lt-btn lt-btn-navy">Sign in or sign up</Link>
        </div>
      )}

      {detail && (
        <div className="lt-card lt-booking-detail">
          <div className="lt-booking-detail-head">
            <div>
              <span className="lt-badge is-ok">{detail.status}</span>
              <h2>{detail.title}</h2>
              <p>{detail.detail ?? KIND_LABEL[detail.kind] ?? "Booking"}</p>
            </div>
            <button type="button" className="lt-link-btn" onClick={() => { setSelected(null); setGuestFound(null); }}>
              Close
            </button>
          </div>
          <dl className="lt-ticket-facts">
            <div><dt>Reference</dt><dd><strong>{detail.reference}</strong></dd></div>
            <div><dt>Date</dt><dd>{whenLabel(detail.scheduledFor)}{timeLabel(detail.scheduledFor) ? `, ${timeLabel(detail.scheduledFor)}` : ""}</dd></div>
            <div><dt>Type</dt><dd>{KIND_LABEL[detail.kind] ?? detail.kind}</dd></div>
            <div><dt>Total</dt><dd>{formatMoney(detail.amount, detail.currency)}</dd></div>
          </dl>
          <p className="lt-fineprint">
            Show reference <strong>{detail.reference}</strong> at boarding or entry. Your confirmation email also has the full ticket.
          </p>
        </div>
      )}

      {user && (
        <>
          <div className="lt-pill-tabs" role="tablist" aria-label="Bookings">
            {(["upcoming", "completed", "cancelled"] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "is-active" : ""} onClick={() => setTab(t)}>
                {t === "upcoming" ? "Upcoming" : t === "completed" ? "Completed" : "Cancelled"}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="lt-card lt-muted-line"><Loader2 className="lt-spin" size={17} /> Loading bookings…</div>
          ) : error ? (
            <div className="lt-empty"><p>{error}</p></div>
          ) : filtered.length === 0 ? (
            <div className="lt-empty">
              <p>No {tab} bookings yet.</p>
              <Link href="/" className="lt-btn lt-btn-navy">Find a trip</Link>
            </div>
          ) : (
            <>
              <div className="lt-bookings-table-wrap lt-card">
                <table className="lt-bookings-table">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Type</th>
                      <th>Date</th>
                      <th>Ref</th>
                      <th>Status</th>
                      <th aria-label="Ticket" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((b) => (
                      <tr key={b.id}>
                        <td><strong>{b.title}</strong>{b.detail ? <small>{b.detail}</small> : null}</td>
                        <td>{KIND_LABEL[b.kind] ?? b.kind}</td>
                        <td>{whenLabel(b.scheduledFor)}</td>
                        <td>{b.reference}</td>
                        <td><span className={`lt-badge ${statusClass(b.status)}`}>{b.status}</span></td>
                        <td><button type="button" className="lt-link-btn" onClick={() => setSelected(b)}>View ticket</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lt-booking-cards">
                {filtered.map((b) => (
                  <article key={b.id} className="lt-card lt-booking-card">
                    <div>
                      <h3>{b.title}</h3>
                      <span className={`lt-badge ${statusClass(b.status)}`}>{b.status}</span>
                      <p>{KIND_LABEL[b.kind] ?? b.kind} · {whenLabel(b.scheduledFor)}{timeLabel(b.scheduledFor) ? `, ${timeLabel(b.scheduledFor)}` : ""}</p>
                    </div>
                    <button type="button" className="lt-link-btn" onClick={() => setSelected(b)}>View ticket</button>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <form className="lt-card lt-guest-lookup" onSubmit={findGuest}>
        <div>
          <h2 className="lt-card-title">Find a booking</h2>
          <p className="lt-muted-line">Use your booking reference and the email or phone you booked with.</p>
        </div>
        <div className="lt-guest-lookup-fields">
          <label className="lt-field">
            <span>Booking reference</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="LMT-BUS-XXXXXXXX" required disabled={lookupBusy} />
          </label>
          <label className="lt-field">
            <span>Email or phone used to book</span>
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="you@example.com or 0999 000 000" required disabled={lookupBusy} />
          </label>
          <button type="submit" className="lt-btn lt-btn-navy" disabled={lookupBusy}>
            {lookupBusy ? <Loader2 className="lt-spin" size={16} /> : <Search size={16} />}
            <span>Find booking</span>
          </button>
        </div>
        {lookupError && <p className="lt-alert" role="alert">{lookupError}</p>}
        {guestFound && !selected && (
          <p className="lt-notice" role="status">Found <strong>{guestFound.reference}</strong> — showing it above.</p>
        )}
      </form>
    </AppFrame>
  );
}
