
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type PaymentPurpose = "verification" | "promotion";

export default function PaymentCallback() {
  const started = useRef(false);

  const [message, setMessage] = useState("Confirming your payment...");
  const [success, setSuccess] = useState(false);
  const [purpose, setPurpose] = useState<PaymentPurpose | "">("");
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function verifyPayment() {
      const params = new URLSearchParams(window.location.search);
      const reference =
        params.get("reference") || params.get("trxref");

      if (!reference) {
        setMessage("No payment reference was found.");
        setChecking(false);
        return;
      }

      try {
        const response = await fetch("/api/payments/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reference }),
        });

        const data = await response.json();

        if (!response.ok) {
          setMessage(
            data.error || "We could not confirm your payment."
          );
          setChecking(false);
          return;
        }

        if (
          data.purpose !== "verification" &&
          data.purpose !== "promotion"
        ) {
          setMessage(
            "Payment was received, but its purpose could not be identified. Please contact support."
          );
          setChecking(false);
          return;
        }

        setPurpose(data.purpose);
        setSuccess(true);

        setMessage(
          data.purpose === "verification"
            ? "Payment confirmed! Continue to upload your identity document."
            : "Payment confirmed! Your listing promotion has been activated for seven days."
        );
      } catch (error) {
        console.error("Payment verification failed:", error);

        setMessage(
          "Something went wrong while checking your payment. Please try again or contact support."
        );
      } finally {
        setChecking(false);
      }
    }

    verifyPayment();
  }, []);

  const destination =
    purpose === "verification"
      ? "/verification"
      : "/my-listings";

  return (
    <main className="page-wrap">
      <div
        className="panel"
        style={{
          maxWidth: 620,
          margin: "60px auto",
          textAlign: "center",
        }}
      >
        <h1 className="page-title">
          {checking
            ? "Payment confirmation"
            : success
              ? "Payment confirmed"
              : "Payment not confirmed"}
        </h1>

        <p className="muted" style={{ marginTop: 16 }}>
          {message}
        </p>

        {checking ? (
          <p className="muted" style={{ marginTop: 20 }}>
            Please wait while we securely verify your transaction.
          </p>
        ) : (
          <Link
            href={success ? destination : "/verification"}
            className="button button-dark"
            style={{
              display: "inline-block",
              marginTop: 24,
            }}
          >
            {success
              ? "Continue to Backrise"
              : "Return to Backrise"}
          </Link>
        )}
      </div>
    </main>
  );
}
