
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Connection = {
  id: string;
  listing_id: string;
  requester_id: string;
  owner_id: string;
  introduction: string;
  status: "pending" | "accepted" | "declined" | "withdrawn";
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

type Tab = "received" | "sent" | "accepted";

export default function Connections() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [listings, setListings] = useState<Record<string, Listing>>({});
  const [userId, setUserId] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("received");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
      setLoading(false);
      return;
    }

    setUserId(user.id);

    const { data, error: connectionError } = await supabase
      .from("connections")
      .select(
        "id, listing_id, requester_id, owner_id, introduction, status, created_at"
      )
      .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    if (connectionError) {
      setError(connectionError.message);
      setLoading(false);
      return;
    }

    const rows = (data || []) as Connection[];
    setConnections(rows);

    const profileIds = Array.from(
      new Set(
        rows.flatMap((item) => [item.requester_id, item.owner_id])
      )
    );

    const [
      profileResult,
      listingResult,
    ] = await Promise.all([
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

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  async function updateStatus(
    connection: Connection,
    newStatus: "accepted" | "declined" | "withdrawn"
  ) {
    if (!supabase || !userId) return;

    setBusyId(connection.id);
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase
      .from("connections")
      .update({ status: newStatus })
      .eq("id", connection.id)
      .select("id");

    if (updateError) {
      setError(updateError.message);
      setBusyId("");
      return;
    }

    if (!data || data.length === 0) {
      setError(
        "This request could not be updated. It may have already changed."
      );
      setBusyId("");
      await loadConnections();
      return;
    }

    const successMessages = {
      accepted: "Connection request accepted.",
      declined: "Connection request declined.",
      withdrawn: "Connection request withdrawn.",
    };

    setMessage(successMessages[newStatus]);
    setBusyId("");
    await loadConnections();
  }

  const received = connections.filter(
    (item) => item.owner_id === userId && item.status === "pending"
  );

  const sent = connections.filter(
    (item) => item.requester_id === userId && item.status === "pending"
  );

  const accepted = connections.filter(
    (item) => item.status === "accepted"
  );

  const visibleConnections =
    activeTab === "received"
      ? received
      : activeTab === "sent"
        ? sent
        : accepted;

  function personFor(connection: Connection) {
    const personId =
      connection.requester_id === userId
        ? connection.owner_id
        : connection.requester_id;

    return profiles[personId];
  }

  function renderConnection(connection: Connection) {
    const person = personFor(connection);
    const listing = listings[connection.listing_id];

    return (
      <article
        key={connection.id}
        style={{
          border: "1px solid var(--border, #e5e7eb)",
          borderRadius: 12,
          padding: 20,
          marginTop: 16,
          background: "var(--card, #fff)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 17 }}>
              {person?.full_name || "Backrise member"}
            </h3>

            {person?.headline && (
              <p className="muted" style={{ margin: "5px 0" }}>
                {person.headline}
              </p>
            )}

            {person?.location && (
              <p className="muted" style={{ margin: "5px 0" }}>
                {person.location}
              </p>
            )}
          </div>

          <span className="muted" style={{ fontSize: 13 }}>
            {new Date(connection.created_at).toLocaleDateString()}
          </span>
        </div>

        {listing && (
          <p style={{ marginTop: 16 }}>
            <span className="muted">Opportunity: </span>
            <Link href={`/listing/${connection.listing_id}`}>
              {listing.title}
            </Link>
          </p>
        )}

        <p style={{ marginTop: 12, lineHeight: 1.6 }}>
          {connection.introduction}
        </p>

        {activeTab === "received" && (
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button
              type="button"
              disabled={busyId === connection.id}
              onClick={() => updateStatus(connection, "accepted")}
            >
              {busyId === connection.id ? "Please wait..." : "Accept"}
            </button>

            <button
              type="button"
              disabled={busyId === connection.id}
              onClick={() => updateStatus(connection, "declined")}
            >
              Decline
            </button>
          </div>
        )}

        {activeTab === "sent" && (
          <button
            type="button"
            disabled={busyId === connection.id}
            onClick={() => updateStatus(connection, "withdrawn")}
            style={{ marginTop: 18 }}
          >
            {busyId === connection.id ? "Please wait..." : "Withdraw request"}
          </button>
        )}

        {activeTab === "accepted" && (
          <div style={{ marginTop: 18 }}>
            <Link href="/messages">Open messages</Link>
          </div>
        )}
      </article>
    );
  }

  return (
    <main className="page-wrap">
      <h1 className="page-title">Connections</h1>

      <p className="muted">
        Manage introductions and requests you&apos;ve sent or received.
      </p>

      {!loading && !userId && (
        <div className="empty-state" style={{ marginTop: 24 }}>
          Please <Link href="/login">sign in</Link> to view your connections.
        </div>
      )}

      {error && (
        <p role="alert" style={{ color: "#dc2626", marginTop: 16 }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: "#16834a", marginTop: 16 }}>
          {message}
        </p>
      )}

      {userId && (
        <>
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 24,
              borderBottom: "1px solid var(--border, #e5e7eb)",
              paddingBottom: 12,
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab("received")}
              aria-pressed={activeTab === "received"}
            >
              Received ({received.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("sent")}
              aria-pressed={activeTab === "sent"}
            >
              Sent ({sent.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("accepted")}
              aria-pressed={activeTab === "accepted"}
            >
              Accepted ({accepted.length})
            </button>
          </div>

          {loading ? (
            <p className="muted" style={{ marginTop: 24 }}>
              Loading your connections...
            </p>
          ) : visibleConnections.length === 0 ? (
            <div className="empty-state" style={{ marginTop: 24 }}>
              {activeTab === "received" &&
                "You don't have any incoming requests yet."}

              {activeTab === "sent" &&
                "You haven't sent any pending requests."}

              {activeTab === "accepted" &&
                "You don't have any accepted connections yet."}

              <p>
                <Link href="/discover">Explore opportunities</Link>
              </p>
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {visibleConnections.map(renderConnection)}
            </div>
          )}
        </>
      )}
    </main>
  );
}
