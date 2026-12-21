
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Connection = {
  id: string;
  listing_id: string;
  requester_id: string;
  owner_id: string;
  status: "accepted";
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string | null;
  headline: string | null;
  location: string | null;
};

type Listing = {
  id: string;
  title: string;
};

type Message = {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string | null;
  attachment_path: string | null;
  created_at: string;
  seen_at: string | null;
};

export default function Messages() {
  const [userId, setUserId] = useState("");
  const [connections, setConnections] = useState<Connection[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [listings, setListings] = useState<Record<string, Listing>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadUnreadCounts = useCallback(
    async (connectionIds: string[], currentUserId: string) => {
      if (!supabase || connectionIds.length === 0) {
        setUnreadCounts({});
        return;
      }

      const { data, error: unreadError } = await supabase
        .from("messages")
        .select("connection_id")
        .in("connection_id", connectionIds)
        .neq("sender_id", currentUserId)
        .is("seen_at", null);

      if (unreadError) {
        setError(unreadError.message);
        return;
      }

      const counts: Record<string, number> = {};

      (data || []).forEach((item) => {
        counts[item.connection_id] =
          (counts[item.connection_id] || 0) + 1;
      });

      setUnreadCounts(counts);
    },
    []
  );

  const loadConnections = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setUserId("");
      setConnections([]);
      setProfiles({});
      setListings({});
      setUnreadCounts({});
      setSelectedId("");
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const { data, error: connectionError } = await supabase
      .from("connections")
      .select("id, listing_id, requester_id, owner_id, status, created_at")
      .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
      .eq("status", "accepted")
      .order("created_at", { ascending: false });

    if (connectionError) {
      setError(connectionError.message);
      setLoading(false);
      return;
    }

    const rows = (data || []) as Connection[];
    setConnections(rows);

    const profileIds = Array.from(
      new Set(rows.flatMap((item) => [item.requester_id, item.owner_id]))
    );

    const [profileResult, listingResult] = await Promise.all([
      profileIds.length
        ? supabase
            .from("profiles")
            .select("id, full_name, headline, location")
            .in("id", profileIds)
        : Promise.resolve({ data: [], error: null }),

      supabase.rpc("get_my_connection_listing_titles"),
    ]);

    if (profileResult.error) {
      setError(profileResult.error.message);
    } else {
      const profileMap: Record<string, Profile> = {};

      ((profileResult.data || []) as Profile[]).forEach((profile) => {
        profileMap[profile.id] = profile;
      });

      setProfiles(profileMap);
    }

    if (listingResult.error) {
      setError(listingResult.error.message);
    } else {
      const listingMap: Record<string, Listing> = {};

      ((listingResult.data || []) as Listing[]).forEach((listing) => {
        listingMap[listing.id] = listing;
      });

      setListings(listingMap);
    }

    await loadUnreadCounts(
      rows.map((item) => item.id),
      user.id
    );

    setSelectedId((current) => {
      if (current && rows.some((item) => item.id === current)) {
        return current;
      }

      return rows[0]?.id || "";
    });

    setLoading(false);
  }, [loadUnreadCounts]);

  const loadMessages = useCallback(async (connectionId: string) => {
    if (!supabase || !connectionId) {
      setMessages([]);
      return;
    }

    setMessagesLoading(true);

    const { data, error: messageError } = await supabase
      .from("messages")
      .select(
        "id, connection_id, sender_id, body, attachment_path, created_at, seen_at"
      )
      .eq("connection_id", connectionId)
      .order("created_at", { ascending: true });

    if (messageError) {
      setError(messageError.message);
    } else {
      setMessages((data || []) as Message[]);
    }

    setMessagesLoading(false);
  }, []);

  const openConversation = useCallback(
    async (connectionId: string) => {
      if (!supabase || !connectionId || !userId) return;

      setError("");

      const { error: seenError } = await supabase.rpc(
        "mark_connection_messages_seen",
        { p_connection_id: connectionId }
      );

      if (seenError) {
        setError(seenError.message);
      }

      // Load messages first, then refresh unread counts.
      await loadMessages(connectionId);

      await loadUnreadCounts(
        connections.map((item) => item.id),
        userId
      );
    },
    [userId, connections, loadMessages, loadUnreadCounts]
  );

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  useEffect(() => {
    if (!selectedId || !userId) {
      setMessages([]);
      return;
    }

    void openConversation(selectedId);
  }, [selectedId, userId, openConversation]);

  // Listen for new messages and read-receipt changes.
  useEffect(() => {
    if (!supabase || !userId) return;

    const client = supabase;

    const channel = client
      .channel(`backrise-messages-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        () => {
          void loadUnreadCounts(
            connections.map((item) => item.id),
            userId
          );

          if (selectedId) {
            void loadMessages(selectedId);
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    userId,
    selectedId,
    connections,
    loadMessages,
    loadUnreadCounts,
  ]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !userId || !selectedId || sending) return;

    const cleanBody = draft.trim();
    if (!cleanBody) return;

    setSending(true);
    setError("");

    const { error: sendError } = await supabase.from("messages").insert({
      connection_id: selectedId,
      sender_id: userId,
      body: cleanBody,
    });

    if (sendError) {
      setError(sendError.message);
    } else {
      setDraft("");

      await loadMessages(selectedId);

      await loadUnreadCounts(
        connections.map((item) => item.id),
        userId
      );
    }

    setSending(false);
  }

  function personFor(connection: Connection) {
    const personId =
      connection.requester_id === userId
        ? connection.owner_id
        : connection.requester_id;

    return profiles[personId];
  }

  function formatTime(value: string) {
    return new Date(value).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const selectedConnection = connections.find(
    (connection) => connection.id === selectedId
  );

  const selectedPerson = selectedConnection
    ? personFor(selectedConnection)
    : undefined;

  const selectedListing = selectedConnection
    ? listings[selectedConnection.listing_id]
    : undefined;

  const totalUnread = Object.values(unreadCounts).reduce(
    (total, count) => total + count,
    0
  );

  const latestSeenMessageId = messages.reduce(
    (latest, item) =>
      item.sender_id === userId && item.seen_at ? item.id : latest,
    ""
  );

  return (
    <main className="page-wrap">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 className="page-title">Messages</h1>
          <p className="muted">
            Private conversations with your accepted connections.
            {totalUnread > 0 && ` ${totalUnread} unread messages.`}
          </p>
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button
            type="button"
            onClick={() => {
              void loadConnections();

              if (selectedId) {
                void openConversation(selectedId);
              }
            }}
          >
            Refresh
          </button>

          <Link href="/connections">View connections</Link>
        </div>
      </div>

      {error && (
        <p role="alert" style={{ color: "#dc2626", marginTop: 16 }}>
          {error}
        </p>
      )}

      {!loading && !userId && (
        <div className="empty-state" style={{ marginTop: 24 }}>
          Please <Link href="/login">sign in</Link> to access your messages.
        </div>
      )}

      {userId && (
        <section
          className="backrise-messages-layout"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(220px, 300px) minmax(0, 1fr)",
            gap: 18,
            marginTop: 24,
            minHeight: 520,
          }}
        >
          <aside
            style={{
              border: "1px solid var(--border, #e5e7eb)",
              borderRadius: 14,
              background: "var(--card, #fff)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: 18,
                borderBottom: "1px solid var(--border, #e5e7eb)",
              }}
            >
              <h2 style={{ margin: 0, fontSize: 17 }}>
                Conversations ({connections.length})
              </h2>
            </div>

            {loading ? (
              <p className="muted" style={{ padding: 18 }}>
                Loading conversations...
              </p>
            ) : connections.length === 0 ? (
              <div style={{ padding: 18 }}>
                <p className="muted">
                  You don&apos;t have any accepted connections yet.
                </p>
                <Link href="/discover">Explore opportunities</Link>
              </div>
            ) : (
              connections.map((connection) => {
                const person = personFor(connection);
                const listing = listings[connection.listing_id];
                const active = selectedId === connection.id;
                const unread = unreadCounts[connection.id] || 0;

                return (
                  <button
                    key={connection.id}
                    type="button"
                    onClick={() => setSelectedId(connection.id)}
                    aria-pressed={active}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      width: "100%",
                      textAlign: "left",
                      padding: 16,
                      border: 0,
                      borderBottom: "1px solid var(--border, #e5e7eb)",
                      background: active
                        ? "var(--surface, #f3f4f6)"
                        : "transparent",
                      color: "inherit",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        background: "#E8EDF8",
                        color: "#3157C8",
                        fontWeight: 700,
                      }}
                    >
                      {(person?.full_name || "B").charAt(0).toUpperCase()}
                    </span>

                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: 14,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {person?.full_name || "Backrise member"}
                      </strong>

                      <span
                        className="muted"
                        style={{
                          display: "block",
                          fontSize: 12,
                          marginTop: 5,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {listing?.title || "Accepted connection"}
                      </span>
                    </span>

                    {unread > 0 && (
                      <span
                        aria-label={`${unread} unread messages`}
                        style={{
                          minWidth: 22,
                          height: 22,
                          padding: "0 6px",
                          borderRadius: 20,
                          background: "#3157C8",
                          color: "#fff",
                          fontSize: 11,
                          fontWeight: 700,
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </aside>

          <section
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
              border: "1px solid var(--border, #e5e7eb)",
              borderRadius: 14,
              background: "var(--card, #fff)",
              overflow: "hidden",
            }}
          >
            {!selectedConnection ? (
              <div
                className="empty-state"
                style={{
                  margin: "auto",
                  padding: 28,
                  textAlign: "center",
                }}
              >
                <h2 style={{ fontSize: 18 }}>Your messages</h2>
                <p className="muted">
                  Select a conversation to view your messages.
                </p>
              </div>
            ) : (
              <>
                <header
                  style={{
                    padding: 18,
                    borderBottom: "1px solid var(--border, #e5e7eb)",
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: 17 }}>
                    {selectedPerson?.full_name || "Backrise member"}
                  </h2>

                  {selectedPerson?.headline && (
                    <p className="muted" style={{ margin: "5px 0 0" }}>
                      {selectedPerson.headline}
                    </p>
                  )}

                  {selectedListing && (
                    <p className="muted" style={{ margin: "5px 0 0" }}>
                      Regarding: {selectedListing.title}
                    </p>
                  )}
                </header>

                <div
                  style={{
                    flex: 1,
                    minHeight: 300,
                    maxHeight: 520,
                    overflowY: "auto",
                    padding: 18,
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  {messagesLoading ? (
                    <p className="muted">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <div style={{ margin: "auto", textAlign: "center" }}>
                      <p>No messages yet.</p>
                      <p className="muted">
                        Send the first message to start the conversation.
                      </p>
                    </div>
                  ) : (
                    messages.map((item) => {
                      const mine = item.sender_id === userId;

                      return (
                        <div
                          key={item.id}
                          style={{
                            display: "flex",
                            justifyContent: mine ? "flex-end" : "flex-start",
                          }}
                        >
                          <div
                            style={{
                              maxWidth: "min(80%, 520px)",
                              padding: "11px 14px",
                              borderRadius: 14,
                              background: mine ? "#3157C8" : "#F1F3F7",
                              color: mine ? "#fff" : "#263247",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {item.body && (
                              <p
                                style={{
                                  margin: 0,
                                  whiteSpace: "pre-wrap",
                                  lineHeight: 1.55,
                                }}
                              >
                                {item.body}
                              </p>
                            )}

                            {item.attachment_path && (
                              <p style={{ margin: 0, fontSize: 13 }}>
                                Attachment: {item.attachment_path}
                              </p>
                            )}

                            <span
                              style={{
                                display: "block",
                                fontSize: 11,
                                opacity: 0.8,
                                marginTop: 6,
                                textAlign: "right",
                              }}
                            >
                              {formatTime(item.created_at)}
                            </span>

                            {mine && item.id === latestSeenMessageId && (
                              <span
                                style={{
                                  display: "block",
                                  fontSize: 11,
                                  marginTop: 3,
                                  textAlign: "right",
                                  color: "#DCE6FF",
                                  fontWeight: 600,
                                }}
                              >
                                Seen
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={sendMessage}
                  style={{
                    display: "flex",
                    gap: 10,
                    padding: 14,
                    borderTop: "1px solid var(--border, #e5e7eb)",
                  }}
                >
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Write a message..."
                    aria-label="Write a message"
                    rows={2}
                    maxLength={5000}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      resize: "vertical",
                      padding: 12,
                      border: "1px solid var(--border, #d1d5db)",
                      borderRadius: 10,
                      background: "var(--background, #fff)",
                      color: "inherit",
                      font: "inherit",
                    }}
                  />

                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    style={{
                      alignSelf: "flex-end",
                      padding: "11px 18px",
                      borderRadius: 10,
                      cursor: sending ? "wait" : "pointer",
                    }}
                  >
                    {sending ? "Sending..." : "Send"}
                  </button>
                </form>
              </>
            )}
          </section>
        </section>
      )}

      <style jsx>{`
        @media (max-width: 700px) {
          .backrise-messages-layout {
            grid-template-columns: minmax(0, 1fr) !important;
            min-height: 0 !important;
          }
        }
      `}</style>
    </main>
  );
}
