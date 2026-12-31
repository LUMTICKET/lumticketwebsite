import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import "./glass.css";
import "./lumticket.css";
import { CustomerAuthProvider } from "@/components/CustomerAuth";

export const metadata: Metadata = {
  title: {
    default: "Lumticket — Book bus trips, events & parcels in Malawi",
    template: "%s · Lumticket",
  },
  description:
    "Search bus routes, tours and events, pick your seat, and confirm your ticket in a few taps. Book with your email or sign in with Google.",
};

export const viewport: Viewport = {
  themeColor: "#002868",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className={`${GeistSans.variable} min-h-screen antialiased`}>
        <CustomerAuthProvider>
          <main id="main">{children}</main>
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
