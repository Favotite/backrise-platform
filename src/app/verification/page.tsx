
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type DocumentType =
  | "national_id"
  | "nin_slip"
  | "passport"
  | "drivers_license";

type Stage = "loading" | "details" | "upload" | "complete";

const DRAFT_KEY = "backrise_verification_draft_v1";

const documentOptions = [
  { value: "national_id", label: "National Identity Card" },
  { value: "nin_slip", label: "NIN Slip" },
  { value: "passport", label: "International Passport" },
  { value: "drivers_license", label: "Driver's Licence" },
];

export default function Verification() {
  const [stage, setStage] = useState<Stage>("loading");
  const [legalName, setLegalName] = useState("");
  const [documentType, setDocumentType] = useState<DocumentType | "">("");
  const [file, setFile] = useState<File | null>(null);
  const [userId, setUserId] = useState("");
  const [hasPaidApplication, setHasPaidApplication] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function initialize() {
      if (!supabase) {
        setError("Supabase is not configured.");
        setStage("details");
        return;
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in before starting verification.");
        setStage("details");
        return;
      }

      setUserId(user.id);

      const savedDraft = localStorage.getItem(DRAFT_KEY);

      if (savedDraft) {
        try {
          const draft = JSON.parse(savedDraft);
          setLegalName(draft.legalName || "");
          setDocumentType(draft.documentType || "");
        } catch {
          localStorage.removeItem(DRAFT_KEY);
        }
      }

      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .select("reference")
        .eq("user_id", user.id)
        .eq("purpose", "verification")
        .eq("status", "success")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (paymentError) {
        console.error(paymentError);
        setError("Could not check your verification payment. Please refresh.");
        setStage("details");
        return;
      }

      if (payment?.reference) {
        const { data: application, error: applicationError } =
          await supabase
            .from("verifications")
            .select(
              "status, legal_name, document_type, document_path, review_note"
            )
            .eq("user_id", user.id)
            .eq("payment_reference", payment.reference)
            .maybeSingle();

        if (applicationError) {
          console.error(applicationError);
          setError("Could not load your verification application.");
          setStage("details");
          return;
        }

        if (application) {
          setHasPaidApplication(true);
          setLegalName(application.legal_name || "");
          setDocumentType(
            (application.document_type as DocumentType) || ""
          );

          if (application.document_path) {
            setVerificationStatus(application.status);
            setReviewNote(application.review_note || "");
            setStage("complete");
            return;
          }
        }
      }

      setStage("details");
    }

    initialize();
  }, []);

  async function continueToPayment() {
    setError("");

    if (!supabase || !userId) {
      setError("Please sign in before continuing.");
      return;
    }

    if (legalName.trim().length < 2) {
      setError("Please enter your full legal name.");
      return;
    }

    if (!documentType) {
      setError("Please select your identity document type.");
      return;
    }

    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        legalName: legalName.trim(),
        documentType,
      })
    );

    if (hasPaidApplication) {
      setStage("upload");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: "verification" }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not start payment.");
      }

      if (!data.authorization_url) {
        throw new Error("Paystack did not return a checkout link.");
      }

      window.location.href = data.authorization_url;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
      setLoading(false);
    }
  }

  async function submitDocuments() {
    setError("");
    setMessage("");

    if (!supabase || !userId) {
      setError("Please sign in again.");
      return;
    }

    if (!file) {
      setError("Please select your identity document.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Upload a JPG, PNG or PDF document.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Your document must not exceed 10 MB.");
      return;
    }

    setLoading(true);

    try {
      const extension =
        file.name.split(".").pop()?.toLowerCase() || "file";

      const path = `${userId}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("verification-documents")
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { error: submissionError } = await supabase.rpc(
        "submit_backrise_verification",
        {
          p_legal_name: legalName.trim(),
          p_document_type: documentType,
          p_document_path: path,
        }
      );

      if (submissionError) {
        throw new Error(submissionError.message);
      }

      localStorage.removeItem(DRAFT_KEY);
      setVerificationStatus("pending");
      setReviewNote("");
      setStage("complete");
      setMessage(
        "Your identity documents have been submitted successfully."
      );
    } catch (err) {
      console.error("Verification submission failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Could not submit your documents. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-wrap">
      <div style={{ maxWidth: 760, margin: "auto" }}>
        <h1 className="page-title">Identity verification</h1>

        <p className="muted">
          Verification is optional. You can register and use Backrise&apos;s
          public features without identity verification.
        </p>

        {stage === "loading" && (
          <div className="panel" style={{ marginTop: 22 }}>
            Loading your verification information...
          </div>
        )}

        {stage === "details" && (
          <div className="panel" style={{ marginTop: 22 }}>
            <h2>Step 1 — Your basic information</h2>

            <p className="muted" style={{ marginTop: 8 }}>
              Enter your details before proceeding to payment. Your identity
              document will only be requested after payment.
            </p>

            <div style={{ marginTop: 22 }}>
              <label htmlFor="legalName">Full legal name</label>
              <input
                id="legalName"
                className="field"
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                placeholder="Enter your name as shown on your ID"
                autoComplete="name"
                maxLength={150}
              />
            </div>

            <div style={{ marginTop: 18 }}>
              <label htmlFor="documentType">Identity document type</label>
              <select
                id="documentType"
                className="field"
                value={documentType}
                onChange={(event) =>
                  setDocumentType(event.target.value as DocumentType | "")
                }
              >
                <option value="">Choose a document</option>
                {documentOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="notice" style={{ marginTop: 20 }}>
              {hasPaidApplication
                ? "Your verification payment has already been confirmed. You will not be charged again for this application."
                : "Verification costs ₦5,000 for one month. Payment does not automatically grant a verified badge."}
            </div>

            {error && (
              <p style={{ color: "crimson", marginTop: 16 }}>{error}</p>
            )}

            <button
              className="button button-teal"
              style={{ marginTop: 22 }}
              onClick={continueToPayment}
              disabled={loading}
            >
              {loading
                ? "Connecting to Paystack..."
                : hasPaidApplication
                  ? "Continue to document upload"
                  : "Continue to payment · ₦5,000"}
            </button>
          </div>
        )}

        {stage === "upload" && (
          <div className="panel" style={{ marginTop: 22 }}>
            <h2>Step 3 — Upload your identity document</h2>

            <p className="muted" style={{ marginTop: 8 }}>
              Your ₦5,000 payment has been confirmed. Upload the document
              selected in your application.
            </p>

            <div className="notice" style={{ marginTop: 18 }}>
              Accepted formats: JPG, PNG and PDF. Maximum file size: 10 MB.
              Your document is stored privately and is only accessible to
              authorized reviewers.
            </div>

            <div style={{ marginTop: 22 }}>
              <label htmlFor="identityDocument">Identity document</label>
              <input
                id="identityDocument"
                className="field"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(event) =>
                  setFile(event.target.files?.[0] || null)
                }
              />

              {file && (
                <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
                  Selected: {file.name}
                </p>
              )}
            </div>

            {error && (
              <p style={{ color: "crimson", marginTop: 16 }}>{error}</p>
            )}

            <button
              className="button button-teal"
              style={{ marginTop: 22 }}
              onClick={submitDocuments}
              disabled={loading}
            >
              {loading ? "Uploading and submitting..." : "Submit for review"}
            </button>
          </div>
        )}

        {stage === "complete" && (
          <div className="panel" style={{ marginTop: 22 }}>
            <h2>Verification application</h2>

            {verificationStatus === "approved" ? (
              <h3 style={{ color: "green", marginTop: 16 }}>
                Your identity verification has been approved.
              </h3>
            ) : verificationStatus === "rejected" ? (
              <h3 style={{ color: "crimson", marginTop: 16 }}>
                Your verification application was rejected.
              </h3>
            ) : (
              <h3 style={{ marginTop: 16 }}>
                Your application is awaiting administrator review.
              </h3>
            )}

            {message && (
              <p className="muted" style={{ marginTop: 12 }}>
                {message}
              </p>
            )}

            {reviewNote && (
              <div className="notice" style={{ marginTop: 18 }}>
                <strong>Review note:</strong> {reviewNote}
              </div>
            )}

            <p className="muted" style={{ marginTop: 18 }}>
              Current status: {verificationStatus || "Pending"}
            </p>
          </div>
        )}

        <p className="muted" style={{ marginTop: 20, fontSize: 13 }}>
          A verified badge confirms that your identity was reviewed. It does
          not guarantee honesty, financial capability or investment success.
        </p>
      </div>
    </main>
  );
}
