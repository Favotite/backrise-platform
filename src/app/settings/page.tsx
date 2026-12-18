
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Settings() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadAccount() {
      if (!supabase) {
        setMessage("Supabase is not configured. Please try again later.");
        setLoading(false);
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email ?? "");
      }

      setLoading(false);
    }

    loadAccount();
  }, []);

  async function updateEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase.auth.updateUser({
      email: newEmail.trim(),
    });

    setSaving(false);

    setMessage(
      error
        ? error.message
        : "Check your new email address for a confirmation link."
    );

    if (!error) setNewEmail("");
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    if (password.length < 8) {
      setMessage("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({ password });

    setSaving(false);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Your password has been updated.");
      setPassword("");
      setConfirmPassword("");
    }
  }

  async function signOut() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="page-wrap">
        <p className="muted">Loading settings...</p>
      </div>
    );
  }

  if (!email) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">Account settings</h1>
        <p className="muted">
          {message || "Sign in to manage your account."}
        </p>
        <div className="panel" style={{ maxWidth: 700, marginTop: 22 }}>
          <a className="button button-dark" href="/login">
            Sign in
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <h1 className="page-title">Account settings</h1>
      <p className="muted">
        Manage your Backrise account and security.
      </p>

      <div
        style={{
          maxWidth: 700,
          display: "grid",
          gap: 20,
          marginTop: 22,
        }}
      >
        <section className="panel" style={{ display: "grid", gap: 12 }}>
          <h2>Account information</h2>

          <div>
            <label className="field-label">Current email</label>
            <input className="input" value={email} disabled />
          </div>

          <form onSubmit={updateEmail} style={{ display: "grid", gap: 12 }}>
            <div>
              <label className="field-label">Change email address</label>
              <input
                className="input"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Enter your new email"
                required
              />
            </div>

            <button
              className="button button-dark"
              type="submit"
              disabled={saving}
            >
              {saving ? "Please wait..." : "Update email"}
            </button>
          </form>
        </section>

        <section className="panel" style={{ display: "grid", gap: 12 }}>
          <h2>Change password</h2>

          <form onSubmit={updatePassword} style={{ display: "grid", gap: 12 }}>
            <div>
              <label className="field-label">New password</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>

            <div>
              <label className="field-label">Confirm new password</label>
              <input
                className="input"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter password again"
                required
              />
            </div>

            <button
              className="button button-dark"
              type="submit"
              disabled={saving}
            >
              {saving ? "Updating..." : "Change password"}
            </button>
          </form>
        </section>

        <section className="panel" style={{ display: "grid", gap: 12 }}>
          <h2>Privacy and account</h2>
          <p className="muted">
            Review how your profile and listing information are shared before
            publishing.
          </p>
          <a href="/privacy">Read our privacy policy</a>
          <a href="/terms">Read our terms of service</a>
        </section>

        {message && <p className="muted">{message}</p>}

        <section className="panel" style={{ display: "grid", gap: 12 }}>
          <h2>Sign out</h2>
          <p className="muted">
            Sign out of your Backrise account on this device.
          </p>
          <button
            className="button button-dark"
            type="button"
            onClick={signOut}
          >
            Sign out
          </button>
        </section>
      </div>
    </div>
  );
}
