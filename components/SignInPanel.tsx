"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useCustomerAuth } from "@/components/CustomerAuth";
import {
  ApiError,
  CUSTOMER_GOOGLE_START_URL,
  signInCustomerWithPassword,
  signUpCustomerWithPassword,
} from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function SignInPanel({
  compact = false,
  googleError = "",
  onSuccess,
}: {
  compact?: boolean;
  googleError?: string;
  onSuccess?: () => void;
}) {
  const { setSession } = useCustomerAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(googleError);

  function changeMode(next: "signin" | "signup") {
    setMode(next);
    setError("");
    setPassword("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const addr = email.trim();
    if (!EMAIL_RE.test(addr)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }

    setBusy(true);
    try {
      const session =
        mode === "signup"
          ? await signUpCustomerWithPassword({
              email: addr,
              password,
              ...(name.trim() ? { name: name.trim() } : {}),
            })
          : await signInCustomerWithPassword({ email: addr, password });
      setSession(session);
      setPassword("");
      onSuccess?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={compact ? "lt-auth-panel is-compact" : "lt-card lt-auth-panel"}>
      <div className="lt-auth-head">
        <h2>Sign in or sign up</h2>
        <p>
          {compact
            ? "Optional. Keeps your tickets on every device."
            : mode === "signup"
              ? "Create an account with your email and a password. You can also continue with Google."
              : "Use your email and password. New here? Create an account in a moment."}
        </p>
      </div>

      <div className="lt-auth-tabs" role="tablist" aria-label="Sign in or create account">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={`lt-auth-tab${mode === "signin" ? " is-active" : ""}`}
          onClick={() => changeMode("signin")}
          disabled={busy}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={`lt-auth-tab${mode === "signup" ? " is-active" : ""}`}
          onClick={() => changeMode("signup")}
          disabled={busy}
        >
          Create account
        </button>
      </div>

      <form className="lt-form" onSubmit={submit}>
        {mode === "signup" && (
          <label className="lt-field">
            <span>Full name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              disabled={busy}
              autoComplete="name"
            />
          </label>
        )}
        <label className="lt-field">
          <span>Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={busy}
            required
          />
        </label>
        <label className="lt-field">
          <span>Password{mode === "signup" ? " (at least 8 characters)" : ""}</span>
          <input
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "signup" ? "Create a password" : "Your password"}
            disabled={busy}
            minLength={mode === "signup" ? 8 : undefined}
            required
          />
        </label>
        {error && <p className="lt-alert" role="alert">{error}</p>}
        <button type="submit" className="lt-btn lt-btn-navy lt-submit-btn" disabled={busy}>
          {busy ? <Loader2 className="lt-spin" size={16} /> : null}
          <span>{mode === "signup" ? "Create account" : "Sign in"}</span>
        </button>
      </form>

      <div className="lt-divider"><span>or</span></div>

      <a href={CUSTOMER_GOOGLE_START_URL} className="lt-btn lt-btn-google lt-submit-btn">
        <GoogleMark />
        <span>Continue with Google</span>
      </a>

      {!compact && (
        <p className="lt-fineprint lt-center">
          No account needed to book. We email a login password after checkout. <Link href="/" className="lt-inline-link">Continue to home</Link>
        </p>
      )}
    </div>
  );
}
