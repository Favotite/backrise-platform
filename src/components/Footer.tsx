
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="footer">
      <div>
        <Link className="brand brand-light" href="/">
          <span className="brand-mark">
            <i />
            <i />
          </span>
          Backrise
        </Link>

        <p>
          A discovery and connection platform. Not an investment
          adviser, broker or fund manager. Backrise does not hold
          investment money or guarantee returns or funding.
        </p>

        <p>
          Need assistance? Email our support team at{" "}
          <a href="mailto:backrise24@gmail.com">
            backrise24@gmail.com
          </a>
        </p>
      </div>

      <div className="footer-links">
        <Link href="/discover">Discover</Link>
        <Link href="/verification">Verification</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <a href="mailto:backrise24@gmail.com">Contact Support</a>
      </div>

      <small>
        &copy; {new Date().getFullYear()} Backrise. All rights reserved.
      </small>
    </footer>
  );
}
