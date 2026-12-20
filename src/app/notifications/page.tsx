
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  listing_id: string | null;
  read_at: string | null;
  created_at: string;
};

function getNotificationDestination(notification: Notification) {
  const type = notification.type.toLowerCase();

  switch (type) {
    case "message":
    case "new_message":
      return { href: "/messages", label: "Open messages" };

    case "connection":
    case "connection_request":
    case "connection_accepted":
    case "connection_declined":
      return { href: "/connections", label: "View connections" };

    case "promotion_activated":
      return notification.listing_id
        ? {
            href: `/listing/${notification.listing_id}`,
            label: "View promoted listing",
          }
        : { href: "/discover", label: "Explore opportunities" };

    case "listing":
    case "listing_update":
    case "listing_approved":
      return notification.listing_id
        ? {
            href: `/listing/${notification.listing_id}`,
            label: "View listing",
          }
        : { href: "/discover", label: "Explore opportunities" };

    case "verification":
    case "verification_update":
    case "verification_approved":
    case "verification_rejected":
      return { href: "/verification", label: "View verification" };

    default:
      return { href: "/notifications", label: "View notification" };
  }
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    setError("");

    if (!supabase) {
      setError("Supabase is not configured. Check your environment variables.");
      setLoading(false);
      return;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in to view your notifications.");
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const { data, error: fetchError } = await supabase
      .from("notifications")
      .select("id, type, title, body, listing_id, read_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setNotifications((data || []) as Notification[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!supabase || !userId) return;

    const client = supabase;

    const channel = client
      .channel(`backrise-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void loadNotifications();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, loadNotifications]);

  const markAsRead = async (id: string) => {
    if (!supabase || !userId) return;

    const notification = notifications.find((item) => item.id === id);
    if (!notification || notification.read_at) return;

    setBusy(true);
    setError("");

    const readAt = new Date().toISOString();

    const { error: updateError } = await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("id", id)
      .eq("user_id", userId);

    if (updateError) {
      setError(updateError.message);
    } else {
      setNotifications((current) =>
        current.map((item) =>
          item.id === id ? { ...item, read_at: readAt } : item
        )
      );
    }

    setBusy(false);
  };

  const markAllAsRead = async () => {
    if (!supabase || !userId) return;

    const unread = notifications.filter((item) => !item.read_at);
    if (!unread.length) return;

    setBusy(true);
    setError("");

    const readAt = new Date().toISOString();

    const { error: updateError } = await supabase
      .from("notifications")
      .update({ read_at: readAt })
      .eq("user_id", userId)
      .is("read_at", null);

    if (updateError) {
      setError(updateError.message);
    } else {
      setNotifications((current) =>
        current.map((item) =>
          item.read_at ? item : { ...item, read_at: readAt }
        )
      );
    }

    setBusy(false);
  };

  const unreadCount = notifications.filter(
    (item) => !item.read_at
  ).length;

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));

  return (
    <main className="page-wrap">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR ACTIVITY</p>
          <h1 className="page-title">Notifications</h1>
          <p className="muted">
            Keep up with messages and activity on Backrise.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={markAllAsRead}
            disabled={busy}
          >
            Mark all as read
          </button>
        )}
      </div>

      {unreadCount > 0 && (
        <p className="muted" style={{ marginTop: 12 }}>
          You have {unreadCount} unread notification
          {unreadCount === 1 ? "" : "s"}.
        </p>
      )}

      {error && (
        <div className="empty-state" style={{ marginTop: 20 }}>
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setLoading(true);
              void loadNotifications();
            }}
          >
            Try again
          </button>
        </div>
      )}

      {!error && loading ? (
        <div className="empty-state" style={{ marginTop: 24 }}>
          Loading notifications...
        </div>
      ) : !error && notifications.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 24 }}>
          <h2>You&apos;re all caught up.</h2>
          <p className="muted">
            When someone sends you a message or something needs your
            attention, you&apos;ll see it here.
          </p>
          <Link href="/discover">Explore opportunities</Link>
        </div>
      ) : !error ? (
        <section
          style={{
            marginTop: 24,
            display: "grid",
            gap: 12,
          }}
        >
          {notifications.map((notification) => {
            const destination =
              getNotificationDestination(notification);

            return (
              <article
                key={notification.id}
                style={{
                  display: "flex",
                  gap: 14,
                  alignItems: "flex-start",
                  padding: 18,
                  border: "1px solid var(--border, #e5e7eb)",
                  borderRadius: 14,
                  background: notification.read_at
                    ? "var(--surface, #fff)"
                    : "var(--surface-secondary, #f4f7ff)",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: 10,
                    height: 10,
                    marginTop: 7,
                    flexShrink: 0,
                    borderRadius: "50%",
                    background: notification.read_at
                      ? "#cbd5e1"
                      : "#3157c8",
                  }}
                />

                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2 style={{ fontSize: 16, margin: 0 }}>
                    <Link
                      href={destination.href}
                      onClick={() =>
                        void markAsRead(notification.id)
                      }
                      style={{
                        color: "inherit",
                        textDecoration: "none",
                      }}
                    >
                      {notification.title}
                    </Link>
                  </h2>

                  <p className="muted" style={{ margin: "7px 0" }}>
                    {notification.body}
                  </p>

                  <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                    {formatDate(notification.created_at)}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 16,
                      marginTop: 12,
                    }}
                  >
                    <Link
                      href={destination.href}
                      onClick={() =>
                        void markAsRead(notification.id)
                      }
                    >
                      {destination.label}
                    </Link>

                    {!notification.read_at && (
                      <button
                        type="button"
                        onClick={() =>
                          void markAsRead(notification.id)
                        }
                        disabled={busy}
                        style={{
                          border: 0,
                          padding: 0,
                          background: "transparent",
                          color: "#3157c8",
                          font: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : null}
    </main>
  );
}
