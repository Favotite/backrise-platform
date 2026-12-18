
"use client";

import { useState } from "react";

export default function Verification() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function startCheckout() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: "verification" }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not start payment.");
      }

      window.location.href = data.authorization_url;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
      setLoading(false);
    }
  }

  return (
    <div className="page-wrap">
      <div style={{ maxWidth: 850, margin: "auto" }}>
        <h1 className="page-title">Get verified</h1>

        <p className="muted">
          Verification is optional. You can register, sign in and use public
          features without it. Payment does not automatically grant a
          verified badge. Your identity must be reviewed and approved.
        </p>

        <div className="panel" style={{ marginTop: 22 }}>
          <h2>Verification · one month</h2>

          <div className="price" style={{ margin: "20px 0" }}>
            ₦5,000
          </div>

          <p>1. Pay the verification fee.</p>
          <p>2. Submit your identity information and documents.</p>
          <p>3. Wait for administrator review.</p>
          <p>4. Receive your verification decision.</p>

          <div className="notice" style={{ marginTop: 18 }}>
            A verified badge confirms that your identity was checked. It
            does not guarantee honesty, financial capability or investment
            success.
          </div>

          {error && (
            <p style={{ color: "crimson", marginTop: 16 }}>{error}</p>
          )}

          <button
            className="button button-teal"
            style={{ marginTop: 20 }}
            onClick={startCheckout}
            disabled={loading}
          >
            {loading ? "Connecting to Paystack..." : "Continue to secure checkout"}
          </button>

          <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>
            Secure payment powered by Paystack. NGN checkout is currently
            enabled; international checkout will be added separately.
          </p>
        </div>
      </div>
    </div>
  );
}
