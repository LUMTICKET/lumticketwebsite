"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  Clock,
  HelpCircle,
  Home,
  Search,
  Settings,
  Ticket,
  User,
} from "lucide-react";
import Logo from "@/components/Logo";
import { useCustomerAuth } from "@/components/CustomerAuth";
import PasswordPrompt from "@/components/PasswordPrompt";

type Section = "home" | "bookings" | "history" | "profile" | "settings" | "help" | "none";

const SIDEBAR: { section: Section; href: string; label: string; Icon: typeof Home }[] = [
  { section: "home", href: "/", label: "Home", Icon: Home },
  { section: "bookings", href: "/bookings", label: "My bookings", Icon: Ticket },
  { section: "help", href: "/help", label: "Help and support", Icon: HelpCircle },
  { section: "history", href: "/history", label: "History", Icon: Clock },
  { section: "profile", href: "/profile", label: "Profile", Icon: User },
  { section: "settings", href: "/settings", label: "Settings", Icon: Settings },
];

const MOBILE_NAV: { section: Section; href: string; label: string; Icon: typeof Home }[] = [
  { section: "home", href: "/", label: "Home", Icon: Home },
  { section: "bookings", href: "/bookings", label: "Bookings", Icon: Ticket },
  { section: "history", href: "/history", label: "History", Icon: Clock },
  { section: "profile", href: "/profile", label: "Profile", Icon: User },
];

export default function AppFrame({
  active,
  children,
  mobileTitle,
  backHref,
  hideMobileNav = false,
}: {
  active?: Section;
  children: React.ReactNode;
  mobileTitle?: string;
  backHref?: string;
  hideMobileNav?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useCustomerAuth();
  const current: Section =
    active ?? (pathname === "/" ? "home" : pathname.startsWith("/bookings") ? "bookings" : pathname.startsWith("/history") ? "history" : pathname.startsWith("/profile") ? "profile" : pathname.startsWith("/settings") ? "settings" : pathname.startsWith("/help") ? "help" : "none");

  return (
    <div className="lt-app">
      <header className="lt-topbar">
        <Logo />
        <div className="lt-top-actions">
          <a
            href="https://business.lumticket.com"
            className="lt-pill lt-pill-gold"
            target="_blank"
            rel="noopener noreferrer"
          >
            For business
          </a>
          <button type="button" className="lt-pill lt-pill-outline" aria-label="Country and currency">
            Malawi · MWK
          </button>
          <Link href="/tickets" className="lt-round-btn" aria-label="Search">
            <Search size={20} />
          </Link>
          <Link href="/bookings" className="lt-round-btn" aria-label="Notifications">
            <Bell size={20} />
          </Link>
        </div>
      </header>

      <header className={`lt-mobile-header${backHref ? " is-back" : ""}`}>
        <div className="lt-mobile-header-row">
          {backHref ? (
            <>
              <Link href={backHref} className="lt-mobile-back" aria-label="Go back">
                ‹
              </Link>
              <span className="lt-mobile-title">{mobileTitle ?? "Lumticket"}</span>
            </>
          ) : (
            <>
              <Logo />
              <div className="lt-mobile-header-actions">
                <Link href="/tickets" className="lt-mobile-round" aria-label="Search">
                  <Search size={20} />
                </Link>
                <Link href="/bookings" className="lt-mobile-round" aria-label="Notifications">
                  <Bell size={20} />
                </Link>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="lt-body">
        <nav className="lt-sidebar" aria-label="Main navigation">
          <div className="lt-sidebar-group">
            {SIDEBAR.slice(0, 3).map(({ section, href, label }) => (
              <Link key={section} href={href} className={`lt-side-link${current === section ? " is-active" : ""}`}>
                {label}
              </Link>
            ))}
          </div>
          <div className="lt-sidebar-group lt-sidebar-lower">
            {SIDEBAR.slice(3).map(({ section, href, label }) => (
              <Link key={section} href={href} className={`lt-side-link${current === section ? " is-active" : ""}`}>
                {label}
              </Link>
            ))}
            {user ? (
              <Link href="/profile" className="lt-side-user">
                <span className="lt-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <span>{user.name}</span>
              </Link>
            ) : (
              <Link href="/signin" className="lt-side-signin">
                Sign in (optional)
              </Link>
            )}
          </div>
        </nav>

        <main className="lt-main">{children}</main>
      </div>

      {!hideMobileNav && (
        <nav className="lt-mobile-nav" aria-label="Mobile navigation">
          {MOBILE_NAV.map(({ section, href, label, Icon }) => (
            <Link key={section} href={href} className={`lt-mobile-nav-link${current === section ? " is-active" : ""}`}>
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}
      <PasswordPrompt />
    </div>
  );
}

export function BusinessLink() {
  return (
    <a href="https://business.lumticket.com" target="_blank" rel="noopener noreferrer" className="lt-btn lt-btn-gold">
      For business <ArrowUpRight size={15} />
    </a>
  );
}
