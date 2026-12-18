
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const [signedIn, setSignedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    // Keep a safely narrowed client reference for nested functions.
    const client = supabase as NonNullable<typeof supabase>;

    let mounted = true;
    let activeUserId: string | null = null;

    async function loadUserData(userId: string | null) {
      if (!mounted || activeUserId === userId) return;

      activeUserId = userId;

      if (!userId) {
        setUnreadCount(0);
        setIsVerified(false);
        return;
      }

      const [
        { count, error: notificationError },
        { data: verificationStatus, error: verificationError },
      ] = await Promise.all([
        client
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .is("read_at", null),

        client.rpc("is_user_verified", {
          target_user_id: userId,
        }),
      ]);

      if (!mounted || activeUserId !== userId) return;

      if (notificationError) {
        console.error(
          "Header notifications error:",
          notificationError.message
        );
      } else {
        setUnreadCount(count ?? 0);
      }

      if (verificationError) {
        console.error(
          "Header verification check error:",
          verificationError.message
        );
        setIsVerified(false);
      } else {
        setIsVerified(verificationStatus === true);
      }
    }

    async function checkSession() {
      const { data, error } = await client.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error("Header session check failed:", error.message);
      }

      setSignedIn(!!data.session);
      setCheckingSession(false);

      void loadUserData(data.session?.user.id ?? null);
    }

    void checkSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      setSignedIn(!!session);
      setCheckingSession(false);

      queueMicrotask(() => {
        if (mounted) {
          void loadUserData(session?.user.id ?? null);
        }
      });
    });

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void checkSession();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      subscription.unsubscribe();

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, []);

  async function handleSignOut() {
    const client = supabase;

    if (!client || signingOut) return;

    setSigningOut(true);

    const { error } = await client.auth.signOut();

    if (error) {
      console.error("Sign out error:", error.message);
      alert("Unable to sign out. Please try again.");
      setSigningOut(false);
      return;
    }

    setSignedIn(false);
    setUnreadCount(0);
    setIsVerified(false);
    setSigningOut(false);

    window.location.href = "/";
  }

  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark">
          <i />
          <i />
        </span>
        Backrise
      </Link>

      <nav>
        <Link href="/discover">Discover</Link>

        <Link href="/post">I have an idea</Link>

        <Link href="/post?type=offer">
          I&apos;m looking to invest
        </Link>

        {signedIn && (
          <>
            <Link href="/my-listings">My Listings</Link>

            <Link href="/messages">Messages</Link>

            <Link
              href="/notifications"
              className="notification-nav-link"
            >
              Notifications
              {unreadCount > 0 && (
                <span className="notification-badge">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/verification"
              className={isVerified ? "verified" : "signin"}
            >
              {isVerified ? "✓ Verified" : "Get Verified"}
            </Link>
          </>
        )}
      </nav>

      <div className="header-actions">
        {!checkingSession && (
          <>
            {signedIn ? (
              <>
                <Link href="/profile" className="signin">
                  My profile
                </Link>

                <button
                  type="button"
                  className="button button-dark"
                  onClick={handleSignOut}
                  disabled={signingOut}
                >
                  {signingOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="signin">
                  Sign in
                </Link>

                <Link href="/register" className="button button-dark">
                  Join free
                </Link>
              </>
            )}
          </>
        )}
      </div>
    </header>
  );
}
