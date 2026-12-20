
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";
import { supabase } from "@/lib/supabase";

function urlBase64ToUint8Array(
  base64String: string
): Uint8Array<ArrayBuffer> {
  const cleaned = base64String.trim().replace(/^["']|["']$/g, "");
  const padding = "=".repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));

  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i);
  }

  return output;
}

export default function Settings() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

  useEffect(() => {
    async function loadAccount() {
      if (!supabase) {
        setMessage("Supabase is not configured. Please try again later.");
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email ?? "");
      }

      setLoading(false);
    }

    loadAccount();
  }, []);

  useEffect(() => {
    let mounted = true;

    async function checkPushSupport() {
      const supported =
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;

      if (!mounted) return;

      setPushSupported(supported);

      if (!supported) return;

      try {
        const registration =
          await navigator.serviceWorker.getRegistration("/");

        const subscription =
          await registration?.pushManager.getSubscription();

        if (mounted) {
          setPushEnabled(Boolean(subscription));
        }
      } catch {
        if (mounted) {
          setPushMessage("Could not check notification settings.");
        }
      }
    }

    checkPushSupport();

    return () => {
      mounted = false;
    };
  }, []);

  async function enablePushNotifications() {
    setPushLoading(true);
    setPushMessage("");

    try {
      if (!pushSupported) {
        throw new Error(
          "Your browser does not support push notifications."
        );
      }

      const publicKey =
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();

      if (!publicKey) {
        throw new Error(
          "Notification configuration is missing. Check your VAPID public key."
        );
      }

      if (Notification.permission === "denied") {
        throw new Error(
          "Notifications are blocked in your browser. Allow them in browser settings first."
        );
      }

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        throw new Error("Notification permission was not granted.");
      }

      const decodedKey = urlBase64ToUint8Array(publicKey);

      console.log("Backrise VAPID diagnostics:", {
        decodedLength: decodedKey.length,
        firstByte: decodedKey[0],
        encodedLength: publicKey.length,
        hasWhitespace: /\s/.test(publicKey),
        validLength: decodedKey.length === 65,
        validFirstByte: decodedKey[0] === 4,
      });

      if (decodedKey.length !== 65 || decodedKey[0] !== 4) {
        throw new Error(
          "The VAPID public key has an invalid format. Check the browser console diagnostics."
        );
      }

      const registration =
        await navigator.serviceWorker.register("/sw.js");

      await navigator.serviceWorker.ready;

      const existingSubscription =
        await registration.pushManager.getSubscription();

      const subscription =
        existingSubscription ||
        await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodedKey.buffer,
        });

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(subscription),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not save your subscription."
        );
      }

      setPushEnabled(true);
      setPushMessage(
        "Browser notifications have been enabled on this device."
      );
    } catch (error) {
      console.error("Backrise push subscription error:", error);

      setPushMessage(
        error instanceof Error
          ? error.message
          : "Could not enable notifications."
      );
    } finally {
      setPushLoading(false);
    }
  }

  async function disablePushNotifications() {
    setPushLoading(true);
    setPushMessage("");

    try {
      const registration =
        await navigator.serviceWorker.getRegistration("/");

      const subscription =
        await registration?.pushManager.getSubscription();

      if (subscription) {
        const response = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            endpoint: subscription.endpoint,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Could not disable notifications."
          );
        }

        await subscription.unsubscribe();
      }

      setPushEnabled(false);
      setPushMessage(
        "Browser notifications have been disabled."
      );
    } catch (error) {
      console.error("Backrise push unsubscribe error:", error);

      setPushMessage(
        error instanceof Error
          ? error.message
          : "Could not disable notifications."
      );
    } finally {
      setPushLoading(false);
    }
  }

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

    if (!error) {
      setNewEmail("");
    }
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

    const { error } = await supabase.auth.updateUser({
      password,
    });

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
      <main className={styles.page}>
        <div className={styles.loading}>
          Loading your settings...
        </div>
      </main>
    );
  }

  if (!email) {
    return (
      <main className={styles.page}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}>YOUR ACCOUNT</span>
          <h1>Account settings</h1>
          <p>Sign in to manage your Backrise account.</p>
        </div>

        <div className={styles.card}>
          <p>
            {message ||
              "You need to sign in before accessing settings."}
          </p>
          <a className={styles.primaryButton} href="/login">
            Sign in
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.intro}>
        <span className={styles.eyebrow}>ACCOUNT CENTRE</span>
        <h1>Settings</h1>
        <p>
          Manage your personal details, security and notification
          preferences.
        </p>
      </div>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <span className={styles.sidebarTitle}>PREFERENCES</span>

          <a href="#account" className={styles.sidebarLink}>
            Account information
          </a>
          <a href="#security" className={styles.sidebarLink}>
            Password & security
          </a>
          <a href="#notifications" className={styles.sidebarLink}>
            Notifications
          </a>
          <a href="#privacy" className={styles.sidebarLink}>
            Privacy & policies
          </a>
          <a href="#support" className={styles.sidebarLink}>
            Customer support
          </a>
          <a href="#signout" className={styles.sidebarLink}>
            Sign out
          </a>

          <div className={styles.helpBox}>
            <strong>Need some help?</strong>
            <p>
              Our team can assist with accounts, verification,
              payments and technical issues.
            </p>
            <a href="mailto:backrise24@gmail.com?subject=Backrise%20Support%20Request">
              Email Backrise Support →
            </a>
            <small>backrise24@gmail.com</small>
          </div>
        </aside>

        <div className={styles.content}>
          {message && (
            <div className={styles.feedback} role="status">
              {message}
            </div>
          )}

          <section className={styles.card} id="account">
            <div className={styles.cardHeading}>
              <div className={styles.iconTile}>01</div>
              <div>
                <h2>Account information</h2>
                <p>
                  Manage the email address associated with your
                  account.
                </p>
              </div>
            </div>

            <div className={styles.formBody}>
              <div className={styles.formGroup}>
                <label htmlFor="current-email">
                  Current email address
                </label>
                <input
                  id="current-email"
                  className={styles.input}
                  type="email"
                  value={email}
                  disabled
                />
                <small>
                  This is the email currently linked to your account.
                </small>
              </div>

              <form onSubmit={updateEmail} className={styles.form}>
                <div className={styles.formGroup}>
                  <label htmlFor="new-email">
                    New email address
                  </label>
                  <input
                    id="new-email"
                    className={styles.input}
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Enter your new email address"
                    required
                  />
                </div>

                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Please wait..." : "Update email"}
                </button>
              </form>
            </div>
          </section>

          <section className={styles.card} id="security">
            <div className={styles.cardHeading}>
              <div className={styles.iconTile}>02</div>
              <div>
                <h2>Password & security</h2>
                <p>
                  Keep your Backrise account protected with a secure
                  password.
                </p>
              </div>
            </div>

            <form onSubmit={updatePassword} className={styles.formBody}>
              <div className={styles.formGroup}>
                <label htmlFor="new-password">
                  New password
                </label>
                <input
                  id="new-password"
                  className={styles.input}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="confirm-password">
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  className={styles.input}
                  type="password"
                  value={confirmPassword}
                  onChange={(e) =>
                    setConfirmPassword(e.target.value)
                  }
                  placeholder="Enter your new password again"
                  required
                />
              </div>

              <button
                className={styles.primaryButton}
                type="submit"
                disabled={saving}
              >
                {saving ? "Updating..." : "Change password"}
              </button>
            </form>
          </section>

          <section className={styles.card} id="notifications">
            <div className={styles.cardHeading}>
              <div className={styles.iconTile}>03</div>
              <div>
                <h2>Notifications</h2>
                <p>
                  Choose whether this device can receive Backrise
                  browser alerts.
                </p>
              </div>
            </div>

            <div className={styles.notificationPanel}>
              <div className={styles.notificationCopy}>
                <strong>Browser notifications</strong>
                <p>
                  Receive alerts about messages and important account
                  activity, including when Backrise is not your active
                  browser tab.
                </p>

                <span
                  className={
                    pushEnabled ? styles.enabled : styles.disabled
                  }
                >
                  <span />
                  {pushEnabled
                    ? "Enabled on this device"
                    : "Not enabled on this device"}
                </span>
              </div>

              {!pushSupported ? (
                <p className={styles.helper}>
                  Push notifications are not supported by this browser.
                </p>
              ) : (
                <button
                  className={
                    pushEnabled
                      ? styles.secondaryButton
                      : styles.primaryButton
                  }
                  type="button"
                  onClick={
                    pushEnabled
                      ? disablePushNotifications
                      : enablePushNotifications
                  }
                  disabled={pushLoading}
                >
                  {pushLoading
                    ? "Please wait..."
                    : pushEnabled
                      ? "Disable notifications"
                      : "Enable notifications"}
                </button>
              )}
            </div>

            {pushMessage && (
              <div className={styles.inlineFeedback} role="status">
                {pushMessage}
              </div>
            )}

            <p className={styles.helper}>
              Notification permission is managed by your browser and
              applies to this device.
            </p>
          </section>

          <section className={styles.card} id="privacy">
            <div className={styles.cardHeading}>
              <div className={styles.iconTile}>04</div>
              <div>
                <h2>Privacy & policies</h2>
                <p>
                  Understand how your information and activity are
                  handled.
                </p>
              </div>
            </div>

            <div className={styles.policyLinks}>
              <a href="/privacy">
                <span>
                  <strong>Privacy policy</strong>
                  <small>
                    How Backrise handles your information
                  </small>
                </span>
                <span>↗</span>
              </a>

              <a href="/terms">
                <span>
                  <strong>Terms of service</strong>
                  <small>
                    Rules and conditions for using Backrise
                  </small>
                </span>
                <span>↗</span>
              </a>
            </div>
          </section>

          <section className={styles.card} id="support">
            <div className={styles.cardHeading}>
              <div className={styles.iconTile}>05</div>
              <div>
                <h2>Customer support</h2>
                <p>
                 We&apos;re here to help when you experience a problem
                  using Backrise.
                </p>
              </div>
            </div>

            <div className={styles.formBody}>
              <p className={styles.helper}>
                Contact our support team for assistance with:
              </p>

              <ul className={styles.supportList}>
                <li>Account access and password problems</li>
                <li>Identity verification and account status</li>
                <li>Payments, subscriptions and promoted listings</li>
                <li>Messages, connections and notifications</li>
                <li>Technical issues and reporting a problem</li>
              </ul>

              <div className={styles.supportContact}>
                <div>
                  <strong>Email support</strong>
                  <p>backrise24@gmail.com</p>
                </div>

                <a
                  className={styles.primaryButton}
                  href="mailto:backrise24@gmail.com?subject=Backrise%20Support%20Request"
                >
                  Contact support
                </a>
              </div>

              <p className={styles.helper}>
                When contacting us, include a brief description of
                the problem. Never send your password or payment
                card details by email.
              </p>
            </div>
          </section>

          <section
            className={`${styles.card} ${styles.signoutCard}`}
            id="signout"
          >
            <div>
              <h2>Sign out</h2>
              <p>End your Backrise session on this device.</p>
            </div>

            <button
              className={styles.dangerButton}
              type="button"
              onClick={signOut}
            >
              Sign out
            </button>
          </section>
        </div>
      </div>

      <p className={styles.footerNote}>
        Backrise · Your ideas deserve a chance to rise.
      </p>
    </main>
  );
}
