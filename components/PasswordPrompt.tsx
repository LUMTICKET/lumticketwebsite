"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { useCustomerAuth } from "@/components/CustomerAuth";
import { ApiError, changeCustomerPassword } from "@/lib/api";

const skipKey = (customerId: number) => `lumticket-skip-password-${customerId}`;

/**
 * Shown after a customer signs in with the temporary password we emailed after booking.
 * They can set a new password now or skip and keep the temporary one.
 */
export default function PasswordPrompt() {
  const { user, refresh } = useCustomerAuth();
  const [skipped, setSkipped] = useState(false);
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setNextPassword("");
    setConfirmPassword("");
    setError("");
    if (!user) {
      setSkipped(false);
      return;
    }
    try {
      setSkipped(window.sessionStorage.getItem(skipKey(user.id)) === "1");
    } catch {
      setSkipped(false);
    }
  }, [user?.id, user?.mustChangePassword]);

  if (!user || !user.mustChangePassword || skipped) return null;

  function skip() {
    if (!user) return;
    try {
      window.sessionStorage.setItem(skipKey(user.id), "1");
    } catch {
      /* storage unavailable */
    }
    setSkipped(true);
  }

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (nextPassword.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (nextPassword !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await changeCustomerPassword({ newPassword: nextPassword });
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't change your password. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lt-pw-overlay" role="dialog" aria-modal="true" aria-labelledby="lt-pw-title">
      <div className="lt-pw-card">
        <div className="lt-pw-head">
          <span className="lt-pw-icon" aria-hidden="true">
            <KeyRound size={22} />
          </span>
          <div>
            <h2 id="lt-pw-title">Change your temporary password</h2>
            <p>You signed in with the password we emailed after your booking. Create your own password now, or skip and keep the temporary one.</p>
          </div>
        </div>

        <form className="lt-form" onSubmit={change}>
          <label className="lt-field">
            <span>New password (at least 8 characters)</span>
            <input
              type="password"
              autoComplete="new-password"
              value={nextPassword}
              onChange={(e) => setNextPassword(e.target.value)}
              placeholder="Create a new password"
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
          {error && <p className="lt-alert" role="alert">{error}</p>}
          <div className="lt-pw-actions">
            <button type="submit" className="lt-btn lt-btn-navy" disabled={busy}>
              {busy ? <Loader2 className="lt-spin" size={16} /> : null}
              <span>Change password</span>
            </button>
            <button type="button" className="lt-btn lt-btn-outline" onClick={skip} disabled={busy}>
              Skip for now
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
