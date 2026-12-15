
"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ResetPassword() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Password recovery is temporarily unavailable.");
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        setError("Your reset link could not be verified. Please request a new one.");
        return;
      }

      if (data.session) {
        setReady(true);
      } else {
        setError("This reset link is invalid or has expired. Please request a new password reset link.");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!supabase) {
      setError("Password recovery is temporarily unavailable.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setMessage("Your password has been changed successfully. You can now sign in.");
      setPassword("");
      setConfirmPassword("");

      await supabase.auth.signOut();

      setTimeout(() => {
        router.replace("/login");
      }, 2000);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1 className="page-title">Create a new password</h1>

        <p className="muted">
          Choose a new password for your Backrise account. Use at least
          8 characters.
        </p>

        <label htmlFor="password">New password</label>
        <input
          id="password"
          className="field"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Enter your new password"
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={!ready || busy}
        />

        <label htmlFor="confirmPassword">Confirm new password</label>
        <input
          id="confirmPassword"
          className="field"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Enter your new password again"
          minLength={8}
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          disabled={!ready || busy}
        />

        <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(event) => setShowPassword(event.target.checked)}
            disabled={!ready || busy}
          />
          Show passwords
        </label>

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
          disabled={!ready || busy}
          style={{ width: "100%" }}
        >
          {busy ? "Updating password..." : "Update password"}
        </button>

        <p className="muted">
          <Link href="/login">Back to sign in</Link>
        </p>
      </form>
    </div>
  );
}
