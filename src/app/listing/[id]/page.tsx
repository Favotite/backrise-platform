
import Link from "next/link";
import { notFound } from "next/navigation";
import { sampleListings } from "@/lib/data";

export function generateStaticParams() {
  return sampleListings.map((listing) => ({
    id: listing.id,
  }));
}

export default async function Listing({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const item = sampleListings.find((listing) => listing.id === id);

  if (!item) {
    notFound();
  }

  return (
    <div className="page-wrap">
      <div className="detail-layout">
        <section>
          <div
            className="listing-visual"
            style={{ height: 190, borderRadius: 10 }}
          />

          <div style={{ marginTop: 18 }}>
            <span className="tag">{item.category}</span>
            <span className="tag">{item.stage}</span>
            <span className="tag">{item.location}</span>

            <h1 className="page-title" style={{ marginTop: 12 }}>
              {item.title}
            </h1>

            <b>
              {item.owner} ·{" "}
              <span className="verified">
                {item.verified ? "✓ Verified" : "Not verified"}
              </span>
            </b>
          </div>

          <article className="panel" style={{ marginTop: 20 }}>
            <h3>The idea</h3>
            <p>{item.summary}</p>

            <h4>What I need</h4>

            {item.needs.map((need) => (
              <span className="tag" key={need}>
                {need}
              </span>
            ))}

            <h4>Preferred arrangement</h4>
            <p className="muted">
              Open to discussing a mutually agreed partnership. Specific
              business details are shared only through approved access.
            </p>
          </article>

          <article className="panel">
            <h3>Protected details · Level 2</h3>

            <p className="muted">
              Business model, early numbers and technical plan. Access is
              available to verified members after the owner approves.
            </p>

            <Link className="button button-outline" href="/login">
              Request access
            </Link>
          </article>
        </section>

        <aside>
          <article className="panel">
            <h3>Request a connection</h3>

            <p className="muted">
              Introduce yourself in a few lines. The listing owner decides
              whether to accept.
            </p>

            <textarea
              className="field"
              rows={5}
              placeholder="Tell them why you'd like to connect…"
            />

            <Link
              href="/login"
              className="button button-teal"
              style={{ width: "100%", marginTop: 12 }}
            >
              Sign in to send request
            </Link>

            <small className="muted">
              Sending a request does not unlock protected information.
            </small>
          </article>

          <div className="notice">
            <b>Stay safe.</b> A verified badge confirms identity only. It
            does not guarantee honesty, financial capacity or investment
            returns. Do your own due diligence.
          </div>
        </aside>
      </div>
    </div>
  );
}
