import "@/styles/layouts/public-shell.css";
import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="ct-public-footer">
      <div className="ct-public-footer__inner">
        <div className="ct-public-footer__top">
          <div>
            <Link href="/" className="ct-brand ct-brand--inverse">
              <span className="ct-brand__mark ct-brand__mark--sm" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></svg></span>
              CivicTrack
            </Link>
            <p className="ct-public-footer__tagline">
              Community issue reporting and transparent local governance tracking across Kerala.
            </p>
          </div>

          <div className="ct-public-footer__links">
            <Link href="/#about">About</Link>
            <Link href="/#how-it-works">How It Works</Link>
            <Link href="/auth/login">Sign In</Link>
            <Link href="/auth/register">Create Account</Link>
          </div>
        </div>

        <div className="ct-public-footer__bottom">
          © 2026 CivicTrack · Kerala Community Issue Reporting & Tracking Platform.
        </div>
      </div>
    </footer>
  );
}
