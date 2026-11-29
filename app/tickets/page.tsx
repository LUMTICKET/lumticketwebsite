import Marketplace from "@/components/Marketplace";
import SiteNav from "@/components/SiteNav";
import Footer from "@/components/Footer";
import TicketBackdrop from "@/components/TicketBackdrop";

export default function TicketsPage() {
  return (
    <main className="lum-page">
      <SiteNav />

      <div className="lum-ticket-stage">
      <TicketBackdrop />
      <section className="lum-experiences" id="tickets">
        <div className="lum-section-heading">
          <div>
            <div className="lum-eyebrow">
              <span className="lum-eyebrow-dot" />
              GET YOURS TODAY
            </div>
            <h1>
              Latest <span>tickets</span>
            </h1>
            <p>Browse events in Malawi and bus routes. For buses, you pick your own seat before you pay.</p>
          </div>
        </div>

        <Marketplace />
      </section>
      </div>
      <Footer />
    </main>
  );
}