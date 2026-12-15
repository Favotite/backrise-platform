
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page-wrap">
      <div className="form-card" style={{ textAlign: "center" }}>
        <p className="muted">404 — PAGE NOT FOUND</p>

        <h1 className="page-title">We couldn&apos;t find that page.</h1>

        <p className="muted">
          The page may have moved, or the link may be incorrect.
        </p>

        <Link href="/" className="button button-dark">
          Back to homepage
        </Link>
      </div>
    </main>
  );
}
