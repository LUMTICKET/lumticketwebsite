"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import AppFrame from "@/components/AppFrame";
import { useCustomerAuth } from "@/components/CustomerAuth";
import { ApiError, changeCustomerPassword, deleteCustomerAccount, updateCustomerMe, type CustomerPreferences } from "@/lib/api";

const DEFAULTS: Required<CustomerPreferences> = {
  currency: "MWK",
  language: "English",
  smsUpdates: true,
  emailUpdates: true,
  departureReminders: true,
};

export default function SettingsView() {
  const { user, loading, refresh, signOut } = useCustomerAuth();
  const [prefs, setPrefs] = useState<Required<CustomerPreferences>>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const p = user?.preferences ?? {};
    setPrefs({
      currency: p.currency ?? DEFAULTS.currency,
      language: p.language ?? DEFAULTS.language,
      smsUpdates: p.smsUpdates ?? DEFAULTS.smsUpdates,
      emailUpdates: p.emailUpdates ?? DEFAULTS.emailUpdates,
      departureReminders: p.departureReminders ?? DEFAULTS.departureReminders,
    });
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await updateCustomerMe({ preferences: prefs });
      await refresh();
      setSaved("Your preferences are saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your settings. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount() {
    setBusy(true);
    setError("");
    try {
      await deleteCustomerAccount();
      await signOut();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete your account. Try again.");
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <AppFrame active="settings" mobileTitle="Settings">
      <div className="lt-page-title-row">
        <h1>Settings</h1>
      </div>

      {loading ? (
        <div className="lt-card lt-muted-line"><Loader2 className="lt-spin" size={17} /> Loading settings…</div>
      ) : !user ? (
        <div className="lt-card lt-inline-prompt">
          <div>
            <strong>Sign in to save your preferences.</strong>
            <span>Country, currency, language and message reminders are stored on your customer account.</span>
          </div>
          <Link href="/signin" className="lt-btn lt-btn-navy">Sign in or sign up</Link>
        </div>
      ) : (
        <div className="lt-two-col">
          <form className="lt-card" onSubmit={save}>
            <h2 className="lt-card-title">Preferences</h2>
            <div className="lt-form-grid-2">
              <label className="lt-field">
                <span>Country</span>
                <input value={user.country ?? "Malawi"} readOnly />
              </label>
              <label className="lt-field">
                <span>Currency</span>
                <select value={prefs.currency} onChange={(e) => setPrefs((p) => ({ ...p, currency: e.target.value }))} disabled={busy}>
                  <option value="MWK">MWK — Malawian kwacha</option>
                  <option value="USD">USD — US dollar</option>
                  <option value="ZAR">ZAR — South African rand</option>
                </select>
              </label>
              <label className="lt-field">
                <span>Language</span>
                <select value={prefs.language} onChange={(e) => setPrefs((p) => ({ ...p, language: e.target.value }))} disabled={busy}>
                  <option value="English">English</option>
                  <option value="Chichewa">Chichewa</option>
                </select>
              </label>
            </div>

            <div className="lt-toggle-list">
              {(
                [
                  ["smsUpdates", "SMS updates", "Booking confirmations and changes by SMS"],
                  ["emailUpdates", "Email updates", "Tickets, receipts and booking updates by email"],
                  ["departureReminders", "Departure reminders", "A reminder before your trip departs"],
                ] as [keyof CustomerPreferences, string, string][]
              ).map(([key, label, hint]) => (
                <label key={key} className="lt-toggle">
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    disabled={busy}
                  />
                </label>
              ))}
            </div>

            {error && <p className="lt-alert" role="alert">{error}</p>}
            {saved && <p className="lt-notice" role="status">{saved}</p>}
            <button type="submit" className="lt-btn lt-btn-navy" disabled={busy}>
              {busy ? <Loader2 className="lt-spin" size={16} /> : null}
              <span>Save</span>
            </button>
          </form>

          <div className="lt-stack">
          <PasswordCard />
          <div className="lt-card lt-account-card">
            <h2 className="lt-card-title">Privacy and account</h2>
            <p className="lt-muted-line">Signed in as {user.email}.</p>
            <div className="lt-account-actions">
              <Link href="/help" className="lt-btn lt-btn-outline">Privacy and help</Link>
              <button
                type="button"
                className="lt-btn lt-btn-outline"
                onClick={async () => {
                  await signOut();
                }}
                disabled={busy}
              >
                Sign out
              </button>
              {!confirmDelete ? (
                <button type="button" className="lt-link-btn lt-danger-link" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  Delete account
                </button>
              ) : (
                <div className="lt-confirm-box">
                  <p>This closes your account and clears your sign-in details. Your past booking records stay with the operator.</p>
                  <div className="lt-inline-actions">
                    <button type="button" className="lt-btn lt-btn-danger" onClick={removeAccount} disabled={busy}>
                      Yes, delete
                    </button>
                    <button type="button" className="lt-btn lt-btn-outline" onClick={() => setConfirmDelete(false)} disabled={busy}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      )}
    </AppFrame>
  );
}

function PasswordCard() {
  const { user, refresh } = useCustomerAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  if (!user) return null;
  const needsCurrent = !user.mustChangePassword;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved("");
    if (newPassword.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The two new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await changeCustomerPassword({
        newPassword,
        ...(needsCurrent && currentPassword ? { currentPassword } : {}),
      });
      await refresh();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaved("Your password was changed.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change your password. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="lt-card lt-account-card" onSubmit={submit}>
      <h2 className="lt-card-title">Password</h2>
      <p className="lt-muted-line">
        {user.mustChangePassword
          ? "You are using a temporary password from your email. Set your own password here."
          : "Change the password you use to sign in with email."}
      </p>
      <div className="lt-form">
        {needsCurrent && (
          <label className="lt-field">
            <span>Current password (if you have one)</span>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              disabled={busy}
            />
          </label>
        )}
        <label className="lt-field">
          <span>New password (at least 8 characters)</span>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            disabled={busy}
            minLength={8}
            required
          />
        </label>
        <label className="lt-field">
          <span>Confirm new password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type the new password again"
            disabled={busy}
            minLength={8}
            required
          />
        </label>
      </div>
      {error && <p className="lt-alert" role="alert">{error}</p>}
      {saved && <p className="lt-notice" role="status">{saved}</p>}
      <div className="lt-account-actions">
        <button type="submit" className="lt-btn lt-btn-navy" disabled={busy}>
          {busy ? <Loader2 className="lt-spin" size={16} /> : null}
          <span>Change password</span>
        </button>
      </div>
    </form>
  );
}
