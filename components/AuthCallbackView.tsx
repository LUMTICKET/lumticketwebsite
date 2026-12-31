"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppFrame from "@/components/AppFrame";
import { useCustomerAuth } from "@/components/CustomerAuth";
import { saveCustomerSession } from "@/lib/api";

export default function AuthCallbackView() {
  const router = useRouter();
  const { refresh } = useCustomerAuth();
  const [message, setMessage] = useState("Finishing sign-in…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const token = hash.get("token");
      const refreshToken = hash.get("refreshToken");
      const error = hash.get("error");
      // Clear the tokens from the address bar right away.
      window.history.replaceState(null, "", "/auth/callback");
      if (!alive) return;
      if (error) {
        setFailed(true);
        setMessage(error);
        return;
      }
      if (!token) {
        setFailed(true);
        setMessage("Google did not return a sign-in token. Please try again.");
        return;
      }
      saveCustomerSession({ token, refreshToken: refreshToken ?? "" });
      const me = await refresh();
      if (!alive) return;
      if (me) router.replace("/profile");
      else {
        setFailed(true);
        setMessage("We couldn't finish sign-in. Please try again.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [refresh, router]);

  return (
    <AppFrame mobileTitle="Signing in">
      <div className="lt-auth-page">
        <div className="lt-card lt-center-card">
          <h1>{failed ? "Sign-in failed" : "Signing you in"}</h1>
          <p className="lt-muted-line" role="status">{message}</p>
          {failed && (
            <Link href="/signin" className="lt-btn lt-btn-navy">
              Back to sign in
            </Link>
          )}
        </div>
      </div>
    </AppFrame>
  );
}
