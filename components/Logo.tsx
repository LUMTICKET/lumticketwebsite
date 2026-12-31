import Link from "next/link";

/** The Lumticket wordmark: navy "Lum" + gold "ticket", as in the platform design. */
export default function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`lt-logo${light ? " is-light" : ""}`} aria-label="Lumticket home">
      Lum<span>ticket</span>
    </Link>
  );
}
