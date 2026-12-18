
"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      if (!supabase) {
        setCheckingSession(false);
        return;
      }

      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      console.log("LOGIN PAGE SESSION CHECK:", {
        hasSession: !!data.session,
        hasUser: !!data.session?.user,
        error: error?.message ?? null,
      });

      if (data.session) {
        router.replace("/discover");
      } else {
        setCheckingSession(false);
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!supabase) {
      setMessage(
        "Account sign-in is temporarily unavailable. Please check the Supabase configuration."
      );
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      console.log("BACKRISE LOGIN CHECK:", {
        hasSession: !!data?.session,
        hasUser: !!data?.user,
        error: error?.message ?? null,
      });

      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
          setMessage(
            "Please confirm your email address before signing in. This is separate from Backrise identity verification."
          );
        } else {
          setMessage(error.message);
        }
        return;
      }

      const { data: sessionCheck, error: sessionError } =
        await supabase.auth.getSession();

      console.log("BACKRISE SESSION CHECK:", {
        hasSession: !!sessionCheck.session,
        hasUser: !!sessionCheck.session?.user,
        error: sessionError?.message ?? null,
      });

      if (!sessionCheck.session) {
        setMessage(
          "Your credentials were accepted, but your session could not be saved. Please try again."
        );
        return;
      }

      router.replace("/discover");
      router.refresh();
    } catch (error) {
      console.error("BACKRISE LOGIN EXCEPTION:", error);
      setMessage("Something went wrong during sign-in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="page-wrap">
        <div className="form-card">
          <p className="muted">Checking your account...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1 className="page-title">Welcome back</h1>

        <p className="muted">
          Sign in to continue to Backrise. You do not need a paid
          verification subscription to access your account.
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

        <label htmlFor="password">Password</label>

        <div style={{ position: "relative", width: "100%" }}>
          <input
            id="password"
            className="field"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={{ paddingRight: "48px" }}
          />

          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            title={showPassword ? "Hide password" : "Show password"}
            style={{
              position: "absolute",
              right: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              padding: "6px",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

        <p className="muted" style={{ textAlign: "right", marginTop: "-8px" }}>
          <Link href="/forgot-password">Forgot password?</Link>
        </p>

        {message && (
          <p role="alert" aria-live="polite" className="muted">
            {message}
          </p>
        )}

        <button
          className="button button-dark"
          type="submit"
          disabled={busy}
          style={{ width: "100%" }}
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>

        <p className="muted">
          New to Backrise?{" "}
          <Link href="/register">Create a free account</Link>
        </p>

        <p className="muted">
          By signing in, you agree to our{" "}
          <Link href="/terms">Terms of Use</Link> and{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </form>
    </div>
  );
}
