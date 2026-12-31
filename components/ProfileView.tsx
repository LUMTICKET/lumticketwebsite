"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import SignInPanel from "@/components/SignInPanel";
import { useCustomerAuth } from "@/components/CustomerAuth";
import { ApiError, updateCustomerMe } from "@/lib/api";

export default function ProfileView() {
  const router = useRouter();
  const { user, loading, refresh, signOut } = useCustomerAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Malawi");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    setName(user?.name ?? "");
    setPhone(user?.phone ?? "");
    setCountry(user?.country ?? "Malawi");
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push("/signin");
      return;
    }
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await updateCustomerMe({ name: name.trim(), phone: phone.trim(), country: country.trim() });
      await refresh();
      setSaved("Your details are saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your details. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppFrame active="profile" mobileTitle="Profile">
      <div className="lt-page-title-row">
        <h1>Profile</h1>
      </div>

      <div className="lt-two-col">
        <div className="lt-stack">
          <form className="lt-card" onSubmit={save}>
            <h2 className="lt-card-title">Personal details</h2>
            <div className="lt-form-grid-2">
              <label className="lt-field">
                <span>Full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" disabled={busy || !user} placeholder="Your name" />
              </label>
              <label className="lt-field">
                <span>Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" disabled={busy || !user} placeholder="0999 000 000" />
              </label>
              <label className="lt-field">
                <span>Email</span>
                <input value={user?.email ?? ""} readOnly placeholder="Sign in to add your email" />
              </label>
              <label className="lt-field">
                <span>Country</span>
                <input value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country-name" disabled={busy || !user} />
              </label>
            </div>
            {!user && !loading && (
              <p className="lt-form-hint">Sign in or create an account to save your details on every device.</p>
            )}
            {error && <p className="lt-alert" role="alert">{error}</p>}
            {saved && <p className="lt-notice" role="status">{saved}</p>}
            <button type="submit" className="lt-btn lt-btn-navy" disabled={busy || loading}>
              {busy ? <Loader2 className="lt-spin" size={16} /> : null}
              <span>{user ? "Save" : "Sign in to save"}</span>
            </button>
          </form>

          <div className="lt-card lt-sell-card">
            <h2 className="lt-card-title">Sell on Lumticket</h2>
            <p className="lt-muted-line">List your buses, tours, events or parcel service.</p>
            <a href="https://business.lumticket.com" className="lt-btn lt-btn-gold" target="_blank" rel="noopener noreferrer">
              For business
            </a>
          </div>
        </div>

        <div className="lt-stack">
          {loading ? (
            <div className="lt-card">
              <p className="lt-muted-line">Loading your account…</p>
            </div>
          ) : user ? (
            <>
              <div className="lt-card lt-account-card">
                <div className="lt-account-head">
                  {user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="lt-account-avatar" src={user.avatar} alt="" />
                  ) : (
                    <span className="lt-account-avatar is-letter">{user.name.slice(0, 1).toUpperCase()}</span>
                  )}
                  <div>
                    <h2 className="lt-card-title">{user.name}</h2>
                    <p className="lt-muted-line">{user.email}</p>
                    <span className="lt-badge is-ok">
                      {user.provider === "google" ? "Signed in with Google" : "Email confirmed"}
                    </span>
                  </div>
                </div>
                <div className="lt-account-actions">
                  <Link href="/bookings" className="lt-btn lt-btn-outline">My bookings</Link>
                  <Link href="/history" className="lt-btn lt-btn-outline">History</Link>
                  <button
                    type="button"
                    className="lt-btn lt-btn-outline"
                    onClick={async () => {
                      await signOut();
                      router.push("/");
                    }}
                  >
                    Sign out
                  </button>
                </div>
              </div>
              <div className="lt-card lt-account-card">
                <h2 className="lt-card-title">Account</h2>
                <p className="lt-muted-line">You can book faster now: your email is already confirmed at checkout.</p>
                <Link href="/settings" className="lt-inline-link">Open settings</Link>
              </div>
            </>
          ) : (
            <SignInPanel compact onSuccess={() => router.refresh()} />
          )}
        </div>
      </div>
    </AppFrame>
  );
}
