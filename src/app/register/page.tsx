
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Register() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess(false);

    if (!supabase) {
      setMessage("Registration is temporarily unavailable. Please check your Supabase configuration.");
      return;
    }

    if (password.length < 8) {
      setMessage("Your password must contain at least 8 characters.");
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name.trim() },
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      setSuccess(true);

      if (data.session) {
        setMessage("Your Backrise account has been created successfully. Welcome!");
        router.replace("/discover");
        router.refresh();
      } else {
        setMessage(
          "Your account registration was successful. Please check your email for a confirmation link if email confirmation is enabled. Email confirmation is separate from identity verification."
        );
      }
    } catch {
      setMessage("Something went wrong while creating your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={submit}>
        <h1 className="page-title">Create your account</h1>

        <p className="muted">
          Join Backrise for free. Explore opportunities, connect with
          people and build your network. No paid identity verification
          is required to register.
        </p>

        <label htmlFor="full-name">Full name</label>
        <input
          id="full-name"
          className="field"
          type="text"
          autoComplete="name"
          placeholder="Enter your full name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />

        <label htmlFor="register-email">Email address</label>
        <input
          id="register-email"
          className="field"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="register-password">Password</label>
        <div style={{ position: "relative" }}>
          <input
            id="register-password"
            className="field"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={{ paddingRight: "48px", width: "100%" }}
          />

          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            style={{
              position: "absolute",
              right: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              padding: "6px",
              color: "inherit",
              display: "flex",
              alignItems: "center",
            }}
          >
            {showPassword ? (
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3l18 18" />
                <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 9 7 9 7a15 15 0 01-3 3.8" />
                <path d="M6.2 6.2C3.6 8 3 12 3 12s4 7 9 7a10 10 0 004-.8" />
              </svg>
            ) : (
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>

        <button
          className="button button-dark"
          type="submit"
          disabled={busy}
          style={{ width: "100%" }}
        >
          {busy ? "Creating account..." : "Create free account"}
        </button>

        {message && (
          <p role={success ? "status" : "alert"} aria-live="polite" className="muted">
            {message}
          </p>
        )}

        <p className="muted">
          Already registered? <Link href="/login">Sign in</Link>
        </p>

        <p className="muted">
          By creating an account, you agree to our{" "}
          <Link href="/terms">Terms of Use</Link> and{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </form>
    </div>
  );
}
