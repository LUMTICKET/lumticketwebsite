"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Minus, Plus } from "lucide-react";
import PaidTicket, { type VerifyState } from "@/components/PaidTicket";
import SeatPicker, { type SeatChoice } from "@/components/SeatPicker";
import { useCustomerAuth } from "@/components/CustomerAuth";
import {
  ApiError,
  clearConfirmedEmail,
  confirmEmailCode,
  formatMoney,
  getCheckoutConfig,
  loadConfirmedEmail,
  saveConfirmedEmail,
  sendEmailCode,
  startBusCheckout,
  startTicketCheckout,
  waitForTicket,
  type ConfirmedEmail,
  type EmailChallenge,
  type Listing,
  type PayMethod,
} from "@/lib/api";

interface Receipt {
  reference: string;
  emailed: boolean;
  email: string;
  total: string;
  unitTotal: string;
  when: string;
  quantity: number;
  seats?: string[];
  tickets?: { reference: string; seat?: string }[];
}

const MAX_QTY_CAP = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatWhen(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: iso.length > 10 ? "short" : undefined });
}

export default function CheckoutPanel({
  item,
  initialBusChoice = null,
  onDone,
}: {
  item: Listing;
  initialBusChoice?: SeatChoice | null;
  onDone?: () => void;
}) {
  const { user } = useCustomerAuth();
  const MAX_QTY = Math.min(MAX_QTY_CAP, item.maxPerUser ?? MAX_QTY_CAP);
  const [email, setEmail] = useState("");
  const [confirmed, setConfirmed] = useState<ConfirmedEmail | null>(null);
  const [challenge, setChallenge] = useState<EmailChallenge | null>(null);
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [verify, setVerify] = useState<VerifyState>("checking");
  const [bookingStatus, setBookingStatus] = useState<string | undefined>();
  const [tierIdx, setTierIdx] = useState(0);
  const isBus = item.routeId !== undefined;
  const [busChoice, setBusChoice] = useState<SeatChoice | null>(initialBusChoice);
  const [seatStepError, setSeatStepError] = useState("");
  const [method, setMethod] = useState<PayMethod>("tnm");
  const [payPhone, setPayPhone] = useState("");
  const [payNote, setPayNote] = useState("");
  const [cardUrl, setCardUrl] = useState("");
  const [hosted, setHosted] = useState(false);

  const tier = item.tiers?.[tierIdx] ?? item.tiers?.[0];
  const unitPrice = isBus ? (busChoice?.departure.price ?? item.fromPrice) : (tier?.price ?? item.fromPrice);
  const qtyEff = isBus ? (busChoice?.seats.length ?? 0) : qty;
  const total = unitPrice * qtyEff;
  const soldOut = item.status === "sold-out";
  const notBuyable = isBus ? !(item.fromPrice > 0) : !item.tiers?.length;
  const pickingSeats = isBus && !busChoice;
  const signedIn = Boolean(user?.email);

  useEffect(() => {
    if (user?.email) {
      setConfirmed({ email: user.email, emailToken: "" });
      setChallenge(null);
      setError("");
    } else {
      setConfirmed(loadConfirmedEmail());
      setEmail((cur) => cur || "");
    }
  }, [user]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    let alive = true;
    void getCheckoutConfig().then((c) => alive && setHosted(c.hosted));
    return () => {
      alive = false;
    };
  }, []);

  async function completeBooking(buyer: ConfirmedEmail) {
    if (isBus ? !busChoice : !tier) {
      throw new ApiError(400, "This listing can't be bought online yet. Please try another one.");
    }
    const viaPage = hosted || method === "card";
    const phoneDigits = payPhone.replace(/[\s-]/g, "");
    if (!viaPage && !/^(?:\+?265|0)?[89]\d{8}$/.test(phoneDigits)) {
      throw new ApiError(400, "Enter a valid TNM or Airtel mobile money number, e.g. 0999 123 456.");
    }

    setPayNote(viaPage ? "Opening PayChangu's secure payment page…" : "Check your phone and approve the payment prompt…");
    const payment = viaPage ? {} : { method, phone: phoneDigits };
    const emailProof = buyer.emailToken ? { emailToken: buyer.emailToken } : {};
    const started = busChoice
      ? await startBusCheckout({ ...emailProof, scheduleId: busChoice.departure.id, seats: busChoice.seats, ...payment })
      : await startTicketCheckout({ ...emailProof, ticketTypeId: tier!.id, quantity: qty, ...payment });

    if (started.checkoutUrl) {
      setCardUrl(started.checkoutUrl);
      window.open(started.checkoutUrl, "_blank", "noopener");
      setPayNote("Complete the payment in the new tab. We'll confirm it here automatically.");
    } else if (viaPage) {
      throw new ApiError(502, "PayChangu did not return a payment page. Please try again.");
    }

    const result = await waitForTicket(started.paymentId, started.accessToken);
    if (result.outcome === "failed") {
      throw new ApiError(402, "The payment was declined or cancelled, so no ticket was issued.");
    }
    if (result.outcome === "sold-out") {
      throw new ApiError(409, `${isBus ? "Your seats were taken" : "The last tickets sold out"} as you paid. Your payment (#${started.paymentId}) has been flagged for a refund.`);
    }
    if (result.outcome === "timeout") {
      throw new ApiError(408, `We haven't received payment confirmation yet. If money left your account, quote payment #${started.paymentId} to support.`);
    }
    if (result.outcome !== "issued") {
      throw new ApiError(500, "Unexpected payment result. Please contact support.");
    }

    const { booking, emailed } = result;
    setPayNote("");
    setReceipt({
      reference: booking.reference,
      emailed,
      email: buyer.email,
      total: formatMoney(total, item.currency),
      unitTotal: formatMoney(unitPrice, item.currency),
      when: formatWhen(busChoice?.departure.departureAt ?? item.startsAt ?? booking.scheduledFor ?? ""),
      quantity: qtyEff,
      seats: busChoice?.seats,
      tickets: result.booking.tickets,
    });
    setVerify("ok");
    setBookingStatus(booking.status);
  }

  function fail(err: unknown) {
    setPayNote("");
    setCardUrl("");
    if (err instanceof ApiError) {
      if (err.code === "email-not-confirmed" && !signedIn) {
        clearConfirmedEmail();
        setConfirmed(null);
        setChallenge(null);
        setCode("");
        setError("Your email confirmation expired. Please confirm your email again.");
        return;
      }
      if (isBus && err.status === 409) {
        setBusChoice(null);
        setSeatStepError(err.message);
        setError("");
        return;
      }
      setError(err.message);
    } else {
      setError("Something went wrong. Check your connection and try again.");
    }
  }

  async function sendCode(addr: string) {
    const c = await sendEmailCode(addr);
    setChallenge(c);
    setCode("");
    setResendIn(30);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (confirmed) {
        await completeBooking(confirmed);
      } else if (challenge) {
        if (!/^\d{6}$/.test(code.trim())) {
          setError("Enter the 6-digit code we emailed you.");
          return;
        }
        const c = await confirmEmailCode(challenge.challengeToken, code.trim());
        saveConfirmedEmail({ email: c.email, emailToken: c.emailToken }, c.expiresIn);
        setConfirmed({ email: c.email, emailToken: c.emailToken });
        setChallenge(null);
        setCode("");
      } else {
        const buyerEmail = email.trim();
        if (!EMAIL_RE.test(buyerEmail)) {
          setError("Enter a valid email address. We send your ticket there.");
          return;
        }
        await sendCode(buyerEmail);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setError("");
    setBusy(true);
    try {
      await sendCode((confirmed?.email || email).trim());
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    clearConfirmedEmail();
    setConfirmed(null);
    setChallenge(null);
    setCode("");
    setError("");
  }

  if (receipt) {
    return (
      <div className="lt-card lt-checkout-done">
        <div className="lt-success-banner">Payment received. Your booking is confirmed and sent by email.</div>
        <PaidTicket
          item={item}
          paid={{
            reference: receipt.reference,
            quantity: receipt.quantity,
            total: receipt.unitTotal,
            when: receipt.when,
            seats: receipt.seats,
          }}
          individualTickets={receipt.tickets}
          email={receipt.email}
          emailed={receipt.emailed}
          verify={verify}
          status={bookingStatus}
        />
        {onDone ? (
          <button type="button" className="lt-btn lt-btn-navy" onClick={onDone}>
            Done
          </button>
        ) : (
          <Link href="/bookings" className="lt-btn lt-btn-navy">
            View my bookings
          </Link>
        )}
      </div>
    );
  }

  if (pickingSeats) {
    return (
      <div className="lt-card">
        <SeatPicker
          routeId={item.routeId!}
          error={seatStepError}
          onConfirm={(choice) => {
            setSeatStepError("");
            setBusChoice(choice);
          }}
        />
      </div>
    );
  }

  const when = busChoice?.departure.departureAt ?? item.startsAt ?? "";

  return (
    <div className="lt-checkout-grid">
      <form className="lt-card lt-checkout-form" onSubmit={handleSubmit}>
        <div className="lt-steps" aria-label="Booking steps">
          {(isBus
            ? ["Fare", "Passenger", "Seat", "Pay"]
            : ["Tickets", "Details", "Review", "Pay"]
          ).map((step, index) => {
            const done = isBus ? index < (confirmed ? (busChoice ? 3 : 2) : 1) : index < (confirmed ? 2 : 0);
            const current = isBus ? index === (confirmed ? (busChoice ? 3 : 2) : 1) : index === (confirmed ? 2 : 0);
            return (
              <span key={step} className={`lt-step${current ? " is-current" : ""}${done ? " is-done" : ""}`}>
                {done ? "✓ " : ""}
                {step}
                {current ? " (now)" : ""}
              </span>
            );
          })}
        </div>

        <h2 className="lt-card-title">Review and pay</h2>

        {soldOut ? (
          <p className="lt-alert">This one is sold out.</p>
        ) : notBuyable ? (
          <p className="lt-alert">Online booking for this listing isn&apos;t available yet.</p>
        ) : (
          <>
            {!isBus && item.tiers && item.tiers.length > 1 && (
              <label className="lt-field">
                <span>Ticket type</span>
                <select value={tierIdx} onChange={(e) => setTierIdx(Number(e.target.value))} disabled={busy}>
                  {item.tiers.map((t, index) => (
                    <option key={t.id} value={index}>
                      {t.name} · {formatMoney(t.price, t.currency)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {isBus && busChoice && (
              <div className="lt-chosen-seat">
                <div>
                  <small>{formatWhen(busChoice.departure.departureAt)}</small>
                  <strong>Seat{busChoice.seats.length > 1 ? "s" : ""} {busChoice.seats.join(", ")}</strong>
                  <small>{formatMoney(unitPrice, item.currency)} per seat</small>
                </div>
                <button type="button" className="lt-link-btn" onClick={() => setBusChoice(null)} disabled={busy}>
                  Change seats
                </button>
              </div>
            )}

            {!isBus && (
              <div className="lt-qty-row">
                <div>
                  <strong>Tickets</strong>
                  <small>{formatMoney(unitPrice, item.currency)} each</small>
                </div>
                <div className="lt-stepper">
                  <button type="button" aria-label="Fewer tickets" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1 || busy}>
                    <Minus size={15} />
                  </button>
                  <span aria-live="polite">{qty}</span>
                  <button type="button" aria-label="More tickets" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} disabled={qty >= MAX_QTY || busy}>
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            )}

            <div className="lt-form-block">
              <h3>Your details</h3>
              {signedIn ? (
                <div className="lt-signed-banner">
                  <span>
                    Signed in as <strong>{user?.email}</strong>
                  </span>
                  <span className="lt-badge is-ok">Email confirmed</span>
                </div>
              ) : confirmed ? (
                <div className="lt-signed-banner">
                  <span>
                    Booking as <strong>{confirmed.email}</strong>
                  </span>
                  <button type="button" className="lt-link-btn" onClick={changeEmail} disabled={busy}>
                    Change email
                  </button>
                </div>
              ) : challenge ? (
                <>
                  <p className="lt-form-hint">
                    We sent a 6-digit code to <strong>{challenge.maskedEmail}</strong>. Enter it below to confirm your email.
                  </p>
                  <label className="lt-field">
                    <span>Confirmation code</span>
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      disabled={busy}
                    />
                  </label>
                  <div className="lt-inline-actions">
                    <button type="button" className="lt-link-btn" onClick={changeEmail} disabled={busy}>
                      Use a different email
                    </button>
                    <button type="button" className="lt-link-btn" onClick={resendCode} disabled={busy || resendIn > 0}>
                      {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <label className="lt-field">
                    <span>Email — we send your confirmation code, ticket and login password here</span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={busy}
                    />
                  </label>
                  <p className="lt-fineprint">
                    No account or password needed to book. We send a confirmation code now and a login password after payment, so you can sign in to view bookings and parcel statuses. You can also{" "}
                    <Link href="/signin" className="lt-inline-link">
                      sign in
                    </Link>{" "}
                    to keep your tickets on every device.
                  </p>
                </>
              )}
            </div>

            {confirmed && (
              <div className="lt-form-block">
                <h3>How would you like to pay?</h3>
                {hosted ? (
                  <p className="lt-form-hint">
                    You&apos;ll continue to PayChangu&apos;s secure page to pay with TNM Mpamba, Airtel Money or a bank card.
                  </p>
                ) : (
                  <>
                    <div className="lt-pay-methods" role="radiogroup" aria-label="Payment method">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={method === "tnm"}
                        className={method === "tnm" || method === "airtel" ? "is-active" : ""}
                        onClick={() => setMethod("tnm")}
                        disabled={busy}
                      >
                        <strong>Mobile money</strong>
                        <span>TNM Mpamba or Airtel Money</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={method === "card"}
                        className={method === "card" ? "is-active" : ""}
                        onClick={() => setMethod("card")}
                        disabled={busy}
                      >
                        <strong>Bank card</strong>
                        <span>Pay on PayChangu&apos;s secure page</span>
                      </button>
                    </div>
                    {method !== "card" && (
                      <>
                        <label className="lt-field">
                          <span>Mobile money network</span>
                          <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} disabled={busy}>
                            <option value="tnm">TNM Mpamba</option>
                            <option value="airtel">Airtel Money</option>
                          </select>
                        </label>
                        <label className="lt-field">
                          <span>Mobile money number — you&apos;ll get a PIN prompt</span>
                          <input
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            required
                            value={payPhone}
                            onChange={(e) => setPayPhone(e.target.value)}
                            placeholder="0999 000 000"
                            disabled={busy}
                          />
                        </label>
                      </>
                    )}
                    <p className="lt-fineprint">
                      Methods shown depend on the provider and country. You may be asked to approve on your phone.
                    </p>
                  </>
                )}
              </div>
            )}

            {error && <p className="lt-alert" role="alert">{error}</p>}
            {payNote && <p className="lt-notice" role="status">{payNote}</p>}
            {cardUrl && busy && (
              <a className="lt-inline-link" href={cardUrl} target="_blank" rel="noopener noreferrer">
                Payment page didn&apos;t open? Click here
              </a>
            )}

            <button type="submit" className="lt-btn lt-btn-gold lt-submit-btn" disabled={busy}>
              {busy ? <Loader2 className="lt-spin" size={17} /> : null}
              <span>
                {busy
                  ? "Processing…"
                  : confirmed
                    ? `Pay ${formatMoney(total, item.currency)}`
                    : challenge
                      ? "Confirm email"
                      : "Send confirmation code"}
              </span>
            </button>
          </>
        )}
      </form>

      <aside className="lt-card lt-checkout-summary">
        <h2>Review booking</h2>
        {item.image && !isBus && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="lt-summary-poster" src={item.image} alt={`${item.title} poster`} />
        )}
        <dl>
          <div><dt>{isBus ? "Route" : "Event"}</dt><dd>{item.title}</dd></div>
          <div><dt>{isBus ? "Operator" : "Organiser"}</dt><dd>{item.operator ?? "Lumticket partner"}</dd></div>
          {when && <div><dt>Departs</dt><dd>{formatWhen(when)}</dd></div>}
          {isBus ? (
            <>
              <div><dt>Passengers</dt><dd>{busChoice ? `${busChoice.seats.length} seat${busChoice.seats.length === 1 ? "" : "s"}` : "Choose seats"}</dd></div>
              {busChoice && <div><dt>Seats</dt><dd>{busChoice.seats.join(", ")}</dd></div>}
            </>
          ) : (
            <div><dt>Tickets</dt><dd>{qty} × {formatMoney(unitPrice, item.currency)}</dd></div>
          )}
          <div className="lt-total-row"><dt>Total</dt><dd>{formatMoney(total, item.currency)}</dd></div>
        </dl>
        <p className="lt-fineprint">
          {signedIn
            ? "Your booking is saved to your customer account and emailed to your address."
            : "No account needed. We confirm your email, send your ticket after payment, and email a login password so you can check bookings and parcel statuses."}
        </p>
      </aside>
    </div>
  );
}
