
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function MobileNav() {
  const [signedIn, setSignedIn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const client = supabase;

    if (!client) return;

    let mounted = true;
    let activeUserId: string | null = null;

    async function setup(userId: string | null) {
      if (!mounted || activeUserId === userId) return;

      activeUserId = userId;

      setSignedIn(!!userId);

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
        console.error("Mobile notifications error:", error.message);
        return;
      }

      setUnreadCount(count ?? 0);
    }

    // Load the existing session.
    void client.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) {
        console.error("Mobile session check failed:", error.message);
        return;
      }

      void setup(data.session?.user.id ?? null);
    });

    // Listen for authentication changes.
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      const userId = session?.user.id ?? null;

      // Update React state immediately.
      setSignedIn(!!userId);

      // Run Supabase queries after the auth callback finishes.
      Promise.resolve().then(() => {
        if (mounted) {
          void setup(userId);
        }
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <nav className="mobile-nav">
      <Link href="/">Home</Link>
      <Link href="/discover">Discover</Link>
      <Link href="/post">Post</Link>

      {signedIn ? (
        <>
          <Link href="/messages">Messages</Link>

          <Link
            href="/notifications"
            className="mobile-notification-link"
          >
            Alerts

            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>

          <Link href="/profile">Profile</Link>
        </>
      ) : (
        <Link href="/login">Sign in</Link>
      )}
    </nav>
  );
}
