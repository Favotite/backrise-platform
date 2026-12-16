
"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams, useRouter } from "next/navigation";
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

function PostForm() {
  const params = useSearchParams();
  const router = useRouter();

  const offer = params.get("type") === "offer";

  const [title, setTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [customIndustry, setCustomIndustry] = useState("");
  const [stage, setStage] = useState("Idea stage");
  const [summary, setSummary] = useState("");

  const [support, setSupport] = useState<string[]>([]);
  const [customSupport, setCustomSupport] = useState("");

  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");

  const [protectedDescription, setProtectedDescription] = useState("");
  const [fundingTarget, setFundingTarget] = useState("");
  const [fundingCurrency, setFundingCurrency] = useState("NGN");
  const [businessModel, setBusinessModel] = useState("");
  const [traction, setTraction] = useState("");

  const [privateDescription, setPrivateDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function toggleSupport(value: string) {
    setSupport((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured. Check your environment variables.");
      return;
    }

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

    setLoading(true);
    setMessage("");

    let listingId: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setMessage("Please sign in before publishing.");
        return;
      }

      const cleanTitle = title.trim().replace(/\s+/g, " ");

      const slug =
        cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        "-" +
        crypto.randomUUID().slice(0, 8);

      const location = [city.trim(), state.trim(), country.trim()]
        .filter(Boolean)
        .join(", ");

      const supportNeeded = [
        ...support.filter((item) => item !== "Other"),
        ...(support.includes("Other") && customSupport.trim()
          ? [customSupport.trim()]
          : []),
      ];

      // 1. Create the public listing.
      const { data: listing, error: listingError } = await supabase
        .from("listings")
        .insert({
          owner_id: user.id,
          kind: offer ? "offer" : "idea",
          title: cleanTitle,
          slug,
          summary: summary.trim(),
          category: finalCategory,
          stage,
          location,
          support_needed: supportNeeded,
          published: true,
        })
        .select("id")
        .single();

      if (listingError || !listing) {
        throw new Error(
          listingError?.message || "Unable to create your listing."
        );
      }

      listingId = listing.id;

      // 2. Store protected information separately.
      const hasProtectedDetails = Boolean(
        protectedDescription.trim() ||
        fundingTarget ||
        businessModel.trim() ||
        traction.trim()
      );

      if (hasProtectedDetails) {
        const { error } = await supabase
          .from("listing_protected_details")
          .insert({
            listing_id: listingId,
            protected_description: protectedDescription.trim() || null,
            funding_target: fundingTarget
              ? Number(fundingTarget)
              : null,
            funding_currency: fundingCurrency,
            business_model: businessModel.trim() || null,
            traction: traction.trim() || null,
          });

        if (error) {
          throw new Error(
            "Public listing created, but protected details could not be saved: " +
              error.message
          );
        }
      }

      // 3. Store private information separately.
      if (privateDescription.trim()) {
        const { error } = await supabase
          .from("listing_private_details")
          .insert({
            listing_id: listingId,
            private_description: privateDescription.trim(),
            document_paths: [],
          });

        if (error) {
          throw new Error(
            "Listing created, but private information could not be saved: " +
              error.message
          );
        }
      }

      setMessage("Your listing has been published successfully!");

      router.push("/discover");
      router.refresh();
    } catch (error) {
      console.error("Backrise publishing error:", error);

      // Remove an incomplete listing if a later insert failed.
      if (listingId && supabase) {
        const { error: cleanupError } = await supabase
          .from("listings")
          .delete()
          .eq("id", listingId);

        if (cleanupError) {
          console.error("Listing cleanup failed:", cleanupError);
        }
      }

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1 className="page-title">
          {offer ? "Share what you offer" : "Publish an idea"}
        </h1>

        <p className="muted">
          Bring your ideas, opportunities and expertise to the Backrise
          community.
        </p>

        {/* PUBLIC INFORMATION */}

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
          <input
            className="field"
            value={customSupport}
            onChange={(e) => setCustomSupport(e.target.value)}
            placeholder="Specify the support needed"
          />
        )}

        <label htmlFor="city">City</label>
        <input
          id="city"
          className="field"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Ibadan"
        />

        <label htmlFor="state">State / Region</label>
        <input
          id="state"
          className="field"
          value={state}
          onChange={(e) => setState(e.target.value)}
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

        {/* PROTECTED INFORMATION */}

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

        {/* PRIVATE INFORMATION */}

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
          Document uploads will be enabled separately with private storage
          permissions.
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
          disabled={loading}
        >
          {loading ? "Publishing..." : "Publish listing"}
        </button>

        <p className="muted">
          Need an account? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}

export default function Post() {
  return (
    <Suspense
      fallback={
        <div className="page-wrap">
          <p className="muted">Loading publishing form...</p>
        </div>
      }
    >
      <PostForm />
    </Suspense>
  );
}
