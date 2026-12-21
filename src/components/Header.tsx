
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type NavigationItem = {
  label: string;
  href: string;
  badge?: number;
  highlight?: boolean;
};

export default function Header() {
  const [signedIn, setSignedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isVerified, setIsVerified] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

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
        console.error("Header notifications error:", notificationError.message);
      } else {
        setUnreadCount(count ?? 0);
      }

      if (verificationError) {
        console.error("Header verification check error:", verificationError.message);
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
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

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
    setMenuOpen(false);
    setSigningOut(false);

    window.location.href = "/";
  }

  const navigationItems: NavigationItem[] = [
    { label: "Discover", href: "/discover" },
    { label: "I have an idea", href: "/post" },
    { label: "I'm looking to invest", href: "/post?type=offer" },
    ...(signedIn
      ? [
          { label: "My Listings", href: "/my-listings" },
          { label: "Messages", href: "/messages" },
          {
            label: "Notifications",
            href: "/notifications",
            badge: unreadCount,
          },
          {
            label: isVerified ? "Verified account" : "Get Verified",
            href: "/verification",
            highlight: !isVerified,
          },
        ]
      : []),
  ];

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link
          className="brand"
          href="/"
          aria-label="Backrise homepage"
          onClick={() => setMenuOpen(false)}
        >
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          <span>Backrise</span>
        </Link>

        <nav className="primary-nav" aria-label="Main navigation">
          {navigationItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={item.highlight ? "nav-highlight" : ""}
            >
              {item.label}
              {item.badge !== undefined && item.badge > 0 && (
                <span className="notification-badge">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          {!checkingSession && (
            signedIn ? (
              <>
                <Link href="/profile" className="header-account-link">
                  My profile
                </Link>

                <Link href="/settings" className="header-account-link">
                  Settings
                </Link>

                <button
                  type="button"
                  className="button button-dark header-signout"
                  onClick={handleSignOut}
                  disabled={signingOut}
                >
                  {signingOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="header-login">
                  Sign in
                </Link>

                <Link href="/register" className="button button-dark">
                  Join free
                </Link>
              </>
            )
          )}

          <button
            type="button"
            className={`menu-toggle ${menuOpen ? "is-open" : ""}`}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-primary-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            className="menu-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          />

          <div
            className="mobile-menu-panel"
            id="mobile-primary-menu"
          >
            <nav className="mobile-primary-nav" aria-label="Mobile navigation">
              {navigationItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={item.highlight ? "nav-highlight" : ""}
                >
                  <span>{item.label}</span>

                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="notification-badge">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </Link>
              ))}
            </nav>

            <div className="mobile-menu-account">
              {signedIn ? (
                <>
                  <Link href="/profile" onClick={() => setMenuOpen(false)}>
                    My profile
                  </Link>

                  <Link href="/settings" onClick={() => setMenuOpen(false)}>
                    Settings
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    {signingOut ? "Signing out..." : "Sign out"}
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMenuOpen(false)}>
                    Sign in
                  </Link>

                  <Link
                    href="/register"
                    className="button button-dark"
                    onClick={() => setMenuOpen(false)}
                  >
                    Join Backrise free
                  </Link>
                </>
              )}
            </div>

            <p className="mobile-menu-tagline">
              Ideas meet capital. Ambition meets opportunity.
            </p>
          </div>
        </>
      )}
    </header>
  );
}
