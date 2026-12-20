/** The mark from the supplied Lumticket SVG, cropped to the symbol. */
export function LogoMark({ size = 34 }: { size?: number; light?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/lumticket-mark.svg"
      alt=""
      aria-hidden="true"
      className="lum-logo-mark"
      style={{ height: size, width: "auto" }}
    />
  );
}

/** Full supplied Lumticket logo (mark + wordmark). */
export default function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <a href={href} className="lum-logo" aria-label="Lumticket home" data-light={light || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/lumticket-logo.svg" alt="Lumticket" className="lum-logo-img" />
    </a>
  );
}
