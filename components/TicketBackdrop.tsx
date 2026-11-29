const tickets = [
  {
    tone: "rose",
    code: "LLW → BLZ",
    kind: "Bus",
    title: "BLANTYRE",
    sub: "Lilongwe to Blantyre · pick your seat",
  },
  {
    tone: "gold",
    code: "MALAWI",
    kind: "Events",
    title: "LIVE EVENTS",
    sub: "Concerts, festivals & shows in Malawi",
  },
  {
    tone: "holo",
    code: "BLZ → MZU",
    kind: "Bus",
    title: "MZUZU",
    sub: "Blantyre to Mzuzu · daily departures",
  },
];

/** Decorative foil boarding passes, named Lumticket, used as the page background. */
export default function TicketBackdrop() {
  return (
    <div className="lum-bp-backdrop" aria-hidden>
      <div className="lum-bp-stack">
        {tickets.map((t) => (
          <div key={t.title} className={`lum-bp is-${t.tone}`}>
            <div className="lum-bp-stub">
              <span className="lum-bp-small">LUMTICKET</span>
              <span className="lum-bp-small">{t.kind}</span>
              <strong>{t.code}</strong>
              <span className="lum-bp-barcode" />
            </div>
            <div className="lum-bp-main">
              <span className="lum-bp-label">LUMTICKET</span>
              <span className="lum-bp-tag">Pack your bags — you&apos;re going places</span>
              <strong className="lum-bp-title">{t.title}</strong>
              <span className="lum-bp-sub">{t.sub}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
