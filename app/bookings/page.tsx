import type { Metadata } from "next";
import BookingsView from "@/components/BookingsView";

export const metadata: Metadata = { title: "My bookings" };

export default function BookingsPage() {
  return <BookingsView />;
}
