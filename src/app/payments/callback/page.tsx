
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export default function PaymentCallback() {
  const started = useRef(false);
  const [message, setMessage] = useState("Confirming your payment...");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function verifyPayment() {
      const reference = new URLSearchParams(window.location.search).get("reference");

      if (!reference) {
        setMessage("No payment reference was found.");
        return;
      }

      try {
        const response = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });

        const data = await response.json();

        if (!response.ok) {
          setMessage(data.error || "We could not confirm your payment.");
          return;
        }

        setSuccess(true);

        setMessage(
          data.purpose === "verification"
            ? "Payment confirmed! Your next step is to submit your identity documents for review."
            : "Payment confirmed! Your listing promotion has been activated for seven days."
        );
      } catch {
        setMessage("Something went wrong while checking your payment. Please contact support.");
      }
    }

    verifyPayment();
  }, []);

  return (
    <main className="page-wrap">
      <div className="panel" style={{ maxWidth: 620, margin: "60px auto", textAlign: "center" }}>
        <h1 className="page-title">
          {success ? "Payment confirmed" : "Payment confirmation"}
        </h1>

        <p className="muted" style={{ marginTop: 16 }}>
          {message}
        </p>

        <Link
          href={success ? "/my-listings" : "/verification"}
          className="button button-dark"
          style={{ display: "inline-block", marginTop: 24 }}
        >
          {success ? "Continue to Backrise" : "Return to Backrise"}
        </Link>
      </div>
    </main>
  );
}
