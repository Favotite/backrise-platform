
import Link from "next/link";
import { notFound } from "next/navigation";
import ConnectionRequestForm from "./ConnectionRequestForm";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

type ListingRow = {
  id: string;
  owner_id: string;
  kind: string;
  title: string;
  summary: string;
  category: string;
  stage: string | null;
  location: string | null;
  support_needed: string[] | string | null;
  published: boolean;
  full_access: boolean;
};

type ProtectedDetails = {
  protected_description: string | null;
  funding_target: number | null;
  funding_currency: string | null;
  business_model: string | null;
  traction: string | null;
  additional_information: string | null;
};

type PrivateDetails = {
  private_description: string | null;
  document_paths: string[] | null;
};

function getNeeds(value: ListingRow["support_needed"]): string[] {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === "string");
  }

  if (typeof value === "string" && value.trim()) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }

  return [];
}

export default async function Listing({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let supabase;

  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    console.error("Supabase client error:", error);

    return (
      <div className="page-wrap">
        <div className="empty-state">
          <h2>Unable to load this opportunity</h2>
          <p className="muted">The database connection is not configured.</p>
        </div>
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase.rpc("get_listing_details", {
    p_listing_id: id,
  });

  if (error) {
    console.error("Listing retrieval error:", error);

    return (
      <div className="page-wrap">
        <div className="empty-state">
          <h2>Unable to load this opportunity</h2>
          <p className="muted">
            Something went wrong while loading this listing. Please try again.
          </p>
          <Link className="button button-outline" href="/discover">
            Back to Discover
          </Link>
        </div>
      </div>
    );
  }

  const item = (Array.isArray(data) ? data[0] : data) as ListingRow | null;

  if (!item) notFound();

  const isOwner = Boolean(user && user.id === item.owner_id);
  const hasFullAccess = isOwner || item.full_access === true;
  const isOffer = item.kind === "offer";

  if (user && !isOwner) {
    const { error: viewError } = await supabase.rpc("record_listing_view", {
      p_listing_id: item.id,
    });

    if (viewError) {
      console.error("Listing view recording error:", viewError);
    }
  }

  let totalViews = 0;
  let totalImpressions = 0;

  // Analytics are queried only for the listing owner.
  if (isOwner) {
    const [
      { count: viewCount, error: countError },
      { count: impressionCount, error: impressionCountError },
    ] = await Promise.all([
      supabase
        .from("listing_views")
        .select("id", { count: "exact", head: true })
        .eq("listing_id", item.id),

      supabase
        .from("listing_impressions")
        .select("id", { count: "exact", head: true })
        .eq("listing_id", item.id),
    ]);

    if (countError) {
      console.error("Listing view count error:", countError);
    } else {
      totalViews = viewCount ?? 0;
    }

    if (impressionCountError) {
      console.error(
        "Listing impression count error:",
        impressionCountError
      );
    } else {
      totalImpressions = impressionCount ?? 0;
    }
  }

  const [{ data: profile }, { data: verificationStatus }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", item.owner_id)
        .maybeSingle(),

      supabase.rpc("is_user_verified", {
        target_user_id: item.owner_id,
      }),
    ]);

  const owner = profile?.full_name?.trim() || "Backrise member";
  const ownerIsVerified = verificationStatus === true;
  const needs = hasFullAccess ? getNeeds(item.support_needed) : [];

  let protectedDetails: ProtectedDetails | null = null;
  let privateDetails: PrivateDetails | null = null;

  if (hasFullAccess) {
    const { data: protectedData, error: protectedError } = await supabase
      .from("listing_protected_details")
      .select(
        "protected_description, funding_target, funding_currency, business_model, traction, additional_information"
      )
      .eq("listing_id", item.id)
      .maybeSingle();

    if (protectedError) {
      console.error("Protected details error:", protectedError);
    } else {
      protectedDetails = protectedData as ProtectedDetails | null;
    }
  }

  // Level 3 is reserved for the listing owner in this version.
  if (isOwner) {
    const { data: privateData, error: privateError } = await supabase
      .from("listing_private_details")
      .select("private_description, document_paths")
      .eq("listing_id", item.id)
      .maybeSingle();

    if (privateError) {
      console.error("Private details error:", privateError);
    } else {
      privateDetails = privateData as PrivateDetails | null;
    }
  }

  return (
    <div className="page-wrap">
      <div className="detail-layout">
        <section>
          <div
            className="listing-visual"
            style={{ height: 190, borderRadius: 10 }}
          />

          <div style={{ marginTop: 18 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span className="tag">
                {isOffer ? "Support offer" : "Idea seeking support"}
              </span>
              <span className="tag">{item.category}</span>
              {item.stage && !isOffer && (
                <span className="tag">{item.stage}</span>
              )}
              <span className="tag">
                {item.location || "Location not specified"}
              </span>
            </div>

            <h1 className="page-title" style={{ marginTop: 12 }}>
              {item.title}
            </h1>

            <b>
              {owner} ·{" "}
              <span className="verified">
                {ownerIsVerified ? "✓ Verified" : "Not verified"}
              </span>
            </b>

            {isOwner && (
              <p className="muted" style={{ marginTop: 8 }}>
                This is your listing. You have full access to your own details.
              </p>
            )}
          </div>

          <article className="panel" style={{ marginTop: 20 }}>
            <h3>{hasFullAccess ? "Full description" : "Public preview"}</h3>
            <p>{item.summary}</p>

            {hasFullAccess ? (
              <>
                <h4>{isOffer ? "What I can offer" : "What I need"}</h4>

                {needs.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {needs.map((need) => (
                      <span className="tag" key={need}>
                        {need}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="muted">
                    {isOffer
                      ? "No specific support offers listed."
                      : "No specific support requirements listed."}
                  </p>
                )}
              </>
            ) : (
              <div className="notice" style={{ marginTop: 16 }}>
                <b>Some details are protected.</b>
                <p className="muted">
                  Protected information is available to verified members after
                  the listing owner accepts their connection request.
                </p>

                {!user && (
                  <>
                    <p className="muted">
                      Creating an account and signing in are free. Identity
                      verification is required only for verified-member
                      privileges.
                    </p>
                    <Link
                      href="/login"
                      className="button button-outline"
                      style={{ marginTop: 12 }}
                    >
                      Sign in or create an account
                    </Link>
                  </>
                )}

                {user && (
                  <p className="muted">
                    Send a connection request to seek approved access.
                  </p>
                )}
              </div>
            )}
          </article>

          <article className="panel">
            <h3>Protected details · Level 2</h3>

            {hasFullAccess ? (
              protectedDetails ? (
                <>
                  {protectedDetails.protected_description && (
                    <>
                      <h4>Additional information</h4>
                      <p>{protectedDetails.protected_description}</p>
                    </>
                  )}

                  {protectedDetails.funding_target !== null && (
                    <p>
                      <b>
                        {isOffer
                          ? "Investment amount available:"
                          : "Funding target:"}
                      </b>{" "}
                      {protectedDetails.funding_currency || "NGN"}{" "}
                      {Number(protectedDetails.funding_target).toLocaleString()}
                    </p>
                  )}

                  {protectedDetails.business_model && (
                    <>
                      <h4>{isOffer ? "How I can help" : "Business model"}</h4>
                      <p>{protectedDetails.business_model}</p>
                    </>
                  )}

                  {protectedDetails.traction && (
                    <>
                      <h4>
                        {isOffer
                          ? "Relevant experience and credentials"
                          : "Progress and traction"}
                      </h4>
                      <p>{protectedDetails.traction}</p>
                    </>
                  )}

                  {protectedDetails.additional_information && (
                    <>
                      <h4>Additional information</h4>
                      <p>{protectedDetails.additional_information}</p>
                    </>
                  )}

                  {!protectedDetails.protected_description &&
                    protectedDetails.funding_target === null &&
                    !protectedDetails.business_model &&
                    !protectedDetails.traction &&
                    !protectedDetails.additional_information && (
                      <p className="muted">
                        No additional protected information has been added.
                      </p>
                    )}
                </>
              ) : (
                <p className="muted">
                  You have access, but no additional protected details have
                  been saved.
                </p>
              )
            ) : (
              <p className="muted">
                Additional plans, financial details and experience information
                are available after the owner approves your connection request
                and you meet the verification requirements.
              </p>
            )}
          </article>

          <article className="panel">
            <h3>Private details · Level 3</h3>

            {isOwner ? (
              privateDetails ? (
                <>
                  {privateDetails.private_description && (
                    <p>{privateDetails.private_description}</p>
                  )}

                  {privateDetails.document_paths &&
                    privateDetails.document_paths.length > 0 && (
                      <p className="muted">
                        {privateDetails.document_paths.length} private document
                        path(s) saved.
                      </p>
                    )}

                  {!privateDetails.private_description &&
                    (!privateDetails.document_paths ||
                      privateDetails.document_paths.length === 0) && (
                      <p className="muted">
                        No private details have been added yet.
                      </p>
                    )}
                </>
              ) : (
                <p className="muted">
                  No private details have been added yet.
                </p>
              )
            ) : (
              <p className="muted">
                Private plans and documents are reserved for the listing owner.
                They are not visible to other members in this version.
              </p>
            )}
          </article>
        </section>

        <aside>
          {isOwner && (
            <article className="panel">
              <h3>Listing performance</h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                  marginTop: 16,
                }}
              >
                <div>
                  <p
                    style={{
                      fontSize: 30,
                      fontWeight: 700,
                      margin: "0 0 4px",
                    }}
                  >
                    {totalImpressions.toLocaleString()}
                  </p>
                  <p className="muted">Impressions</p>
                </div>

                <div>
                  <p
                    style={{
                      fontSize: 30,
                      fontWeight: 700,
                      margin: "0 0 4px",
                    }}
                  >
                    {totalViews.toLocaleString()}
                  </p>
                  <p className="muted">Views</p>
                </div>
              </div>

              <div
                style={{
                  borderTop: "1px solid var(--border, #e5e7eb)",
                  marginTop: 14,
                  paddingTop: 12,
                }}
              >
                <small className="muted">
                  Impressions count when your listing card is seen in Discover.
                  Views count when someone opens the listing. Both count
                  signed-in visitors, exclude your own activity and record the
                  same visitor once per listing every 24 hours.
                </small>
              </div>

              <Link
                href={`/listing/${item.id}/edit`}
                className="button button-outline"
                style={{ marginTop: 14 }}
              >
                Edit listing
              </Link>
            </article>
          )}

          <article className="panel">
            <h3>{isOwner ? "Your listing" : "Request a connection"}</h3>

            {isOwner ? (
              <p className="muted">
                You own this listing. You can manage it from your account.
              </p>
            ) : (
              <ConnectionRequestForm
                listingId={item.id}
                ownerId={item.owner_id}
              />
            )}

            <small className="muted">
              A connection request does not guarantee funding or investment.
            </small>
          </article>

          <div className="notice">
            <b>Stay safe.</b> A verified badge confirms identity only. It does
            not guarantee honesty, financial capacity or investment returns.
            Always do your own due diligence.
          </div>
        </aside>
      </div>
    </div>
  );
}
