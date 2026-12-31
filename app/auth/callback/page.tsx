import type { Metadata } from "next";
import AuthCallbackView from "@/components/AuthCallbackView";

export const metadata: Metadata = { title: "Signing in" };

export default function AuthCallbackPage() {
  return <AuthCallbackView />;
}
