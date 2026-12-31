"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AppFrame from "@/components/AppFrame";
import SignInPanel from "@/components/SignInPanel";
import { useCustomerAuth } from "@/components/CustomerAuth";

const GOOGLE_ERRORS: Record<string, string> = {
  "google-not-configured":
    "Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the API, then try again.",
};

export default function SignInView() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading } = useCustomerAuth();
  const [message, setMessage] = useState("");

  const errorCode = params.get("error") ?? "";
  const googleError = GOOGLE_ERRORS[errorCode] ?? (errorCode ? "Google sign-in could not be completed. Please try again." : "");

  useEffect(() => {
    if (!loading && user) router.replace("/profile");
  }, [loading, user, router]);

  return (
    <AppFrame backHref="/profile" mobileTitle="Sign in">
      <div className="lt-auth-page">
        <Link href="/profile" className="lt-back-link lt-auth-back" aria-label="Back">
          ‹
        </Link>
        <h1>Sign in</h1>
        {message && <p className="lt-alert" role="alert">{message}</p>}
        {user ? (
          <div className="lt-card">
            <h2 className="lt-card-title">You are signed in</h2>
            <p className="lt-muted-line">Signed in as {user.email}.</p>
            <Link href="/profile" className="lt-btn lt-btn-navy">Go to profile</Link>
          </div>
        ) : (
          <SignInPanel
            googleError={googleError}
            onSuccess={() => {
              setMessage("");
              router.push("/profile");
            }}
          />
        )}
      </div>
    </AppFrame>
  );
}
