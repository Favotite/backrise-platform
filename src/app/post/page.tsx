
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

const ideaSupportOptions = [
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

const offerSupportOptions = [
  "Investment capital",
  "Co-founder",
  "Mentorship",
  "Marketing",
  "Business partnership",
  "Technical expertise",
  "Development",
  "Equipment",
  "Other",
];

function PostForm() {
  const params = useSearchParams();
  const router = useRouter();

  const offer = params.get("type") === "offer";
  const supportOptions = offer ? offerSupportOptions : ideaSupportOptions;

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
  const [messageType, setMessageType] = useState<"error" | "success">("error");

  const finalCategory =
    industry === "Other" ? customIndustry.trim() : industry;

  const displayLocation = [city.trim(), state.trim(), country.trim()]
    .filter(Boolean)
    .join(", ");

  const supportPreview = [
    ...support.filter((item) => item !== "Other"),
    ...(support.includes("Other") && customSupport.trim()
      ? [customSupport.trim()]
      : []),
  ];

  function toggleSupport(value: string) {
    setSupport((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  }

  function showError(text: string) {
    setMessageType("error");
    setMessage(text);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      showError("Supabase is not configured. Check your environment variables.");
      return;
    }

    const cleanTitle = title.trim().replace(/\s+/g, " ");

    if (!cleanTitle) {
      showError("Please enter a listing title.");
      return;
    }

    if (!finalCategory) {
      showError("Please select or enter an industry.");
      return;
    }

    if (!country.trim()) {
      showError("Please enter your country.");
      return;
    }

    if (fundingTarget) {
      const amount = Number(fundingTarget);

      if (!Number.isFinite(amount) || amount < 0) {
        showError("Please enter a valid amount.");
        return;
      }
    }

    if (support.length === 0) {
      showError(
        offer
          ? "Please select at least one type of support you offer."
          : "Please select at least one type of support you need."
      );
      return;
    }

    if (support.includes("Other") && !customSupport.trim()) {
      showError("Please specify the other type of support.");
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
        showError("Please sign in before publishing.");
        return;
      }

      const slug =
        cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        "-" +
        crypto.randomUUID().slice(0, 8);

      const location = displayLocation;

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
          stage: offer ? null : stage,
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

      // 2. Save protected information.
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
            funding_target: fundingTarget ? Number(fundingTarget) : null,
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

      // 3. Save private information.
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

      setMessageType("success");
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

      showError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="post-page">
      <div className="post-container">
        <div className="post-topbar">
          <Link href="/discover" className="back-link">
            <span aria-hidden="true">←</span> Back to opportunities
          </Link>
          <span className="draft-label">Create a listing</span>
        </div>

        <header className="post-heading">
          <div className="heading-eyebrow">
            <span className="eyebrow-dot" />
            {offer ? "SHARE YOUR RESOURCES" : "BRING YOUR IDEA FORWARD"}
          </div>

          <h1>
            {offer ? (
              <>Share what you <span>can offer.</span></>
            ) : (
              <>Your idea deserves <span>a chance.</span></>
            )}
          </h1>

          <p>
            {offer
              ? "Make your experience, resources or investment opportunity visible to people building something meaningful."
              : "Introduce your opportunity to potential investors, partners and people who can help you make it happen."}
          </p>
        </header>

        <div className="post-layout">
          <form className="post-form" onSubmit={handleSubmit}>
            <section className="form-section">
              <div className="section-heading">
                <div className="section-number">01</div>
                <div>
                  <h2>Public information</h2>
                  <p>
                    A first impression of your {offer ? "offer" : "idea"}.
                    This information appears on your public listing.
                  </p>
                </div>
                <span className="visibility-tag public-tag">Public</span>
              </div>

              <div className="form-content">
                <div className="field-group">
                  <label htmlFor="title">Listing title <span>*</span></label>
                  <input
                    id="title"
                    className="field"
                    required
                    maxLength={150}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      offer
                        ? "e.g. Angel investor offering seed funding"
                        : "e.g. A marketplace connecting farmers to restaurants"
                    }
                  />
                  <div className="field-footnote">
                    <span>Give your listing a clear, memorable title.</span>
                    <span>{title.length}/150</span>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="industry">Industry <span>*</span></label>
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
                    <option value="">Choose an industry</option>
                    {industries.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>

                {industry === "Other" && (
                  <div className="field-group">
                    <label htmlFor="customIndustry">Your industry <span>*</span></label>
                    <input
                      id="customIndustry"
                      className="field"
                      required
                      maxLength={100}
                      value={customIndustry}
                      onChange={(e) => setCustomIndustry(e.target.value)}
                      placeholder="Enter your industry"
                    />
                  </div>
                )}

                {!offer && (
                  <div className="field-group">
                    <label htmlFor="stage">Business stage <span>*</span></label>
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
                  </div>
                )}

                <div className="field-group">
                  <label htmlFor="summary">Public summary <span>*</span></label>
                  <textarea
                    id="summary"
                    className="field"
                    rows={5}
                    required
                    maxLength={2000}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder={
                      offer
                        ? "Describe the support, resources or opportunities you can provide. Avoid confidential information."
                        : "What problem does your idea solve? What makes it worth exploring? Avoid confidential information."
                    }
                  />
                  <div className="field-footnote">
                    <span>Keep sensitive plans and details for protected sections.</span>
                    <span>{summary.length}/2000</span>
                  </div>
                </div>

                <div className="field-group">
                  <label>
                    {offer ? "What can you offer?" : "What support do you need?"}
                    <span> *</span>
                  </label>
                  <p className="field-description">
                    Select all that apply.
                  </p>

                  <div className="support-grid">
                    {supportOptions.map((item) => {
                      const selected = support.includes(item);

                      return (
                        <label
                          key={item}
                          className={`support-card ${selected ? "selected" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleSupport(item)}
                          />
                          <span className="support-check">
                            {selected ? "✓" : ""}
                          </span>
                          <span>{item}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {support.includes("Other") && (
                  <div className="field-group">
                    <label htmlFor="customSupport">Specify the support <span>*</span></label>
                    <input
                      id="customSupport"
                      className="field"
                      required
                      maxLength={150}
                      value={customSupport}
                      onChange={(e) => setCustomSupport(e.target.value)}
                      placeholder="Describe the type of support"
                    />
                  </div>
                )}

                <div className="field-group">
                  <label>Location</label>
                  <p className="field-description">
                    Help people discover opportunities in the right region.
                  </p>
                  <div className="location-grid">
                    <div>
                      <label htmlFor="city" className="sub-label">City</label>
                      <input
                        id="city"
                        className="field"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Ibadan"
                      />
                    </div>
                    <div>
                      <label htmlFor="state" className="sub-label">State / Region</label>
                      <input
                        id="state"
                        className="field"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="e.g. Oyo"
                      />
                    </div>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="country">Country <span>*</span></label>
                  <input
                    id="country"
                    className="field"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. Nigeria"
                  />
                </div>
              </div>
            </section>

            <section className="form-section">
              <div className="section-heading">
                <div className="section-number">02</div>
                <div>
                  <h2>Protected information</h2>
                  <p>
                    Additional details for users who meet the required access
                    conditions and have an accepted connection.
                  </p>
                </div>
                <span className="visibility-tag protected-tag">Protected</span>
              </div>

              <div className="form-content">
                <div className="privacy-notice">
                  <span className="notice-icon">◇</span>
                  <p>
                    These details are not part of the public listing. Your
                    database access policies determine who can view them.
                  </p>
                </div>

                <div className="field-group">
                  <label htmlFor="protectedDescription">
                    {offer ? "Details about your offer" : "Additional opportunity details"}
                  </label>
                  <textarea
                    id="protectedDescription"
                    className="field"
                    rows={5}
                    maxLength={5000}
                    value={protectedDescription}
                    onChange={(e) => setProtectedDescription(e.target.value)}
                    placeholder={
                      offer
                        ? "Explain your offer, preferred arrangements and what you expect from potential partners."
                        : "Explain your idea, the problem it solves and how you plan to develop it."
                    }
                  />
                  <div className="field-footnote">
                    <span>Optional</span>
                    <span>{protectedDescription.length}/5000</span>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="fundingTarget">
                    {offer ? "Investment amount available" : "Funding target"}
                    <span className="optional-label">Optional</span>
                  </label>
                  <div className="money-input">
                    <select
                      id="fundingCurrency"
                      aria-label="Funding currency"
                      value={fundingCurrency}
                      onChange={(e) => setFundingCurrency(e.target.value)}
                    >
                      <option value="NGN">NGN</option>
                      <option value="USD">USD</option>
                      <option value="GBP">GBP</option>
                      <option value="EUR">EUR</option>
                    </select>
                    <input
                      id="fundingTarget"
                      className="field"
                      type="number"
                      min="0"
                      step="any"
                      value={fundingTarget}
                      onChange={(e) => setFundingTarget(e.target.value)}
                      placeholder="Enter amount"
                    />
                  </div>
                  <p className="field-description">
                    Enter the amount in the currency selected.
                  </p>
                </div>

                <div className="field-group">
                  <label htmlFor="businessModel">
                    {offer ? "How can you provide support?" : "Business model"}
                  </label>
                  <textarea
                    id="businessModel"
                    className="field"
                    rows={3}
                    value={businessModel}
                    onChange={(e) => setBusinessModel(e.target.value)}
                    placeholder={
                      offer
                        ? "Describe how you can contribute through funding, technical help, mentorship or partnerships."
                        : "How will the business generate revenue?"
                    }
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="traction">
                    {offer ? "Your experience and expertise" : "Progress and traction"}
                  </label>
                  <textarea
                    id="traction"
                    className="field"
                    rows={3}
                    value={traction}
                    onChange={(e) => setTraction(e.target.value)}
                    placeholder={
                      offer
                        ? "Mention relevant experience, previous projects, skills or industries you understand."
                        : "Mention milestones, customers, results or progress."
                    }
                  />
                </div>
              </div>
            </section>

            <section className="form-section">
              <div className="section-heading">
                <div className="section-number">03</div>
                <div>
                  <h2>Private information</h2>
                  <p>
                    Keep highly confidential plans and terms for authorised
                    connections.
                  </p>
                </div>
                <span className="visibility-tag private-tag">Private</span>
              </div>

              <div className="form-content">
                <div className="privacy-notice private-notice">
                  <span className="notice-icon">▣</span>
                  <p>
                    Only admins, owners and users with an accepted connection
                    to this specific listing should be able to access these
                    details under your current database policy.
                  </p>
                </div>

                <div className="field-group">
                  <label htmlFor="privateDescription">
                    {offer ? "Private offer notes and terms" : "Private notes and additional plans"}
                  </label>
                  <textarea
                    id="privateDescription"
                    className="field"
                    rows={5}
                    maxLength={10000}
                    value={privateDescription}
                    onChange={(e) => setPrivateDescription(e.target.value)}
                    placeholder={
                      offer
                        ? "Add confidential terms or details you want to share with authorised connections."
                        : "Add sensitive business plans or information for authorised connections."
                    }
                  />
                  <div className="field-footnote">
                    <span>Optional</span>
                    <span>{privateDescription.length}/10000</span>
                  </div>
                </div>

                <p className="upload-note">
                  Document uploads will be enabled separately with private
                  storage permissions. Do not enter passwords, identity
                  documents or payment details here.
                </p>
              </div>
            </section>

            <div className="publishing-disclaimer">
              <strong>A note from Backrise</strong>
              <p>
                Backrise connects people with ideas, investors and supporters.
                We do not guarantee investment, funding, returns or business
                outcomes. Always conduct your own due diligence.
              </p>
            </div>

            {message && (
              <div
                className={`form-message ${messageType}`}
                role="status"
                aria-live="polite"
              >
                <span>{messageType === "success" ? "✓" : "!"}</span>
                {message}
              </div>
            )}

            <div className="submit-area">
              <button
                className="publish-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Publishing your listing..."
                  : offer
                    ? "Publish support offer  →"
                    : "Publish your idea  →"}
              </button>
              <p>
                By publishing, you confirm that the information you provide
                is accurate and that you have the right to share it.
              </p>
            </div>

            <p className="account-note">
              Need an account? <Link href="/login">Sign in</Link>
            </p>
          </form>

          <aside className="preview-column">
            <div className="preview-card">
              <div className="preview-top">
                <div>
                  <span className="preview-eyebrow">LIVE PREVIEW</span>
                  <h3>Your public listing</h3>
                </div>
                <span className="preview-live"><span /> Preview</span>
              </div>

              <div className="preview-body">
                <div className="preview-kind">
                  {offer ? "SUPPORT OFFER" : "IDEA OPPORTUNITY"}
                </div>

                <h4>{title.trim() || "Your listing title will appear here"}</h4>

                <div className="preview-meta">
                  {finalCategory && <span>{finalCategory}</span>}
                  {!offer && <span>{stage}</span>}
                </div>

                <p className="preview-summary">
                  {summary.trim() || "Your public summary will appear here. Introduce your idea or offer clearly so others understand the opportunity."}
                </p>

                {displayLocation && (
                  <div className="preview-location">
                    <span>⌖</span> {displayLocation}
                  </div>
                )}

                {supportPreview.length > 0 && (
                  <div className="preview-support">
                    <strong>{offer ? "Offering" : "Looking for"}</strong>
                    <div className="preview-tags">
                      {supportPreview.map((item) => (
                        <span key={item}>{item}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="preview-protected">
                  <span>◇</span>
                  Additional details available through authorised access
                </div>
              </div>

              <div className="preview-footer">
                <span>Powered by Backrise</span>
                <span>Public preview</span>
              </div>
            </div>

            <div className="preview-guidance">
              <h3>Before you publish</h3>
              <ul>
                <li><span>✓</span> Use a clear and specific title.</li>
                <li><span>✓</span> Explain the opportunity in simple language.</li>
                <li><span>✓</span> Keep sensitive details protected.</li>
                <li><span>✓</span> Choose the support you need or offer.</li>
              </ul>
            </div>

            <div className="privacy-summary">
              <div className="privacy-summary-icon">◇</div>
              <div>
                <strong>Your information matters</strong>
                <p>
                  Public, protected and private information have different
                  access rules. Only enter information in the appropriate
                  section.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <style jsx>{`
        .post-page {
          min-height: 100vh;
          background: #f5f7f8;
          color: #172b40;
          padding: 32px 24px 80px;
        }

        .post-container {
          max-width: 1160px;
          margin: 0 auto;
        }

        .post-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 44px;
        }

        .back-link {
          color: #526579;
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
        }

        .back-link:hover {
          color: #12847b;
        }

        .back-link span {
          margin-right: 7px;
          font-size: 17px;
        }

        .draft-label {
          color: #65778a;
          background: #e9eef1;
          padding: 8px 13px;
          border-radius: 30px;
          font-size: 11px;
          font-weight: 700;
        }

        .post-heading {
          max-width: 720px;
          margin-bottom: 38px;
        }

        .heading-eyebrow {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #12847b;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.6px;
          margin-bottom: 15px;
        }

        .eyebrow-dot {
          width: 7px;
          height: 7px;
          background: #12847b;
          border-radius: 50%;
        }

        .post-heading h1 {
          font-family: inherit;
          font-size: clamp(32px, 4.5vw, 48px);
          line-height: 1.12;
          letter-spacing: -1.7px;
          font-weight: 800;
          color: #102b49;
          margin: 0 0 14px;
        }

        .post-heading h1 span {
          color: #12847b;
        }

        .post-heading > p {
          color: #687b8d;
          font-size: 15px;
          line-height: 1.75;
          max-width: 640px;
          margin: 0;
        }

        .post-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 310px;
          gap: 25px;
          align-items: start;
        }

        .post-form {
          min-width: 0;
        }

        .form-section {
          background: #fff;
          border: 1px solid #e7ecef;
          border-radius: 14px;
          margin-bottom: 19px;
          overflow: hidden;
          box-shadow: 0 4px 18px rgba(16, 43, 73, 0.025);
        }

        .section-heading {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 24px 26px;
          border-bottom: 1px solid #edf0f2;
        }

        .section-number {
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #eaf5f3;
          color: #12847b;
          font-size: 12px;
          font-weight: 800;
        }

        .section-heading h2 {
          color: #102b49;
          font-size: 17px;
          font-weight: 750;
          margin: 1px 0 5px;
        }

        .section-heading p {
          color: #718092;
          font-size: 12px;
          line-height: 1.6;
          margin: 0;
          max-width: 490px;
        }

        .visibility-tag {
          flex: 0 0 auto;
          margin-left: auto;
          border-radius: 30px;
          padding: 6px 10px;
          font-size: 10px;
          font-weight: 750;
        }

        .public-tag {
          color: #16745d;
          background: #eaf6ef;
        }

        .protected-tag {
          color: #8a641b;
          background: #fbf4e5;
        }

        .private-tag {
          color: #5b6394;
          background: #f0f0fa;
        }

        .form-content {
          padding: 25px 26px 28px;
        }

        .field-group {
          margin-bottom: 23px;
        }

        .field-group:last-child {
          margin-bottom: 0;
        }

        .field-group > label,
        .form-content > .field-group > label {
          display: block;
          color: #243b52;
          font-size: 12px;
          font-weight: 750;
          margin-bottom: 9px;
        }

        .field-group label span {
          color: #12847b;
        }

        .optional-label {
          color: #8b98a5 !important;
          font-weight: 500;
          margin-left: 7px;
        }

        .field {
          display: block;
          width: 100%;
          min-width: 0;
          min-height: 46px;
          padding: 12px 14px;
          border: 1px solid #dfe6ea;
          border-radius: 8px;
          background: #fff;
          color: #243b52;
          font: inherit;
          font-size: 13px;
          outline: none;
          transition: border-color .18s, box-shadow .18s;
        }

        .field::placeholder {
          color: #a0acb7;
        }

        .field:focus {
          border-color: #12847b;
          box-shadow: 0 0 0 3px rgba(18, 132, 123, .09);
        }

        textarea.field {
          min-height: 110px;
          resize: vertical;
          line-height: 1.65;
        }

        select.field {
          cursor: pointer;
        }

        .field-footnote {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-top: 7px;
          color: #8996a3;
          font-size: 10px;
        }

        .field-description {
          color: #7a8997;
          font-size: 11px;
          margin: -3px 0 11px;
          line-height: 1.5;
        }

        .support-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
        }

        .support-card {
          min-height: 46px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border: 1px solid #e2e8eb;
          border-radius: 8px;
          color: #526579;
          background: #fff;
          cursor: pointer;
          font-size: 12px;
          font-weight: 600;
          transition: border-color .18s, background .18s;
        }

        .support-card:hover {
          border-color: #a8ccc6;
          background: #f8fcfb;
        }

        .support-card.selected {
          border-color: #12847b;
          background: #eff8f6;
          color: #126d65;
        }

        .support-card input {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }

        .support-check {
          width: 17px;
          height: 17px;
          flex: 0 0 17px;
          display: grid;
          place-items: center;
          border: 1px solid #cbd5dc;
          border-radius: 5px;
          color: #fff;
          font-size: 11px;
          background: #fff;
        }

        .support-card.selected .support-check {
          background: #12847b;
          border-color: #12847b;
        }

        .support-card:focus-within {
          outline: 3px solid rgba(18, 132, 123, .16);
        }

        .location-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .sub-label {
          display: block;
          color: #718092;
          font-size: 10px;
          font-weight: 650;
          margin-bottom: 7px;
        }

        .privacy-notice {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          padding: 14px;
          margin-bottom: 24px;
          border: 1px solid #e9e5d5;
          background: #fcfaf4;
          border-radius: 9px;
        }

        .notice-icon {
          color: #96742d;
          font-size: 20px;
          line-height: 1;
        }

        .privacy-notice p {
          color: #756b53;
          font-size: 11px;
          line-height: 1.65;
          margin: 0;
        }

        .private-notice {
          border-color: #e4e3f0;
          background: #f7f7fc;
        }

        .private-notice .notice-icon {
          color: #666a9c;
        }

        .private-notice p {
          color: #666985;
        }

        .money-input {
          display: grid;
          grid-template-columns: 105px minmax(0, 1fr);
          gap: 9px;
        }

        .money-input select {
          width: 100%;
          min-width: 0;
          padding: 0 9px;
          border: 1px solid #dfe6ea;
          border-radius: 8px;
          background: #f8fafb;
          color: #344b60;
          font-size: 12px;
          font-weight: 700;
        }

        .upload-note {
          color: #8995a1;
          font-size: 11px;
          line-height: 1.7;
          margin: 17px 0 0;
        }

        .publishing-disclaimer {
          padding: 18px 20px;
          margin: 20px 0;
          border-left: 3px solid #d9b45c;
          border-radius: 4px 9px 9px 4px;
          background: #fbf8f0;
        }

        .publishing-disclaimer strong {
          color: #66552d;
          font-size: 12px;
        }

        .publishing-disclaimer p {
          color: #7b715c;
          font-size: 11px;
          line-height: 1.7;
          margin: 6px 0 0;
        }

        .form-message {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 13px 15px;
          margin: 17px 0;
          border-radius: 8px;
          font-size: 12px;
          line-height: 1.6;
        }

        .form-message.error {
          color: #a43c3c;
          background: #fff1f0;
          border: 1px solid #f3d5d1;
        }

        .form-message.success {
          color: #176b4e;
          background: #edf8f1;
          border: 1px solid #d4ebdc;
        }

        .form-message > span {
          font-weight: 800;
        }

        .submit-area {
          padding: 22px;
          background: #fff;
          border: 1px solid #e7ecef;
          border-radius: 12px;
        }

        .publish-button {
          width: 100%;
          min-height: 51px;
          border: 0;
          border-radius: 8px;
          background: #12847b;
          color: #fff;
          font-size: 13px;
          font-weight: 750;
          cursor: pointer;
          transition: background .18s, transform .18s;
        }

        .publish-button:hover:not(:disabled) {
          background: #0e6f68;
          transform: translateY(-1px);
        }

        .publish-button:disabled {
          opacity: .65;
          cursor: not-allowed;
        }

        .submit-area > p {
          color: #8995a1;
          text-align: center;
          font-size: 10px;
          line-height: 1.6;
          margin: 12px 0 0;
        }

        .account-note {
          text-align: center;
          color: #7b8996;
          font-size: 12px;
          margin: 20px 0 0;
        }

        .account-note a {
          color: #12847b;
          font-weight: 700;
          text-decoration: none;
        }

        .preview-column {
          position: sticky;
          top: 24px;
        }

        .preview-card {
          overflow: hidden;
          border: 1px solid #e3e9ec;
          border-radius: 12px;
          background: #fff;
          box-shadow: 0 5px 22px rgba(16, 43, 73, .035);
        }

        .preview-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 19px 18px;
          border-bottom: 1px solid #edf0f2;
        }

        .preview-eyebrow {
          color: #12847b;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.4px;
        }

        .preview-top h3 {
          color: #102b49;
          font-size: 14px;
          margin: 5px 0 0;
        }

        .preview-live {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #678075;
          font-size: 9px;
          font-weight: 700;
        }

        .preview-live span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #3ba67c;
        }

        .preview-body {
          padding: 21px 19px 19px;
        }

        .preview-kind {
          display: inline-block;
          padding: 6px 8px;
          border-radius: 5px;
          background: #eaf5f3;
          color: #12847b;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .6px;
        }

        .preview-body h4 {
          color: #102b49;
          font-size: 19px;
          line-height: 1.35;
          overflow-wrap: anywhere;
          margin: 14px 0 10px;
        }

        .preview-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .preview-meta span {
          color: #607589;
          font-size: 10px;
          background: #f0f3f5;
          padding: 5px 8px;
          border-radius: 5px;
        }

        .preview-summary {
          color: #6d7d8b;
          font-size: 12px;
          line-height: 1.75;
          margin: 17px 0;
          overflow-wrap: anywhere;
          white-space: pre-wrap;
        }

        .preview-location {
          color: #7c8b98;
          font-size: 10px;
          margin: 0 0 16px;
          overflow-wrap: anywhere;
        }

        .preview-location span {
          color: #12847b;
          margin-right: 4px;
        }

        .preview-support {
          padding-top: 15px;
          border-top: 1px solid #edf0f2;
        }

        .preview-support strong {
          display: block;
          color: #344b60;
          font-size: 10px;
          margin-bottom: 9px;
        }

        .preview-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .preview-tags span {
          padding: 6px 8px;
          border: 1px solid #e2ece9;
          border-radius: 5px;
          color: #47756e;
          background: #f6faf9;
          font-size: 9px;
        }

        .preview-protected {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 18px;
          padding: 11px;
          border-radius: 7px;
          background: #f8f7f1;
          color: #87784d;
          font-size: 10px;
          line-height: 1.5;
        }

        .preview-protected span {
          font-size: 16px;
        }

        .preview-footer {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          padding: 12px 18px;
          background: #fafbfc;
          border-top: 1px solid #edf0f2;
          color: #99a4ad;
          font-size: 9px;
        }

        .preview-guidance {
          padding: 20px 18px;
          margin-top: 17px;
          border: 1px solid #e4eae8;
          border-radius: 11px;
          background: #fff;
        }

        .preview-guidance h3 {
          color: #102b49;
          font-size: 13px;
          margin: 0 0 14px;
        }

        .preview-guidance ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .preview-guidance li {
          display: flex;
          gap: 9px;
          align-items: flex-start;
          color: #6f7f8d;
          font-size: 10px;
          line-height: 1.6;
          margin-top: 11px;
        }

        .preview-guidance li span {
          color: #12847b;
          font-weight: 800;
        }

        .privacy-summary {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          padding: 16px;
          margin-top: 17px;
          border-radius: 10px;
          background: #edf5f4;
        }

        .privacy-summary-icon {
          display: grid;
          place-items: center;
          flex: 0 0 29px;
          width: 29px;
          height: 29px;
          border-radius: 8px;
          background: #dcece9;
          color: #12847b;
          font-size: 17px;
        }

        .privacy-summary strong {
          color: #245b55;
          font-size: 11px;
        }

        .privacy-summary p {
          color: #65817d;
          font-size: 10px;
          line-height: 1.7;
          margin: 6px 0 0;
        }

        @media (max-width: 900px) {
          .post-layout {
            grid-template-columns: minmax(0, 1fr);
          }

          .preview-column {
            position: static;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 15px;
          }

          .preview-guidance,
          .privacy-summary {
            margin-top: 0;
          }

          .privacy-summary {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 600px) {
          .post-page {
            padding: 20px 13px 50px;
          }

          .post-topbar {
            margin-bottom: 32px;
          }

          .draft-label {
            font-size: 9px;
          }

          .post-heading {
            margin-bottom: 26px;
          }

          .post-heading h1 {
            font-size: 34px;
            letter-spacing: -1.2px;
          }

          .post-heading > p {
            font-size: 13px;
          }

          .form-section {
            border-radius: 10px;
            margin-bottom: 14px;
          }

          .section-heading {
            padding: 18px 15px;
            gap: 10px;
          }

          .section-number {
            flex-basis: 32px;
            width: 32px;
            height: 32px;
            font-size: 10px;
          }

          .section-heading h2 {
            font-size: 15px;
          }

          .section-heading p {
            font-size: 10px;
          }

          .visibility-tag {
            padding: 5px 7px;
            font-size: 8px;
          }

          .form-content {
            padding: 19px 15px 22px;
          }

          .support-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 7px;
          }

          .location-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 14px;
          }

          .preview-column {
            grid-template-columns: minmax(0, 1fr);
          }

          .privacy-summary {
            grid-column: auto;
          }

          .submit-area {
            padding: 17px 14px;
          }

          .publishing-disclaimer {
            padding: 15px;
          }
        }

        @media (max-width: 360px) {
          .post-page {
            padding-left: 10px;
            padding-right: 10px;
          }

          .section-heading {
            flex-wrap: wrap;
          }

          .visibility-tag {
            margin-left: 42px;
          }

          .money-input {
            grid-template-columns: 85px minmax(0, 1fr);
          }
        }
      `}</style>
    </main>
  );
}

export default function Post() {
  return (
    <Suspense
      fallback={
        <div className="post-page">
          <p>Loading publishing form...</p>
        </div>
      }
    >
      <PostForm />
    </Suspense>
  );
}
