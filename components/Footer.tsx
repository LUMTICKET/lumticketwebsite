import Logo from "@/components/Logo";

const BIZ = "https://business.lumticket.com";

const countries = [
  { code: "MW", flag: "🇲🇼", live: true },
  { code: "ZM", flag: "🇿🇲", live: true },
  { code: "ZW", flag: "🇿🇼", live: true },
  { code: "MZ", flag: "🇲🇿", live: false },
  { code: "TZ", flag: "🇹🇿", live: false },
  { code: "ZA", flag: "🇿🇦", live: false },
  { code: "BW", flag: "🇧🇼", live: false },
  { code: "NA", flag: "🇳🇦", live: false },
];

const columns = [
  {
    title: "Travel & tickets",
    links: [
      { href: "/tickets", label: "Buses & events" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/tickets", label: "Buy tickets" },
    ],
  },
  {
    title: "Partner with us",
    links: [
      { href: `${BIZ}/business/bus-operators`, label: "Bus operators" },
      { href: `${BIZ}/business/couriers`, label: "Courier operators" },
      { href: `${BIZ}/business/organizers`, label: "Event organizers" },
      { href: `${BIZ}/business/agents`, label: "Retail & POS agents" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: `${BIZ}/help`, label: "Help centre" },
      { href: `${BIZ}/help/refunds`, label: "Refunds & cancellations" },
      { href: `${BIZ}/help/safety`, label: "Trust & safety" },
      { href: `${BIZ}/contact`, label: "Contact us" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: `${BIZ}/about`, label: "About Lumina Holdings" },
      { href: `${BIZ}/legal/terms`, label: "Terms of service" },
      { href: `${BIZ}/legal/privacy`, label: "Privacy policy" },
      { href: `${BIZ}/legal/kyc`, label: "Verification & KYC policy" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="lum-fx">
      <div className="lum-fx-inner">
        <div className="lum-fx-grid">
          <div>
            <Logo light />
            <p className="lum-fx-blurb">
              One platform for bus travel, parcels, and event tickets across the SADC region.
            </p>
            <div className="lum-fx-credit">
              <span>A company of</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/lumina-wordmark-light.png" alt="Lumina Holdings" width={112} height={26} />
            </div>
            <div className="lum-fx-countries">
              {countries.map((c) => (
                <span key={c.code} title={c.live ? "Live now" : "Coming soon"}>
                  <span aria-hidden>{c.flag}</span> {c.code}
                  {!c.live && <em> ·soon</em>}
                </span>
              ))}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3>{col.title}</h3>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="lum-fx-bottom">
          <p>© {new Date().getFullYear()} Lumina Holdings Ltd. All rights reserved.</p>
          <div>
            <span>Secured payments · Licensed payment gateway partners</span>
            <span>WCAG 2.1 AA</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
