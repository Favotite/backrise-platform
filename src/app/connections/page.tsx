
import Link from "next/link";

export default function Connections() {
  return (
    <div className="page-wrap">
      <h1 className="page-title">Connections</h1>

      <p className="muted">
        Manage introductions and requests you&apos;ve sent or received.
      </p>

      <div className="empty-state" style={{ marginTop: 24 }}>
        No connection requests to show yet.{" "}
        <Link href="/discover">Explore opportunities</Link>.
      </div>
    </div>
  );
}
