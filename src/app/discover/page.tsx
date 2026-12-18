
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const industries = [
  "All",
  "Agriculture",
  "Technology",
  "Education",
  "Energy",
  "Logistics",
  "Health",
  "Finance",
  "Real Estate",
  "Manufacturing",
  "Transportation",
  "Food & Beverage",
  "Fashion",
  "Media & Entertainment",
  "Retail",
  "Professional Services",
  "Design",
  "Other",
];

const stages = ["Idea stage", "Early stage", "Established"];

const supportOptions = [
  "Investment",
  "Co-founder",
  "Developer",
  "Mentorship",
  "Designer",
  "Marketer",
  "Operations partner",
  "Equipment",
  "Business partnership",
  "Technical expertise",
  "Marketing",
  "Other",
];

const locations = [
  "Oyo State",
  "Lagos",
  "Abuja",
  "Anywhere in Nigeria",
];

type ListingRow = {
  id: string;
  owner_id: string;
  kind: string;
  title: string;
  summary: string;
  category: string;
  stage: string | null;
  location: string | null;
  support_needed: string[] | null;
  promoted_until: string | null;
  published: boolean;
  full_access: boolean;
};

type DiscoverListing = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  category: string;
  stage: string;
  location: string;
  needs: string[];
  owner: string;
  verified: boolean;
  promoted: boolean;
  full_access: boolean;
};

function normalise(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function getNeeds(value: ListingRow["support_needed"]): string[] {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === "string")
    : [];
}

