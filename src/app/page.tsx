
import Link from "next/link";
import { sampleListings } from "@/lib/data";

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div>
          <span className="eyebrow">BUILT FOR GLOBAL CONNECTIONS</span>

          <h1>
            Ideas meet capital.
            <br />
            <span>Ambition meets opportunity.</span>
          </h1>

          <p>
            Publish your idea, or offer your money, skills and experience.
            Connect with founders, investors and collaborators across
            borders. Request a connection and talk privately.
          </p>

          <div className="hero-actions">
            <Link className="button button-gold" href="/post">
              I have an idea
            </Link>

            <Link
              className="button button-outline"
              href="/post?type=offer"
            >
              I&apos;m looking to invest
            </Link>
          </div>

          <div className="hero-points">
            <span>✓ Identity-checked members</span>
            <span>✓ Protected business details</span>
            <span>✓ No pooled money</span>
          </div>
        </div>

        <div className="hero-art">
          <article className="sample-card one">
            <div className="sample-art" />
            <strong>Farm-to-restaurant marketplace</strong>
            <small>
              Connects local farmers directly with restaurants.
            </small>

            <p>
              <span className="tag">Idea stage</span>
              <span className="tag">Agriculture</span>
            </p>

            <small>AO &nbsp; Amaka O. · Verified</small>
          </article>

          <article className="sample-card two">
            <div className="sample-art chart">
              <i />
              <i />
              <i />
            </div>

            <strong>Investing in early-stage technology</strong>

            <small>₦500,000 – ₦5,000,000 across Nigeria.</small>

            <p>
              <span className="tag">Investor</span>
            </p>

            <small>TA &nbsp; Tunde A. · Verified</small>
          </article>
        </div>
      </section>

      {/* Entry points */}
      <section className="section">
        <div className="entry-grid">
          <article className="entry-card">
            <h3>I Have an Idea</h3>

            <p>
              Share the public story, keep the full plan protected, and say
              what you need: funding, a co-founder, developers, marketers or
              mentors.
            </p>

            <Link className="button button-gold" href="/post">
              Post an idea
            </Link>
          </article>

          <article className="entry-card teal">
            <h3>I&apos;m Looking to Invest / Support</h3>

            <p>
              Say what you are looking for: industries, stages, investment
              ranges, and how you can contribute money, skills, equipment or
              mentorship.
            </p>

            <Link
              className="button button-outline"
              href="/post?type=offer"
            >
              Post what I offer
            </Link>
          </article>
        </div>
      </section>

      {/* How it works */}
      <section className="section" style={{ background: "#f6f8fa" }}>
        <div className="section-heading">
          <div>
            <h2>How Backrise works</h2>
            <p>A straightforward way to meet the right people, wherever they are.</p>
          </div>
        </div>

        <div className="steps">
          {[
            [
              "Create your profile",
              "Choose one or more roles and tell people what you do.",
            ],
            [
              "Publish a listing",
              "Share the public story. Keep sensitive details protected.",
            ],
            [
              "Request a connection",
              "Send a short introduction. The owner accepts or declines.",
            ],
            [
              "Talk privately",
              "Discuss plans, decks and terms in one-to-one messages.",
            ],
          ].map((step, index) => (
            <article className="step" key={step[0]}>
              <span className="step-num">{index + 1}</span>
              <h3>{step[0]}</h3>
              <p>{step[1]}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Fresh opportunities */}
      <section className="section">
        <div className="section-heading">
          <div>
            <h2>Fresh opportunities</h2>
            <p>Ideas and offers looking for the right connection.</p>
          </div>

          <Link className="button button-outline" href="/discover">
            Browse all
          </Link>
        </div>

        <div className="listing-grid">
          {sampleListings.slice(0, 3).map((item, index) => (
            <article className="listing-card" key={item.id}>
              <div
                className={`listing-visual ${
                  index === 1 ? "violet" : index === 2 ? "yellow" : ""
                }`}
              />

              <div className="listing-content">
                {item.promoted && (
                  <span className="tag promoted">Promoted</span>
                )}

                <h3>{item.title}</h3>
                <p>{item.summary}</p>

                <span className="tag">{item.category}</span>

                <div className="owner-row">
                  <span>
                    {item.owner}
                    <br />
                    <small className="verified">
                      {item.verified ? "✓ Verified" : "Not verified"}
                    </small>
                  </span>

                  <Link
                    className="button button-outline"
                    href={`/listing/${item.id}`}
                  >
                    View
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Pricing and privacy */}
      <section className="section" style={{ background: "#f6f8fa" }}>
        <div className="pricing-grid">
          <article className="price-card">
            <h3>Your ideas stay in your control</h3>

            <p>
              <b>Level 1 · Public.</b> Title, general idea, industry, stage.
            </p>

            <p style={{ marginTop: 8 }}>
              <b>Level 2 · Protected.</b> Verified users request access; you
              approve.
            </p>

            <p style={{ marginTop: 8 }}>
              <b>Level 3 · Private.</b> Plans and decks, only after you accept
              a connection.
            </p>
          </article>

          <article className="price-card highlight">
            <h3>Verification</h3>

            <div className="price">
              ₦5,000 <small>/ month</small>
            </div>

            <p>
              An administrator reviews your identity before a badge is
              issued. Pricing may vary by country.
            </p>

            <Link
              href="/verification"
              className="button button-dark"
              style={{ marginTop: 16 }}
            >
              Learn about verification
            </Link>
          </article>

          <article className="price-card">
            <h3>Promote a listing</h3>

            <div className="price">
              ₦500 <small>/ post</small>
            </div>

            <p>
              Optional, 7 days of promoted placement. Visibility, not a
              funding guarantee. Pricing may vary by country.
            </p>

            <Link
              href="/post"
              className="button button-outline"
              style={{ marginTop: 16 }}
            >
              Create a listing
            </Link>
          </article>
        </div>
      </section>
    </>
  );
}
