
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import styles from "./page.module.css";

type VerificationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired";

type VerificationRecord = {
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
  document_url?: string | null;
};

type FilterStatus = "pending" | "approved" | "rejected" | "expired" | "all";

const filters: { label: string; value: FilterStatus }[] = [
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Expired", value: "expired" },
  { label: "All applications", value: "all" },
];

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDocumentType(value: string | null) {
  if (!value) return "Identity document";

  const labels: Record<string, string> = {
    national_id: "National ID",
    nin_slip: "NIN slip",
    passport: "International passport",
    drivers_license: "Driver's licence",
  };

  return labels[value] ?? value.replaceAll("_", " ");
}

function getExpiryDate() {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString();
}

export default function AdminVerificationsPage() {
  const [loading, setLoading] = useState(true);
  const [authorised, setAuthorised] = useState(false);
  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("pending");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadApplications = useCallback(async () => {
    // Capture and narrow the nullable Supabase client.
    const client = supabase;

    if (!client) {
      setMessage("Supabase is not configured. Check your environment variables.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (userError || !user) {
        setAuthorised(false);
        setLoading(false);
        return;
      }

      const { data: adminResult, error: adminError } =
        await client.rpc("is_backrise_admin");

      if (adminError || adminResult !== true) {
        setAuthorised(false);
        setLoading(false);
        return;
      }

      setAuthorised(true);

      const { data, error } = await client
        .from("verifications")
        .select(
          "id, user_id, status, legal_name, document_type, document_path, payment_reference, paid_amount, currency, submitted_at, reviewed_at, reviewer_id, review_note, expires_at"
        )
        .order("submitted_at", { ascending: false });

      if (error) {
        throw error;
      }

      const applications = (data ?? []) as VerificationRecord[];

      // Generate short-lived links for documents in the private bucket.
      const applicationsWithDocuments = await Promise.all(
        applications.map(async (record) => {
          if (!record.document_path) {
            return { ...record, document_url: null };
          }

          const { data: signedData, error: signedError } =
            await client.storage
              .from("verification-documents")
              .createSignedUrl(record.document_path, 600);

          if (signedError) {
            console.error(
              "Could not create document link:",
              signedError.message
            );

            return { ...record, document_url: null };
          }

          return {
            ...record,
            document_url: signedData.signedUrl,
          };
        })
      );

      setRecords(applicationsWithDocuments);
    } catch (error) {
      console.error("Verification dashboard error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not load verification applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const stats = useMemo(() => {
    return {
      total: records.length,
      pending: records.filter((item) => item.status === "pending").length,
      approved: records.filter((item) => item.status === "approved").length,
      rejected: records.filter((item) => item.status === "rejected").length,
      expired: records.filter((item) => item.status === "expired").length,
    };
  }, [records]);

  const visibleRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesFilter =
        filter === "all" || record.status === filter;

      const matchesSearch =
        !query ||
        (record.legal_name ?? "").toLowerCase().includes(query) ||
        record.user_id.toLowerCase().includes(query) ||
        (record.document_type ?? "").toLowerCase().includes(query) ||
        (record.payment_reference ?? "").toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [records, filter, search]);

  async function reviewApplication(
    record: VerificationRecord,
    decision: "approved" | "rejected"
  ) {
    const client = supabase;

    if (!client) {
      setMessage("Supabase is not configured.");
      return;
    }

    if (record.status !== "pending") {
      setMessage("This application is no longer pending review.");
      return;
    }

    const note = (reviewNotes[record.id] ?? "").trim();

    if (decision === "rejected" && !note) {
      setMessage("Please provide a review note explaining the rejection.");
      return;
    }

    const confirmed = window.confirm(
      decision === "approved"
        ? `Approve the verification application for ${record.legal_name ?? "this user"}?`
        : `Reject the verification application for ${record.legal_name ?? "this user"}?`
    );

    if (!confirmed) return;

    setBusyId(record.id);
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (userError || !user) {
        throw new Error("Your administrator session has expired. Sign in again.");
      }

      const updateValues =
        decision === "approved"
          ? {
              status: "approved" as const,
              reviewer_id: user.id,
              reviewed_at: new Date().toISOString(),
              review_note: note || null,
              expires_at: getExpiryDate(),
            }
          : {
              status: "rejected" as const,
              reviewer_id: user.id,
              reviewed_at: new Date().toISOString(),
              review_note: note,
              expires_at: null,
            };

      const { data, error } = await client
        .from("verifications")
        .update(updateValues)
        .eq("id", record.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "The application was not updated. It may already have been reviewed, or your admin permissions may not allow this action."
        );
      }

      setMessage(
        decision === "approved"
          ? "Verification application approved successfully."
          : "Verification application rejected."
      );

      setReviewNotes((current) => ({
        ...current,
        [record.id]: "",
      }));

      await loadApplications();
    } catch (error) {
      console.error("Could not review application:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while reviewing this application."
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Loading verification applications...</div>
      </main>
    );
  }

  if (!authorised) {
    return (
      <main className={styles.page}>
        <div className={styles.accessPanel}>
          <h1>Restricted area</h1>
          <p>
            You need an authorised administrator account to access
            verification applications.
          </p>
          {message && <p className={styles.error}>{message}</p>}
          <Link href="/login" className={styles.primaryButton}>
            Sign in
          </Link>
          <Link href="/admin" className={styles.backLink}>
            Back to administration
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.topBar}>
        <div>
          <Link href="/admin" className={styles.backLink}>
            ← Administration
          </Link>
          <h1>Verification applications</h1>
          <p>
            Review identity verification submissions and manage their status.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => void loadApplications()}
        >
          Refresh applications
        </button>
      </div>

      {message && (
        <div className={styles.notice} role="status">
          {message}
        </div>
      )}

      <section className={styles.statsGrid} aria-label="Verification statistics">
        <div className={styles.statCard}>
          <span>Total applications</span>
          <strong>{stats.total}</strong>
        </div>
        <div className={styles.statCard}>
          <span>Pending review</span>
          <strong className={styles.pendingNumber}>{stats.pending}</strong>
        </div>
        <div className={styles.statCard}>
          <span>Approved</span>
          <strong className={styles.approvedNumber}>{stats.approved}</strong>
        </div>
        <div className={styles.statCard}>
          <span>Rejected</span>
          <strong>{stats.rejected}</strong>
        </div>
        <div className={styles.statCard}>
          <span>Expired</span>
          <strong>{stats.expired}</strong>
        </div>
      </section>

      <section className={styles.applicationsSection}>
        <div className={styles.toolbar}>
          <div className={styles.filters}>
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                className={
                  filter === item.value
                    ? styles.activeFilter
                    : styles.filterButton
                }
                onClick={() => setFilter(item.value)}
              >
                {item.label}
                {item.value === "pending" && (
                  <span className={styles.filterCount}>{stats.pending}</span>
                )}
              </button>
            ))}
          </div>

          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search name, user ID or reference..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search verification applications"
          />
        </div>

        <div className={styles.resultsHeading}>
          <h2>Applications</h2>
          <span>{visibleRecords.length} result(s)</span>
        </div>

        {visibleRecords.length === 0 ? (
          <div className={styles.emptyState}>
            <h3>No applications found</h3>
            <p>
              {search
                ? "Try another search term."
                : "There are no applications in this category right now."}
            </p>
          </div>
        ) : (
          <div className={styles.applicationList}>
            {visibleRecords.map((record) => (
              <article className={styles.applicationCard} key={record.id}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3>{record.legal_name || "Name not provided"}</h3>
                    <p>{formatDocumentType(record.document_type)}</p>
                  </div>

                  <span
                    className={`${styles.status} ${
                      styles[record.status] ?? ""
                    }`}
                  >
                    {record.status}
                  </span>
                </div>

                <div className={styles.detailsGrid}>
                  <div>
                    <span className={styles.detailLabel}>User ID</span>
                    <span className={styles.detailValue}>{record.user_id}</span>
                  </div>

                  <div>
                    <span className={styles.detailLabel}>Submitted</span>
                    <span className={styles.detailValue}>
                      {formatDate(record.submitted_at)}
                    </span>
                  </div>

                  <div>
                    <span className={styles.detailLabel}>Payment reference</span>
                    <span className={styles.detailValue}>
                      {record.payment_reference || "—"}
                    </span>
                  </div>

                  <div>
                    <span className={styles.detailLabel}>Last reviewed</span>
                    <span className={styles.detailValue}>
                      {formatDate(record.reviewed_at)}
                    </span>
                  </div>

                  <div>
                    <span className={styles.detailLabel}>Verification expiry</span>
                    <span className={styles.detailValue}>
                      {formatDate(record.expires_at)}
                    </span>
                  </div>
                </div>

                <div className={styles.documentArea}>
                  <span className={styles.detailLabel}>Identity document</span>

                  {record.document_url ? (
                    <a
                      href={record.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.documentLink}
                    >
                      View submitted document ↗
                    </a>
                  ) : (
                    <span className={styles.missingDocument}>
                      Document unavailable or not uploaded
                    </span>
                  )}
                </div>

                {record.review_note && (
                  <div className={styles.previousNote}>
                    <strong>Previous review note</strong>
                    <p>{record.review_note}</p>
                  </div>
                )}

                {record.status === "pending" && (
                  <div className={styles.reviewArea}>
                    <label htmlFor={`note-${record.id}`}>
                      Review note (optional for approval, required for rejection)
                    </label>

                    <textarea
                      id={`note-${record.id}`}
                      rows={3}
                      placeholder="Add a note about this application..."
                      value={reviewNotes[record.id] ?? ""}
                      onChange={(event) =>
                        setReviewNotes((current) => ({
                          ...current,
                          [record.id]: event.target.value,
                        }))
                      }
                    />

                    <div className={styles.actionButtons}>
                      <button
                        type="button"
                        className={styles.approveButton}
                        disabled={busyId === record.id}
                        onClick={() =>
                          void reviewApplication(record, "approved")
                        }
                      >
                        {busyId === record.id
                          ? "Processing..."
                          : "Approve application"}
                      </button>

                      <button
                        type="button"
                        className={styles.rejectButton}
                        disabled={busyId === record.id}
                        onClick={() =>
                          void reviewApplication(record, "rejected")
                        }
                      >
                        {busyId === record.id
                          ? "Processing..."
                          : "Reject application"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
