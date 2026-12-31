import type { Metadata } from "next";
import HelpView from "@/components/HelpView";

export const metadata: Metadata = { title: "Help and support" };

export default function HelpPage() {
  return <HelpView />;
}
