
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const industries = [
  "All",
  "Agriculture",
  "Technology",
  "Education",
  "Energy",
  "Logistics",
  "Food",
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
  stage: string;
  location: string | null;
  support_needed: string[] | null;
  promoted_until: string | null;
  published: boolean;
  full_access: boolean;
};

type DiscoverListing = {
  id: string;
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
  const [tab, setTab] = useState("Ideas seeking support");

  async function loadListings() {
    if (!supabase) {
      setLoadError("The database connection is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError("");

    try {
      const { data, error } = await supabase.rpc(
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
        setLoading(false);
        return;
      }

      const rows = (data || []) as ListingRow[];

      if (rows.length === 0) {
        setListings([]);
        setLoading(false);
        return;
      }

      const ownerIds = [
        ...new Set(rows.map((item) => item.owner_id)),
      ];

      const { data: profileData, error: profileError } = await supabase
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
            await supabase!.rpc("is_user_verified", {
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
        title: item.title,
        summary: item.summary,
        category: item.category,
        stage: item.stage,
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
      setLoading(false);
    } catch (error) {
      console.error("Unexpected Discover error:", error);

      setLoadError(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while loading opportunities."
      );

      setLoading(false);
    }
  }

  useEffect(() => {
    void loadListings();
  }, []);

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
    q,
    industry,
    selectedStages,
    selectedSupport,
    selectedLocations,
    verified,
  ]);

  const activeFilters =
    industry !== "All" ||
    selectedStages.length > 0 ||
    selectedSupport.length > 0 ||
    selectedLocations.length > 0 ||
    verified ||
    q.trim() !== "";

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

          <div className="filter-group">
            <h4>Business stage</h4>

            {stages.map((item) => (
              <label key={item}>
                <input
                  type="checkbox"
                  checked={selectedStages.includes(item)}
                  onChange={() =>
                    toggleSelection(item, selectedStages, setSelectedStages)
                  }
                />{" "}
                {item}
              </label>
            ))}
          </div>

          <div className="filter-group">
            <h4>Support needed</h4>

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
                tab === "Ideas seeking support"
                  ? "button-dark"
                  : "button-outline"
              }`}
              onClick={() => setTab("Ideas seeking support")}
            >
              Ideas seeking support
            </button>

            <button
              type="button"
              className={`button ${
                tab === "Investors and supporters"
                  ? "button-dark"
                  : "button-outline"
              }`}
              onClick={() => setTab("Investors and supporters")}
            >
              Investors and supporters
            </button>
          </div>

          <div className="search-row">
            <input
              className="field"
              type="search"
              placeholder="Search ideas, industries, skills or locations..."
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />

            <span className="tag">
              {tab === "Ideas seeking support"
                ? `${results.length} results`
                : "Coming soon"}
            </span>
          </div>

          {tab === "Ideas seeking support" ? (
            <>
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
                    <article className="listing-card" key={listing.id}>
                      <div
                        className={`listing-visual ${
                          index % 3 === 1
                            ? "violet"
                            : index % 3 === 2
                              ? "yellow"
                              : ""
                        }`}
                      />

                      <div className="listing-content">
                        {listing.promoted && (
                          <span className="tag promoted">
                            Promoted
                          </span>
                        )}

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
                          <span className="tag">{listing.stage}</span>
                          <span className="tag">{listing.category}</span>
                          <span className="tag">{listing.location}</span>
                        </div>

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
                    {listings.length === 0
                      ? "No published ideas yet"
                      : "No matching opportunities"}
                  </h3>

                  <p>
                    {listings.length === 0
                      ? "New published opportunities will appear here."
                      : "Try changing your search or removing some filters."}
                  </p>

                  {listings.length > 0 && (
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <h3>Discover investors and supporters</h3>

              <p>
                Investor and supporter profiles will appear here when member
                profiles and offers are connected to the database.
              </p>

              <Link
                className="button button-outline"
                href="/post?type=offer"
              >
                Create an offer
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
