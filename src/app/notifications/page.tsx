
import Link from "next/link";

export default function Notifications() {
  return (
    <div className="page-wrap">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR ACTIVITY</p>
          <h1 className="page-title">Notifications</h1>
          <p className="muted">
            Keep up with connection requests and activity on Backrise.
          </p>
        </div>
      </div>

      <div className="empty-state" style={{ marginTop: 24 }}>
        <h2>You&apos;re all caught up.</h2>
        <p className="muted">
          When something needs your attention, you&apos;ll see it here.
        </p>
        <Link href="/discover">Explore opportunities</Link>
      </div>
    </div>
  );
}
