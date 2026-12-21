
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function MobileNav() {
  const [signedIn, setSignedIn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    const client = supabase;

    if (!client) return;

    let mounted = true;
    let activeUserId: string | null = null;

    async function setup(userId: string | null) {
      if (!mounted || activeUserId === userId) return;
      if (!client) return;

      activeUserId = userId;
      setSignedIn(!!userId);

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
          "Mobile notifications error:",
          notificationError.message
        );
      } else {
        setUnreadCount(count ?? 0);
      }

      if (verificationError) {
        console.error(
          "Mobile verification error:",
          verificationError.message
        );
        setIsVerified(false);
      } else {
        setIsVerified(verificationStatus === true);
      }
    }

    void client.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) {
        console.error("Mobile session check failed:", error.message);
        return;
      }

      void setup(data.session?.user.id ?? null);
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      const userId = session?.user.id ?? null;

      setSignedIn(!!userId);

      Promise.resolve().then(() => {
        if (mounted) void setup(userId);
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

          <Link href="/verification" className="mobile-verify-link">
            {isVerified ? "✓ Verified" : "Get Verified"}
          </Link>

          <Link href="/profile">Profile</Link>
          <Link href="/settings">Settings</Link>
        </>
      ) : (
        <Link href="/login">Sign in</Link>
      )}
    </nav>
  );
}
