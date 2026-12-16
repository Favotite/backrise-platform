
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const [signedIn, setSignedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setCheckingSession(false);
      return;
    }

    let mounted = true;
    let activeUserId: string | null = null;

    async function loadUnreadCount(userId: string | null) {
      if (!mounted || activeUserId === userId) return;

      activeUserId = userId;

      if (!userId) {
        setUnreadCount(0);
        return;
      }

      const { count, error } = await client!
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);

      if (!mounted || activeUserId !== userId) return;

      if (error) {
        console.error("Header notifications error:", error.message);
        return;
      }

      setUnreadCount(count ?? 0);
    }

    async function checkSession() {
    const { data, error } = await client!.auth.getSession();
      if (!mounted) return;

      if (error) {
        console.error("Header session check failed:", error.message);
      }

      setSignedIn(!!data.session);
      setCheckingSession(false);

      void loadUnreadCount(data.session?.user.id ?? null);
    }

    void checkSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      setSignedIn(!!session);
      setCheckingSession(false);

      // Run notification queries outside the auth callback.
      queueMicrotask(() => {
        if (mounted) {
          void loadUnreadCount(session?.user.id ?? null);
        }
      });
    });

    // Refresh the unread count when the browser tab becomes active.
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
    if (!supabase || signingOut) return;

    setSigningOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Sign out error:", error.message);
      alert("Unable to sign out. Please try again.");
      setSigningOut(false);
      return;
    }

    setSignedIn(false);
    setUnreadCount(0);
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
        <Link href="/messages">Messages</Link>

        {signedIn && (
          <Link href="/notifications" className="notification-nav-link">
            Notifications
            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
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
