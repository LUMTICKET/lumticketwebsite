import { Suspense } from "react";
import type { Metadata } from "next";
import SignInView from "@/components/SignInView";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="lt-page-loading">Loading sign in…</div>}>
      <SignInView />
    </Suspense>
  );
}
