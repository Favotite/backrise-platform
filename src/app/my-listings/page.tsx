
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Listing = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  category: string;
  stage: string | null;
  location: string | null;
  published: boolean;
  promoted_until: string | null;
  created_at: string;
  updated_at: string;
};

type Filter = "all" | "published" | "drafts";

export default function MyListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [userId, setUserId] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadListings = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured. Check your environment variables.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setUserId("");
        setListings([]);
        setLoading(false);
        return;
      }

      setUserId(user.id);

      const { data, error: listingError } = await supabase
        .from("listings")
        .select(
          "id, kind, title, summary, category, stage, location, published, promoted_until, created_at, updated_at"
        )
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });

      if (listingError) throw listingError;

      setListings((data || []) as Listing[]);
    } catch (err) {
      console.error("My listings error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your listings. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  async function togglePublished(listing: Listing) {
    if (!supabase || !userId || busyId) return;

    const nextPublished = !listing.published;

    setBusyId(listing.id);
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase
      .from("listings")
      .update({
        published: nextPublished,
        updated_at: new Date().toISOString(),
      })
      .eq("id", listing.id)
      .eq("owner_id", userId)
      .select("id, published")
      .maybeSingle();

    if (updateError) {
      setError(updateError.message);
      setBusyId("");
      return;
    }

    if (!data) {
      setError("We couldn't update this listing. Please refresh and try again.");
      setBusyId("");
      await loadListings();
      return;
    }

    setListings((current) =>
      current.map((item) =>
        item.id === listing.id
          ? { ...item, published: data.published }
          : item
      )
    );

    setMessage(
      data.published
        ? "Your listing is now published."
        : "Your listing has been unpublished."
    );

    setBusyId("");
  }

  async function promoteListing(listing: Listing) {
    if (!listing.published || busyId) return;

    setBusyId(listing.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          purpose: "promotion",
          listing_id: listing.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to start your promotion payment."
        );
      }

      if (!data.authorization_url) {
        throw new Error("Paystack did not return a checkout link.");
      }

      window.location.href = data.authorization_url;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong starting your promotion."
      );
      setBusyId("");
    }
  }

  async function deleteListing(listing: Listing) {
    if (!supabase || !userId || busyId) return;

    const confirmed = window.confirm(
      `Delete "${listing.title}" permanently? This action cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(listing.id);
    setError("");
    setMessage("");

    const { data, error: deleteError } = await supabase
      .from("listings")
      .delete()
      .eq("id", listing.id)
      .eq("owner_id", userId)
      .select("id");

    if (deleteError) {
      setError(deleteError.message);
      setBusyId("");
      return;
    }

    if (!data || data.length === 0) {
      setError("We couldn't delete this listing. Please refresh and try again.");
      setBusyId("");
      await loadListings();
      return;
    }

    setListings((current) =>
      current.filter((item) => item.id !== listing.id)
    );

    setMessage("Listing deleted successfully.");
    setBusyId("");
  }

  const filteredListings = listings.filter((listing) => {
    if (filter === "published") return listing.published;
    if (filter === "drafts") return !listing.published;
    return true;
  });

  const publishedCount = listings.filter((item) => item.published).length;
  const draftCount = listings.length - publishedCount;

  function isPromoted(listing: Listing) {
    return (
      listing.published &&
      !!listing.promoted_until &&
      new Date(listing.promoted_until).getTime() > Date.now()
    );
  }

  return (
    <main className="page-wrap">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 className="page-title">My Listings</h1>
          <p className="muted">
            Manage the ideas and opportunities you&apos;ve shared on Backrise.
          </p>
        </div>

        <Link href="/post" className="button button-teal">
          Create a listing
        </Link>
      </div>

      {!loading && !userId && (
        <div className="empty-state" style={{ marginTop: 24 }}>
          <h2>Sign in to manage your listings</h2>
          <p className="muted">
            Your published ideas and opportunities will appear here.
          </p>
          <Link href="/login" className="button button-dark">
            Sign in
          </Link>
        </div>
      )}

      {userId && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 14,
              marginTop: 28,
            }}
          >
            <div className="panel">
              <p className="muted">Total listings</p>
              <h2 style={{ margin: 0 }}>{listings.length}</h2>
            </div>

            <div className="panel">
              <p className="muted">Published</p>
              <h2 style={{ margin: 0 }}>{publishedCount}</h2>
            </div>

            <div className="panel">
              <p className="muted">Unpublished</p>
              <h2 style={{ margin: 0 }}>{draftCount}</h2>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 28,
              borderBottom: "1px solid var(--border, #e5e7eb)",
              paddingBottom: 12,
            }}
          >
            {(
              [
                ["all", `All (${listings.length})`],
                ["published", `Published (${publishedCount})`],
                ["drafts", `Unpublished (${draftCount})`],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                style={{
                  border: "1px solid var(--border, #e5e7eb)",
                  borderRadius: 999,
                  padding: "9px 15px",
                  background:
                    filter === value
                      ? "var(--foreground, #111827)"
                      : "var(--card, #fff)",
                  color: filter === value ? "#fff" : "inherit",
                  cursor: "pointer",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      {error && (
        <div role="alert" style={{ color: "#dc2626", marginTop: 20 }}>
          {error}
          <button
            type="button"
            onClick={() => void loadListings()}
            style={{ marginLeft: 12 }}
          >
            Retry
          </button>
        </div>
      )}

      {message && (
        <p role="status" style={{ color: "#16834a", marginTop: 16 }}>
          {message}
        </p>
      )}

      {loading ? (
        <p className="muted" style={{ marginTop: 28 }}>
          Loading your listings...
        </p>
      ) : userId && filteredListings.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 28 }}>
          <h2>
            {filter === "all"
              ? "You haven't created a listing yet."
              : filter === "published"
                ? "No published listings."
                : "No unpublished listings."}
          </h2>
          <p className="muted">
            Share an idea or offer your expertise to the Backrise community.
          </p>
          <Link href="/post" className="button button-teal">
            Create your first listing
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
          {filteredListings.map((listing) => {
            const promoted = isPromoted(listing);

            return (
              <article
                key={listing.id}
                className="panel"
                style={{ display: "grid", gap: 16 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 14,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 280px" }}>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        marginBottom: 10,
                      }}
                    >
                      <span className="muted">
                        {listing.kind === "offer" ? "Supporter offer" : "Idea"}
                      </span>

                      <span
                        style={{
                          fontSize: 12,
                          borderRadius: 20,
                          padding: "4px 9px",
                          background: listing.published ? "#dcfce7" : "#f3f4f6",
                          color: listing.published ? "#166534" : "#374151",
                        }}
                      >
                        {listing.published ? "Published" : "Unpublished"}
                      </span>

                      {promoted && (
                        <span
                          style={{
                            fontSize: 12,
                            borderRadius: 20,
                            padding: "4px 9px",
                            background: "#fef3c7",
                            color: "#92400e",
                          }}
                        >
                          Promoted
                        </span>
                      )}

                      {listing.promoted_until && !promoted && (
                        <span className="muted" style={{ fontSize: 12 }}>
                          Promotion expired
                        </span>
                      )}
                    </div>

                    <h2 style={{ margin: "0 0 8px", fontSize: 21 }}>
                      {listing.title}
                    </h2>

                    <p className="muted" style={{ margin: "0 0 12px" }}>
                      {listing.summary}
                    </p>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        fontSize: 13,
                      }}
                    >
                      <span>{listing.category}</span>
                      {listing.stage && <span>· {listing.stage}</span>}
                      {listing.location && <span>· {listing.location}</span>}
                    </div>

                    <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                      Created {new Date(listing.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    flexWrap: "wrap",
                    borderTop: "1px solid var(--border, #e5e7eb)",
                    paddingTop: 16,
                  }}
                >
                  <Link
                    href={`/listing/${listing.id}`}
                    className="button button-dark"
                  >
                    View listing
                  </Link>

                  <Link href={`/listing/${listing.id}/edit`} className="button">
                    Edit listing
                  </Link>

                  {listing.published && (
                    <button
                      type="button"
                      className="button button-teal"
                      disabled={!!busyId}
                      onClick={() => void promoteListing(listing)}
                    >
                      {busyId === listing.id
                        ? "Connecting..."
                        : promoted
                          ? "Extend promotion · ₦500"
                          : "Promote for 7 days · ₦500"}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === listing.id || !!busyId}
                    onClick={() => void togglePublished(listing)}
                  >
                    {busyId === listing.id
                      ? "Please wait..."
                      : listing.published
                        ? "Unpublish"
                        : "Publish"}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === listing.id || !!busyId}
                    onClick={() => void deleteListing(listing)}
                    style={{ color: "#dc2626" }}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
