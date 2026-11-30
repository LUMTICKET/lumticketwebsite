"use client";

import { Building2, Ticket } from "lucide-react";
import Logo from "@/components/Logo";

export default function SiteNav() {
  return (
    <header className="lum-nav-shell">
      <nav className="lum-nav">
        <Logo />

        <div className="lum-nav-actions">
          <a href="/tickets" className="lum-button-primary-sm">
            <Ticket size={16} />
            <span>Buy Tickets</span>
          </a>
          <a href="https://business.lumticket.com" className="lum-button-outline-sm">
            <Building2 size={16} />
            <span>Start a Business</span>
          </a>
        </div>
      </nav>
    </header>
  );
}
