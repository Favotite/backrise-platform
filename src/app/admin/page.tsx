
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Stats = {
  listings: number;
  users: number;
  verifications: number;
  pendingVerifications: number;
};

export default function Admin() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [stats, setStats] = useState<Stats>({
    listings: 0,
    users: 0,
    verifications: 0,
    pendingVerifications: 0,
  });

  useEffect(() => {
    async function loadDashboard() {
      if (!supabase) {
        setMessage("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        setLoading(false);
        return;
      }

      setEmail(user.email ?? "");

      const metadata = user.app_metadata ?? {};
      const admin =
        metadata.role === "admin" ||
        metadata.is_admin === true ||
        (Array.isArray(metadata.roles) &&
          metadata.roles.includes("admin"));

      if (!admin) {
        setLoading(false);
        return;
      }

      setIsAdmin(true);

      const [
        listingsResult,
        usersResult,
        verificationsResult,
        pendingResult,
      ] = await Promise.all([
        supabase.from("listings").select("id", {
          count: "exact",
          head: true,
        }),
        supabase.from("profiles").select("id", {
          count: "exact",
          head: true,
        }),
        supabase.from("verifications").select("id", {
          count: "exact",
          head: true,
        }),
        supabase
          .from("verifications")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
      ]);

      const errors = [
        listingsResult.error,
        usersResult.error,
        verificationsResult.error,
        pendingResult.error,
      ].filter(Boolean);

      setStats({
        listings: listingsResult.count ?? 0,
        users: usersResult.count ?? 0,
        verifications: verificationsResult.count ?? 0,
        pendingVerifications: pendingResult.count ?? 0,
      });

      if (errors.length > 0) {
        setMessage(
          "Some statistics could not be loaded. Check your Supabase admin policies."
        );
      }

      setLoading(false);
    }

    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-wrap">
        <p className="muted">Loading administration dashboard...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">Administration</h1>

        <div className="notice" style={{ marginTop: 20 }}>
          <strong>Restricted area</strong>
          <p>
            You do not have administrator privileges to access this dashboard.
            Admin access must be assigned through trusted server-side controls.
          </p>
        </div>

        <div className="panel" style={{ marginTop: 20 }}>
          {email ? (
            <p>Signed in as {email}</p>
          ) : (
            <p>
              You need to sign in with an authorised administrator account.
            </p>
          )}

          <Link className="button button-dark" href="/login">
            Sign in
          </Link>

          <p style={{ marginTop: 12 }}>
            <Link href="/">Return to Backrise</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <h1 className="page-title">Administration</h1>

      <p className="muted">
        Backrise platform overview and management.
      </p>

      <div className="notice" style={{ marginTop: 20 }}>
        Welcome, administrator: {email}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 16,
          marginTop: 24,
        }}
      >
        <div className="panel">
          <p className="muted">Total users</p>
          <h2 style={{ fontSize: 30 }}>{stats.users}</h2>
        </div>

        <div className="panel">
          <p className="muted">Published listings</p>
          <h2 style={{ fontSize: 30 }}>{stats.listings}</h2>
        </div>

        <div className="panel">
          <p className="muted">Verification records</p>
          <h2 style={{ fontSize: 30 }}>{stats.verifications}</h2>
        </div>

        <div className="panel">
          <p className="muted">Awaiting review</p>
          <h2 style={{ fontSize: 30, color: "#d97706" }}>
            {stats.pendingVerifications}
          </h2>
          <Link href="/admin/verifications">
            Review applications
          </Link>
        </div>
      </div>

      {message && (
        <div className="notice" style={{ marginTop: 20 }}>
          {message}
        </div>
      )}

      <h2 style={{ marginTop: 32, marginBottom: 16 }}>
        Platform management
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
        }}
      >
        <div className="panel">
          <h3>User management</h3>
          <p className="muted">
            Monitor registered users and their platform activity.
          </p>
          <Link href="/admin/users">Manage users</Link>
        </div>

        <div className="panel">
          <h3>Listing management</h3>
          <p className="muted">
            Review ideas and support offers published on Backrise.
          </p>
          <Link href="/admin/listings">Manage listings</Link>
        </div>

        <div className="panel">
          <h3>Verification management</h3>
          <p className="muted">
            Review submitted identity documents and approve or reject
            applications.
          </p>
          <Link href="/admin/verifications">
            Manage verifications
          </Link>
        </div>

        <div className="panel">
          <h3>Platform activity</h3>
          <p className="muted">
            Review connections, messages and notifications.
          </p>
          <Link href="/connections">View connections</Link>
        </div>
      </div>

      <div className="notice" style={{ marginTop: 24 }}>
        Admin dashboard access must also be enforced through server-side
        authorization and Supabase Row Level Security policies. This
        page&apos;s client-side check is not a security boundary.
      </div>
    </div>
  );
}
