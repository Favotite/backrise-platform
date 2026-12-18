
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type VerificationStatus =
  | "not_submitted"
  | "pending"
  | "approved"
  | "rejected"
  | "expired";

type VerificationRow = {
  id: string;
  user_id: string;
  status: VerificationStatus;
  legal_name: string | null;
  document_type: string | null;
  document_path: string | null;
  payment_reference: string | null;
  paid_amount: number | null;
  currency: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  reviewer_id: string | null;
  review_note: string | null;
  expires_at: string | null;
  created_at: string;
};

type FilterStatus = "all" | VerificationStatus;

const statuses: FilterStatus[] = [
  "all",
  "pending",
  "approved",
  "rejected",
  "expired",
  "not_submitted",
];

function formatDate(value: string | null) {
  if (!value) return "Not available";

  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusLabel(status: VerificationStatus) {
  return status.replaceAll("_", " ");
}

export default function AdminVerificationsPage() {
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [documentLinks, setDocumentLinks] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState("");
  const [openingDocumentId, setOpeningDocumentId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const loadApplications = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured.");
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
        setAuthorized(false);
        setError("Please sign in with an administrator account.");
        return;
      }

      const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_backrise_admin");

      if (adminError || isAdmin !== true) {
        setAuthorized(false);
        setError("You do not have permission to manage verifications.");
        return;
      }

      setAuthorized(true);

      const { data, error: queryError } = await supabase
        .from("verifications")
        .select(
          "id, user_id, status, legal_name, document_type, document_path, payment_reference, paid_amount, currency, submitted_at, reviewed_at, reviewer_id, review_note, expires_at, created_at"
        )
        .order("created_at", { ascending: false });

      if (queryError) {
        throw queryError;
      }

      setRows((data || []) as VerificationRow[]);
    } catch (err) {
      console.error("Admin verification loading failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load verification applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesStatus =
        filter === "all" || row.status === filter;

      const matchesSearch =
        !term ||
        (row.legal_name || "").toLowerCase().includes(term) ||
        row.user_id.toLowerCase().includes(term) ||
        (row.payment_reference || "").toLowerCase().includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [rows, filter, search]);

  async function openDocument(row: VerificationRow) {
    if (!supabase || !row.document_path) return;

    setError("");
    setMessage("");
    setOpeningDocumentId(row.id);

    try {
      const { data, error: storageError } = await supabase.storage
        .from("verification-documents")
        .createSignedUrl(row.document_path, 600);

      if (storageError) {
        throw storageError;
      }

      if (!data?.signedUrl) {
        throw new Error("Could not generate a secure document link.");
      }

      setDocumentLinks((current) => ({
        ...current,
        [row.id]: data.signedUrl,
      }));
    } catch (err) {
      console.error("Document access failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not open this identity document."
      );
    } finally {
      setOpeningDocumentId("");
    }
  }

  async function reviewApplication(
    row: VerificationRow,
    decision: "approved" | "rejected"
  ) {
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    if (row.status !== "pending") {
      setError("Only pending applications can be reviewed here.");
      return;
    }

    if (!row.document_path) {
      setError("This application has no submitted identity document.");
      return;
    }

    const confirmed = window.confirm(
      decision === "approved"
        ? "Approve this verification application?"
        : "Reject this verification application?"
    );

    if (!confirmed) return;

    setProcessingId(row.id);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const reviewedAt = new Date();
      let expiresAt: string | null = null;

      if (decision === "approved") {
        const expiry = new Date(reviewedAt);
        expiry.setMonth(expiry.getMonth() + 1);
        expiresAt = expiry.toISOString();
      }

      const { data, error: updateError } = await supabase
        .from("verifications")
        .update({
          status: decision,
          reviewer_id: user.id,
          reviewed_at: reviewedAt.toISOString(),
          review_note: notes[row.id]?.trim() || null,
          expires_at: expiresAt,
        })
        .eq("id", row.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!data) {
        throw new Error(
          "This application may already have been reviewed. Refresh the page."
        );
      }

      setMessage(
        decision === "approved"
          ? "Application approved. Verification expires one calendar month from approval."
          : "Application rejected. Your review note has been saved."
      );

      await loadApplications();
    } catch (err) {
      console.error("Verification review failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not update this application."
      );
    } finally {
      setProcessingId("");
    }
  }

  const pendingCount = rows.filter(
    (row) => row.status === "pending"
  ).length;

  if (loading) {
    return (
      <main className="page-wrap">
        <div className="panel">Loading verification applications...</div>
      </main>
    );
  }

  return (
    <main className="page-wrap">
      <div style={{ maxWidth: 1100, margin: "auto" }}>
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
            <h1 className="page-title">Verification management</h1>
            <p className="muted">
              Review identity documents and manage member verification.
            </p>
          </div>

          <button
            className="button button-teal"
            onClick={loadApplications}
            disabled={loading}
          >
            Refresh applications
          </button>
        </div>

        {!authorized && (
          <div className="panel" style={{ marginTop: 22 }}>
            <p style={{ color: "crimson" }}>
              {error || "Administrator access required."}
            </p>
          </div>
        )}

        {authorized && (
          <>
            <div
              className="panel"
              style={{
                marginTop: 22,
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div>
                <p className="muted">Total applications</p>
                <h2>{rows.length}</h2>
              </div>

              <div>
                <p className="muted">Awaiting review</p>
                <h2>{pendingCount}</h2>
              </div>

              <div>
                <p className="muted">Approved</p>
                <h2>
                  {rows.filter((row) => row.status === "approved").length}
                </h2>
              </div>

              <div>
                <p className="muted">Rejected</p>
                <h2>
                  {rows.filter((row) => row.status === "rejected").length}
                </h2>
              </div>
            </div>

            <div className="panel" style={{ marginTop: 20 }}>
              <label htmlFor="verificationSearch">
                Search applications
              </label>
              <input
                id="verificationSearch"
                className="field"
                placeholder="Search by legal name, user ID or payment reference"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                style={{ marginTop: 8 }}
              />

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginTop: 18,
                }}
              >
                {statuses.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={
                      filter === status
                        ? "button button-teal"
                        : "button"
                    }
                    onClick={() => setFilter(status)}
                  >
                    {status === "all" ? "All" : statusLabel(status)}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                className="notice"
                style={{ marginTop: 18, color: "crimson" }}
                role="alert"
              >
                {error}
              </div>
            )}

            {message && (
              <div className="notice" style={{ marginTop: 18 }}>
                {message}
              </div>
            )}

            <div style={{ marginTop: 22 }}>
              {filteredRows.length === 0 ? (
                <div className="panel">
                  No applications found for this filter.
                </div>
              ) : (
                filteredRows.map((row) => (
                  <section
                    className="panel"
                    key={row.id}
                    style={{ marginBottom: 18 }}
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
                        <h2>
                          {row.legal_name || "Name not submitted"}
                        </h2>
                        <p className="muted" style={{ marginTop: 6 }}>
                          User ID: {row.user_id}
                        </p>
                        <p className="muted">
                          Application ID: {row.id}
                        </p>
                      </div>

                      <span
                        className="notice"
                        style={{
                          textTransform: "capitalize",
                          fontWeight: 600,
                        }}
                      >
                        {statusLabel(row.status)}
                      </span>
                    </div>

                    <div style={{ marginTop: 18 }}>
                      <p>
                        <strong>Document type:</strong>{" "}
                        {row.document_type || "Not provided"}
                      </p>
                      <p>
                        <strong>Submitted:</strong>{" "}
                        {formatDate(row.submitted_at)}
                      </p>
                      <p>
                        <strong>Payment reference:</strong>{" "}
                        {row.payment_reference || "Not available"}
                      </p>
                      <p>
                        <strong>Recorded payment:</strong>{" "}
                        {row.paid_amount ?? "Not available"}{" "}
                        {row.currency || ""}
                      </p>
                      <p>
                        <strong>Last reviewed:</strong>{" "}
                        {formatDate(row.reviewed_at)}
                      </p>
                      <p>
                        <strong>Verification expiry:</strong>{" "}
                        {formatDate(row.expires_at)}
                      </p>
                    </div>

                    {row.document_path ? (
                      <div style={{ marginTop: 18 }}>
                        {documentLinks[row.id] ? (
                          <a
                            href={documentLinks[row.id]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="button button-teal"
                          >
                            Open identity document
                          </a>
                        ) : (
                          <button
                            className="button button-teal"
                            onClick={() => openDocument(row)}
                            disabled={openingDocumentId === row.id}
                          >
                            {openingDocumentId === row.id
                              ? "Preparing secure link..."
                              : "View identity document"}
                          </button>
                        )}
                        <p className="muted" style={{ marginTop: 8 }}>
                          Secure document links expire after 10 minutes.
                        </p>
                      </div>
                    ) : (
                      <p className="muted" style={{ marginTop: 16 }}>
                        No identity document has been submitted.
                      </p>
                    )}

                    {row.review_note && (
                      <div className="notice" style={{ marginTop: 18 }}>
                        <strong>Previous review note:</strong>
                        <p>{row.review_note}</p>
                      </div>
                    )}

                    {row.status === "pending" && (
                      <div style={{ marginTop: 22 }}>
                        <label htmlFor={`note-${row.id}`}>
                          Administrator review note
                        </label>
                        <textarea
                          id={`note-${row.id}`}
                          className="field"
                          rows={3}
                          maxLength={1000}
                          placeholder="Optional feedback for the applicant..."
                          value={notes[row.id] || ""}
                          onChange={(event) =>
                            setNotes((current) => ({
                              ...current,
                              [row.id]: event.target.value,
                            }))
                          }
                          style={{ marginTop: 8 }}
                        />

                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            flexWrap: "wrap",
                            marginTop: 14,
                          }}
                        >
                          <button
                            className="button button-teal"
                            disabled={
                              processingId === row.id ||
                              !row.document_path
                            }
                            onClick={() =>
                              reviewApplication(row, "approved")
                            }
                          >
                            {processingId === row.id
                              ? "Saving..."
                              : "Approve application"}
                          </button>

                          <button
                            className="button"
                            disabled={
                              processingId === row.id ||
                              !row.document_path
                            }
                            onClick={() =>
                              reviewApplication(row, "rejected")
                            }
                          >
                            Reject application
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