export default function Discover() {
  const [listings, setListings] = useState<DiscoverListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState("All");
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [selectedSupport, setSelectedSupport] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [verified, setVerified] = useState(false);
  const [tab, setTab] = useState<"idea" | "offer">("idea");

  const recordedImpressions = useRef<Set<string>>(new Set());

  async function loadListings() {
    const client = supabase;

    if (!client) {
      setLoadError("The database connection is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError("");

    try {
      const { data, error } = await client.rpc(
        "get_discover_listings"
      );

      if (error) {
        console.error("Discover listings error:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });

        setLoadError(
          error.message ||
            "We couldn't load opportunities right now. Please try again."
        );
        return;
      }

      const rows = (data || []) as ListingRow[];

      if (rows.length === 0) {
        setListings([]);
        return;
      }

      const ownerIds = [
        ...new Set(rows.map((item) => item.owner_id)),
      ];

      const { data: profileData, error: profileError } = await client
        .from("profiles")
        .select("id, full_name")
        .in("id", ownerIds);

      if (profileError) {
        console.error("Discover profiles error:", {
          message: profileError.message,
          code: profileError.code,
          details: profileError.details,
          hint: profileError.hint,
        });
      }

      const profileMap = new Map<string, string>();

      (profileData || []).forEach((profile) => {
        profileMap.set(
          profile.id,
          profile.full_name?.trim() || "Backrise member"
        );
      });

      const verificationResults = await Promise.all(
        ownerIds.map(async (ownerId) => {
          const { data: isVerified, error: verificationError } =
            await client.rpc("is_user_verified", {
              target_user_id: ownerId,
            });

          if (verificationError) {
            console.error("Verification lookup error:", {
              ownerId,
              message: verificationError.message,
              code: verificationError.code,
              details: verificationError.details,
              hint: verificationError.hint,
            });
          }

          return [
            ownerId,
            !verificationError && isVerified === true,
          ] as const;
        })
      );

      const verificationMap = new Map<string, boolean>(
        verificationResults
      );

      const mappedListings: DiscoverListing[] = rows.map((item) => ({
        id: item.id,
        kind: item.kind,
        title: item.title,
        summary: item.summary,
        category: item.category,
        stage: item.stage || "Not specified",
        location: item.location || "Location not specified",
        needs: getNeeds(item.support_needed),
        owner: profileMap.get(item.owner_id) || "Backrise member",
        verified: verificationMap.get(item.owner_id) || false,
        promoted:
          !!item.promoted_until &&
          new Date(item.promoted_until).getTime() > Date.now(),
        full_access: item.full_access === true,
      }));

      setListings(mappedListings);
    } catch (error) {
      console.error("Unexpected Discover error:", error);

      setLoadError(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while loading opportunities."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadListings();
  }, []);

  // Record an impression when at least 50% of a listing card is visible.
  useEffect(() => {
    if (!supabase) return;

    // Explicitly narrow the nullable Supabase client for nested functions.
    const client = supabase as NonNullable<typeof supabase>;

    if (listings.length === 0) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;

    async function observeListings() {
      const {
        data: { user },
        error,
      } = await client.auth.getUser();

      if (cancelled || error || !user) return;

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting || entry.intersectionRatio < 0.5) {
              return;
            }

            const element = entry.target as HTMLElement;
            const listingId = element.dataset.impressionListingId;

            if (
              !listingId ||
              recordedImpressions.current.has(listingId)
            ) {
              return;
            }

            recordedImpressions.current.add(listingId);

            void client
              .rpc("record_listing_impression", {
                p_listing_id: listingId,
              })
              .then(({ error: impressionError }) => {
                if (impressionError) {
                  recordedImpressions.current.delete(listingId);

                  console.error(
                    "Impression recording error:",
                    impressionError
                  );
                }
              });

            observer?.unobserve(element);
          });
        },
        { threshold: 0.5 }
      );

      document
        .querySelectorAll<HTMLElement>("[data-impression-listing-id]")
        .forEach((element) => observer?.observe(element));
    }

    void observeListings();

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [listings]);

  function toggleSelection(
    value: string,
    current: string[],
    update: (values: string[]) => void
  ) {
    update(
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  }

  function clearFilters() {
    setQ("");
    setIndustry("All");
    setSelectedStages([]);
    setSelectedSupport([]);
    setSelectedLocations([]);
    setVerified(false);
  }

  const results = useMemo(() => {
    return listings.filter((listing) => {
      if (listing.kind !== tab) return false;

      const searchText = [
        listing.title,
        listing.summary,
        listing.category,
        listing.owner,
        listing.location,
        listing.stage,
        ...listing.needs,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !q.trim() ||
        searchText.includes(q.trim().toLowerCase());

      const matchesIndustry =
        industry === "All" ||
        normalise(listing.category) === normalise(industry);

      const matchesStage =
        tab === "offer" ||
        selectedStages.length === 0 ||
        selectedStages.some(
          (item) => normalise(item) === normalise(listing.stage)
        );

      const matchesSupport =
        selectedSupport.length === 0 ||
        selectedSupport.some((item) =>
          listing.needs.some(
            (need) => normalise(need) === normalise(item)
          )
        );

      const matchesLocation =
        selectedLocations.length === 0 ||
        (selectedLocations.includes("Anywhere in Nigeria") &&
          normalise(listing.location) !== "location not specified") ||
        selectedLocations.some(
          (item) => normalise(item) === normalise(listing.location)
        );

      const matchesVerified = !verified || listing.verified;

      return (
        matchesSearch &&
        matchesIndustry &&
        matchesStage &&
        matchesSupport &&
        matchesLocation &&
        matchesVerified
      );
    });
  }, [
    listings,
    tab,
    q,
    industry,
    selectedStages,
    selectedSupport,
    selectedLocations,
    verified,
  ]);

  const ideaCount = listings.filter(
    (listing) => listing.kind === "idea"
  ).length;

  const offerCount = listings.filter(
    (listing) => listing.kind === "offer"
  ).length;

  const promotedCount = results.filter(
    (listing) => listing.promoted
  ).length;

  const activeFilters =
    industry !== "All" ||
    selectedStages.length > 0 ||
    selectedSupport.length > 0 ||
    selectedLocations.length > 0 ||
    verified ||
    q.trim() !== "";

  const isOfferTab = tab === "offer";

  return (
    <div className="page-wrap">
      <h1 className="page-title">Discover</h1>

      <p className="muted">
        Find promising ideas, investors, supporters and potential partners.
      </p>

      <div className="discover-layout" style={{ marginTop: 28 }}>
        <aside className="filters">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 18,
            }}
          >
            <h3>Filters</h3>

            {activeFilters && (
              <button
                type="button"
                className="button button-outline"
                onClick={clearFilters}
              >
                Clear all
              </button>
            )}
          </div>

          <div className="filter-group">
            <h4>Industry</h4>

            <select
              className="field"
              value={industry}
              onChange={(event) => setIndustry(event.target.value)}
            >
              {industries.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {!isOfferTab && (
            <div className="filter-group">
              <h4>Business stage</h4>

              {stages.map((item) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={selectedStages.includes(item)}
                    onChange={() =>
                      toggleSelection(
                        item,
                        selectedStages,
                        setSelectedStages
                      )
                    }
                  />{" "}
                  {item}
                </label>
              ))}
            </div>
          )}

          <div className="filter-group">
            <h4>{isOfferTab ? "Support offered" : "Support needed"}</h4>

            {supportOptions.map((item) => (
              <label key={item}>
                <input
                  type="checkbox"
                  checked={selectedSupport.includes(item)}
                  onChange={() =>
                    toggleSelection(
                      item,
                      selectedSupport,
                      setSelectedSupport
                    )
                  }
                />{" "}
                {item}
              </label>
            ))}
          </div>

          <div className="filter-group">
            <h4>Location</h4>

            {locations.map((item) => (
              <label key={item}>
                <input
                  type="checkbox"
                  checked={selectedLocations.includes(item)}
                  onChange={() =>
                    toggleSelection(
                      item,
                      selectedLocations,
                      setSelectedLocations
                    )
                  }
                />{" "}
                {item}
              </label>
            ))}
          </div>

          <div className="filter-group">
            <label>
              <input
                type="checkbox"
                checked={verified}
                onChange={(event) => setVerified(event.target.checked)}
              />{" "}
              Verified members only
            </label>
          </div>
        </aside>

        <section>
          <div className="tabs">
            <button
              type="button"
              className={`button ${
                tab === "idea" ? "button-dark" : "button-outline"
              }`}
              onClick={() => setTab("idea")}
            >
              Ideas seeking support ({ideaCount})
            </button>

            <button
              type="button"
              className={`button ${
                tab === "offer" ? "button-dark" : "button-outline"
              }`}
              onClick={() => setTab("offer")}
            >
              Investors and supporters ({offerCount})
            </button>
          </div>

          <div className="search-row">
            <input
              className="field"
              type="search"
              placeholder={
                isOfferTab
                  ? "Search investors, skills, support or locations..."
                  : "Search ideas, industries, skills or locations..."
              }
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />

            <span className="tag">{results.length} results</span>
          </div>

          {promotedCount > 0 && !loading && !loadError && (
            <p className="muted" style={{ margin: "0 0 16px" }}>
              {promotedCount} promoted{" "}
              {promotedCount === 1 ? "listing" : "listings"} in these results.
            </p>
          )}

          <p className="muted" style={{ fontSize: 12, marginBottom: 18 }}>
            Promoted listings receive priority placement. Promotion increases
            visibility but does not guarantee views, funding or investment.
          </p>

          {loading ? (
            <div className="empty-state">
              <p>Loading opportunities...</p>
            </div>
          ) : loadError ? (
            <div className="empty-state">
              <h3>Unable to load opportunities</h3>
              <p>{loadError}</p>

              <button
                type="button"
                className="button button-outline"
                onClick={() => void loadListings()}
              >
                Try again
              </button>
            </div>
          ) : results.length > 0 ? (
            <div className="listing-grid">
              {results.map((listing, index) => (
                <article
                  className={`listing-card ${
                    listing.promoted ? "promoted-listing" : ""
                  }`}
                  key={listing.id}
                  data-impression-listing-id={listing.id}
                >
                  <div
                    className={`listing-visual ${
                      listing.promoted
                        ? "promoted-visual"
                        : index % 3 === 1
                          ? "violet"
                          : index % 3 === 2
                            ? "yellow"
                            : ""
                    }`}
                  />

                  <div className="listing-content">
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 10,
                      }}
                    >
                      <span className="tag">
                        {isOfferTab
                          ? "Support offer"
                          : "Idea seeking support"}
                      </span>

                      {listing.promoted && (
                        <span
                          className="tag promoted"
                          aria-label="Paid promoted listing"
                        >
                          ✦ Promoted
                        </span>
                      )}
                    </div>

                    <h3>{listing.title}</h3>

                    <p>{listing.summary}</p>

                    {!listing.full_access && (
                      <p className="muted">
                        You&apos;re viewing a public preview. Verify your
                        identity and request access to unlock protected
                        opportunity details.
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        margin: "12px 0",
                      }}
                    >
                      {listing.stage !== "Not specified" && !isOfferTab && (
                        <span className="tag">{listing.stage}</span>
                      )}

                      <span className="tag">{listing.category}</span>
                      <span className="tag">{listing.location}</span>
                    </div>

                    {listing.needs.length > 0 && (
                      <div style={{ margin: "12px 0" }}>
                        <small className="muted">
                          {isOfferTab ? "Offering" : "Looking for"}
                        </small>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            marginTop: 8,
                          }}
                        >
                          {listing.needs.map((need) => (
                            <span className="tag" key={need}>
                              {need}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="owner-row">
                      <span>
                        {listing.owner}
                        <br />
                        <small className="verified">
                          {listing.verified
                            ? "✓ Verified"
                            : "Not verified"}
                        </small>
                      </span>

                      <Link
                        className="button button-outline"
                        href={`/listing/${listing.id}`}
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>
                {isOfferTab
                  ? listings.some((listing) => listing.kind === "offer")
                    ? "No matching offers"
                    : "No investor or supporter offers yet"
                  : listings.some((listing) => listing.kind === "idea")
                    ? "No matching ideas"
                    : "No published ideas yet"}
              </h3>

              <p>
                {activeFilters
                  ? "Try changing your search or removing some filters."
                  : isOfferTab
                    ? "Members who have capital, skills or other support to offer will appear here."
                    : "New published ideas will appear here when members share them."}
              </p>

              {activeFilters && (
                <button
                  type="button"
                  className="button button-outline"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}

              {!activeFilters && (
                <Link
                  className="button button-outline"
                  href={isOfferTab ? "/post?type=offer" : "/post"}
                >
                  {isOfferTab ? "Create a support offer" : "Publish an idea"}
                </Link>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
