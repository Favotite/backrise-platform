
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const industries = [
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

const supportOptions = [
  "Investment",
  "Co-founder",
  "Developer",
  "Mentorship",
  "Marketing",
  "Business partnership",
  "Technical expertise",
  "Equipment",
  "Other",
];

type Listing = {
  id: string;
  owner_id: string;
  kind: string;
  title: string;
  summary: string;
  category: string;
  stage: string | null;
  location: string | null;
  support_needed: string[] | null;
};

type ProtectedDetails = {
  id: string;
  protected_description: string | null;
  funding_target: number | null;
  funding_currency: string | null;
  business_model: string | null;
  traction: string | null;
};

type PrivateDetails = {
  id: string;
  private_description: string | null;
};

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const listingId = params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  const [offer, setOffer] = useState(false);

  const [title, setTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [customIndustry, setCustomIndustry] = useState("");
  const [stage, setStage] = useState("Idea stage");
  const [summary, setSummary] = useState("");

  const [support, setSupport] = useState<string[]>([]);
  const [customSupport, setCustomSupport] = useState("");

  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [country, setCountry] = useState("");

  const [protectedDescription, setProtectedDescription] = useState("");
  const [fundingTarget, setFundingTarget] = useState("");
  const [fundingCurrency, setFundingCurrency] = useState("NGN");
  const [businessModel, setBusinessModel] = useState("");
  const [traction, setTraction] = useState("");

  const [privateDescription, setPrivateDescription] = useState("");

  const [protectedRowId, setProtectedRowId] = useState("");
  const [privateRowId, setPrivateRowId] = useState("");

  const loadListing = useCallback(async () => {
    if (!supabase) {
      setMessage("Supabase is not configured. Check your environment variables.");
      setLoading(false);
      return;
    }

    if (!listingId) {
      setMessage("The listing ID is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: listing, error: listingError } = await supabase
        .from("listings")
        .select(
          "id, owner_id, kind, title, summary, category, stage, location, support_needed"
        )
        .eq("id", listingId)
        .eq("owner_id", user.id)
        .maybeSingle();

      if (listingError) throw listingError;

      if (!listing) {
        setIsOwner(false);
        setMessage("This listing could not be found or you do not own it.");
        return;
      }

      const currentListing = listing as Listing;

      setIsOwner(true);
      setOffer(currentListing.kind === "offer");
      setTitle(currentListing.title || "");
      setSummary(currentListing.summary || "");
      setStage(currentListing.stage || "Idea stage");

      const category = currentListing.category || "";

      if (industries.includes(category)) {
        setIndustry(category);
        setCustomIndustry("");
      } else {
        setIndustry("Other");
        setCustomIndustry(category);
      }

      const savedSupport = currentListing.support_needed || [];
      const standardSupport = savedSupport.filter((item) =>
        supportOptions.includes(item)
      );
      const otherSupport = savedSupport.filter(
        (item) => !supportOptions.includes(item)
      );

      setSupport([
        ...standardSupport,
        ...(otherSupport.length > 0 ? ["Other"] : []),
      ]);
      setCustomSupport(otherSupport.join(", "));

      // Restore location fields.
      const locationParts = (currentListing.location || "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      if (locationParts.length >= 3) {
        setCity(locationParts.slice(0, -2).join(", "));
        setRegion(locationParts[locationParts.length - 2]);
        setCountry(locationParts[locationParts.length - 1]);
      } else if (locationParts.length === 2) {
        setCity(locationParts[0]);
        setRegion("");
        setCountry(locationParts[1]);
      } else if (locationParts.length === 1) {
        setCity("");
        setRegion("");
        setCountry(locationParts[0]);
      }

      // Load protected and private information separately.
      const [
        { data: protectedDetails, error: protectedError },
        { data: privateDetails, error: privateError },
      ] = await Promise.all([
        supabase
          .from("listing_protected_details")
          .select(
            "id, protected_description, funding_target, funding_currency, business_model, traction"
          )
          .eq("listing_id", listingId)
          .maybeSingle(),
        supabase
          .from("listing_private_details")
          .select("id, private_description")
          .eq("listing_id", listingId)
          .maybeSingle(),
      ]);

      if (protectedError) throw protectedError;
      if (privateError) throw privateError;

      if (protectedDetails) {
        const details = protectedDetails as ProtectedDetails;

        setProtectedRowId(details.id);
        setProtectedDescription(details.protected_description || "");
        setFundingTarget(
          details.funding_target !== null
            ? String(details.funding_target)
            : ""
        );
        setFundingCurrency(details.funding_currency || "NGN");
        setBusinessModel(details.business_model || "");
        setTraction(details.traction || "");
      }

      if (privateDetails) {
        const details = privateDetails as PrivateDetails;

        setPrivateRowId(details.id);
        setPrivateDescription(details.private_description || "");
      }
    } catch (error) {
      console.error("Load listing error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load this listing."
      );
    } finally {
      setLoading(false);
    }
  }, [listingId, router]);

  useEffect(() => {
    void loadListing();
  }, [loadListing]);

  function toggleSupport(value: string) {
    setSupport((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !isOwner || saving) return;

    const finalCategory =
      industry === "Other" ? customIndustry.trim() : industry;

    if (!finalCategory) {
      setMessage("Please select or enter an industry.");
      return;
    }

    if (!country.trim()) {
      setMessage("Please enter your country.");
      return;
    }

    if (fundingTarget && Number(fundingTarget) < 0) {
      setMessage("Funding target cannot be negative.");
      return;
    }

    if (fundingTarget && !Number.isFinite(Number(fundingTarget))) {
      setMessage("Please enter a valid funding target.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const cleanTitle = title.trim().replace(/\s+/g, " ");

      const location = [city.trim(), region.trim(), country.trim()]
        .filter(Boolean)
        .join(", ");

      const supportNeeded = [
        ...support.filter((item) => item !== "Other"),
        ...(support.includes("Other") && customSupport.trim()
          ? [customSupport.trim()]
          : []),
      ];

      // 1. Update public listing information.
      const { data: updatedListing, error: listingError } = await supabase
        .from("listings")
        .update({
          title: cleanTitle,
          summary: summary.trim(),
          category: finalCategory,
          stage,
          location,
          support_needed: supportNeeded,
          updated_at: new Date().toISOString(),
        })
        .eq("id", listingId)
        .eq("owner_id", user.id)
        .select("id")
        .maybeSingle();

      if (listingError) throw listingError;

      if (!updatedListing) {
        throw new Error("The listing could not be updated. Please try again.");
      }

      // 2. Update or create protected information.
      const protectedValues = {
        protected_description: protectedDescription.trim() || null,
        funding_target: fundingTarget ? Number(fundingTarget) : null,
        funding_currency: fundingCurrency,
        business_model: businessModel.trim() || null,
        traction: traction.trim() || null,
      };

      const hasProtectedDetails = Boolean(
        protectedDescription.trim() ||
          fundingTarget ||
          businessModel.trim() ||
          traction.trim()
      );

      if (protectedRowId) {
        const { error } = await supabase
          .from("listing_protected_details")
          .update(protectedValues)
          .eq("id", protectedRowId)
          .eq("listing_id", listingId);

        if (error) {
          throw new Error(
            "Public information was saved, but protected information could not be updated: " +
              error.message
          );
        }
      } else if (hasProtectedDetails) {
        const { data, error } = await supabase
          .from("listing_protected_details")
          .insert({
            listing_id: listingId,
            ...protectedValues,
          })
          .select("id")
          .single();

        if (error) {
          throw new Error(
            "Public information was saved, but protected information could not be created: " +
              error.message
          );
        }

        setProtectedRowId(data.id);
      }

      // 3. Update or create private information.
      // Existing document_paths are deliberately left untouched.
      if (privateRowId) {
        const { error } = await supabase
          .from("listing_private_details")
          .update({
            private_description: privateDescription.trim() || null,
          })
          .eq("id", privateRowId)
          .eq("listing_id", listingId);

        if (error) {
          throw new Error(
            "Public information was saved, but private information could not be updated: " +
              error.message
          );
        }
      } else if (privateDescription.trim()) {
        const { data, error } = await supabase
          .from("listing_private_details")
          .insert({
            listing_id: listingId,
            private_description: privateDescription.trim(),
            document_paths: [],
          })
          .select("id")
          .single();

        if (error) {
          throw new Error(
            "Public information was saved, but private information could not be created: " +
              error.message
          );
        }

        setPrivateRowId(data.id);
      }

      setMessage("Your listing has been updated successfully.");

      router.push("/my-listings");
      router.refresh();
    } catch (error) {
      console.error("Edit listing error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving your changes."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="page-wrap">
        <p className="muted">Loading your listing...</p>
      </main>
    );
  }

  if (!isOwner) {
    return (
      <main className="page-wrap">
        <div className="empty-state">
          <h1 className="page-title">Unable to edit listing</h1>
          <p className="muted" role="alert">
            {message || "This listing is unavailable or you do not own it."}
          </p>
          <Link href="/my-listings" className="button button-dark">
            Back to My Listings
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <Link href="/my-listings" className="muted">
          ← Back to My Listings
        </Link>

        <h1 className="page-title">Edit listing</h1>

        <p className="muted">
          Update your listing information. Your existing listing and its
          connections will remain in place.
        </p>

        <h2>1. Public information</h2>

        <p className="muted">
          This information appears on your public listing.
        </p>

        <label htmlFor="title">Listing title</label>
        <input
          id="title"
          className="field"
          required
          maxLength={150}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Give your listing a clear title"
        />

        <label htmlFor="industry">Industry</label>
        <select
          id="industry"
          className="field"
          required
          value={industry}
          onChange={(e) => {
            setIndustry(e.target.value);
            setCustomIndustry("");
          }}
        >
          <option value="">Select industry</option>
          {industries.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {industry === "Other" && (
          <>
            <label htmlFor="customIndustry">Specify industry</label>
            <input
              id="customIndustry"
              className="field"
              required
              maxLength={100}
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
              placeholder="Enter your industry"
            />
          </>
        )}

        <label htmlFor="stage">Business stage</label>
        <select
          id="stage"
          className="field"
          required
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="Idea stage">Idea stage</option>
          <option value="Early stage">Early stage</option>
          <option value="Established">Established</option>
        </select>

        <label htmlFor="summary">Public summary</label>
        <textarea
          id="summary"
          className="field"
          rows={5}
          required
          maxLength={2000}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Introduce your idea or opportunity. Do not include confidential information."
        />

        <label>What kind of support is needed?</label>

        <div className="support-options">
          {supportOptions.map((item) => (
            <label key={item}>
              <input
                type="checkbox"
                checked={support.includes(item)}
                onChange={() => toggleSupport(item)}
              />
              {item}
            </label>
          ))}
        </div>

        {support.includes("Other") && (
          <>
            <label htmlFor="customSupport">Specify the support needed</label>
            <input
              id="customSupport"
              className="field"
              value={customSupport}
              onChange={(e) => setCustomSupport(e.target.value)}
              placeholder="Specify the support needed"
            />
          </>
        )}

        <label htmlFor="city">City</label>
        <input
          id="city"
          className="field"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Ibadan"
        />

        <label htmlFor="region">State / Region</label>
        <input
          id="region"
          className="field"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          placeholder="e.g. Oyo"
        />

        <label htmlFor="country">Country</label>
        <input
          id="country"
          className="field"
          required
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          placeholder="e.g. Nigeria"
        />

        <hr />

        <h2>2. Protected information</h2>

        <p className="muted">
          Keep additional business information here. Access is restricted
          to approved users under your database security rules.
        </p>

        <label htmlFor="protectedDescription">
          Additional opportunity details
        </label>
        <textarea
          id="protectedDescription"
          className="field"
          rows={5}
          maxLength={5000}
          value={protectedDescription}
          onChange={(e) => setProtectedDescription(e.target.value)}
          placeholder="Explain your business idea in more detail."
        />

        <label htmlFor="fundingTarget">Funding target (optional)</label>
        <input
          id="fundingTarget"
          className="field"
          type="number"
          min="0"
          step="any"
          value={fundingTarget}
          onChange={(e) => setFundingTarget(e.target.value)}
          placeholder="e.g. 5000000"
        />

        <label htmlFor="fundingCurrency">Funding currency</label>
        <select
          id="fundingCurrency"
          className="field"
          value={fundingCurrency}
          onChange={(e) => setFundingCurrency(e.target.value)}
        >
          <option value="NGN">NGN - Nigerian Naira</option>
          <option value="USD">USD - US Dollar</option>
          <option value="GBP">GBP - British Pound</option>
          <option value="EUR">EUR - Euro</option>
        </select>

        <label htmlFor="businessModel">Business model</label>
        <textarea
          id="businessModel"
          className="field"
          rows={3}
          value={businessModel}
          onChange={(e) => setBusinessModel(e.target.value)}
          placeholder="How will the business generate revenue?"
        />

        <label htmlFor="traction">Progress and traction</label>
        <textarea
          id="traction"
          className="field"
          rows={3}
          value={traction}
          onChange={(e) => setTraction(e.target.value)}
          placeholder="Mention milestones, customers, results or progress."
        />

        <hr />

        <h2>3. Private information</h2>

        <p className="muted">
          Reserve highly confidential information for accepted connections.
          Do not enter passwords, identity documents or payment details here.
        </p>

        <label htmlFor="privateDescription">
          Private notes and additional plans
        </label>
        <textarea
          id="privateDescription"
          className="field"
          rows={5}
          maxLength={10000}
          value={privateDescription}
          onChange={(e) => setPrivateDescription(e.target.value)}
          placeholder="Add sensitive business plans or information for authorized connections."
        />

        <p className="muted">
          Existing private document paths are preserved. Document uploads
          will be enabled separately with private storage permissions.
        </p>

        <hr />

        <p className="muted">
          Backrise does not guarantee investment, funding or business
          outcomes. Always conduct your own due diligence.
        </p>

        {message && (
          <p className="muted" role="status">
            {message}
          </p>
        )}

        <button
          className="button button-teal"
          type="submit"
          disabled={saving}
        >
          {saving ? "Saving changes..." : "Save changes"}
        </button>
      </form>
    </main>
  );
}
