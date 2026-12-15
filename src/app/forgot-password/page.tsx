
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!supabase) {
      setError(
        "Password recovery is temporarily unavailable. Please check the Supabase configuration."
      );
      return;
    }

    setBusy(true);

    try {
      const redirectTo = `${window.location.origin}/reset-password`;

      const { error: recoveryError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo,
        });

      if (recoveryError) {
        setError(recoveryError.message);
      } else {
        setMessage(
          "If an account exists with that email address, a password reset link will be sent. Please check your inbox and spam folder."
        );
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1 className="page-title">Forgot your password?</h1>

        <p className="muted">
          Enter the email address associated with your Backrise account.
          We&apos;ll send you a link to reset your password.
        </p>

        <label htmlFor="email">Email address</label>

        <input
          id="email"
          className="field"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        {error && (
          <p role="alert" className="muted">
            {error}
          </p>
        )}

        {message && (
          <p role="status" className="muted">
            {message}
          </p>
        )}

        <button
          className="button button-dark"
          type="submit"
          disabled={busy}
          style={{ width: "100%" }}
        >
          {busy ? "Sending link..." : "Send reset link"}
        </button>

        <p className="muted">
          Remembered your password?{" "}
          <Link href="/login">Back to sign in</Link>
        </p>
      </form>
    </div>
  );
}
