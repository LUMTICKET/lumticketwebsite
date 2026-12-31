"use client";

import { useState } from "react";
import Link from "next/link";
import AppFrame from "@/components/AppFrame";

const TOPICS = [
  { title: "Find my ticket", text: "Use your reference and the email or phone you booked with.", href: "/bookings" },
  { title: "Changes and refunds", text: "Rules are set by each operator. Contact support with your reference.", href: "/bookings" },
  { title: "Payment problem", text: "Charged but no ticket? Keep your payment reference ready.", href: "/bookings" },
  { title: "Sign in and account", text: "Use your email and password or continue with Google. No account is needed to book.", href: "/signin" },
  { title: "Parcel tracking", text: "Check where your parcel is with the courier reference.", href: "/help" },
  { title: "Sell on Lumticket", text: "Help for businesses listing buses, tours, events or parcels.", href: "https://business.lumticket.com" },
];

export default function HelpView() {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const topics = term
    ? TOPICS.filter((topic) => `${topic.title} ${topic.text}`.toLowerCase().includes(term))
    : TOPICS;

  return (
    <AppFrame active="help" mobileTitle="Help and support">
      <div className="lt-page-title-row">
        <h1>How can we help?</h1>
      </div>

      <label className="lt-field lt-help-search">
        <span>Search help topics</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ticket, refund, payment, account…"
        />
      </label>

      {topics.length === 0 ? (
        <div className="lt-empty">
          <p>No help topics match “{search}”.</p>
          <button type="button" className="lt-btn lt-btn-navy" onClick={() => setSearch("")}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="lt-card-grid lt-help-grid">
          {topics.map((topic) =>
            topic.href.startsWith("http") ? (
              <a key={topic.title} href={topic.href} target="_blank" rel="noopener noreferrer" className="lt-card lt-help-card">
                <strong>{topic.title}</strong>
                <span>{topic.text}</span>
                <em>Open ›</em>
              </a>
            ) : (
              <Link key={topic.title} href={topic.href} className="lt-card lt-help-card">
                <strong>{topic.title}</strong>
                <span>{topic.text}</span>
                <em>Open ›</em>
              </Link>
            ),
          )}
        </div>
      )}

      <div className="lt-card lt-contact-card">
        <div>
          <h2 className="lt-card-title">Contact support</h2>
          <p className="lt-muted-line">Call, chat or email. Have your booking reference ready.</p>
        </div>
        <div className="lt-account-actions">
          <a href="mailto:support@lumticket.com" className="lt-btn lt-btn-navy">Email support</a>
          <Link href="/bookings" className="lt-btn lt-btn-outline">Find my booking</Link>
        </div>
      </div>
    </AppFrame>
  );
}
