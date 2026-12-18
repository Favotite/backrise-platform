
"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function Profile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [roles, setRoles] = useState("");
  const [skills, setSkills] = useState("");

  useEffect(() => {
    async function loadProfile() {
      if (!supabase) {
        setMessage("Supabase is not configured. Please try again later.");
        setLoading(false);
        return;
      }

      const { data: { user }, error } = await supabase.auth.getUser();

      if (error || !user) {
        setLoading(false);
        return;
      }

      const metadata = user.user_metadata ?? {};

      setUserId(user.id);
      setEmail(user.email ?? "");
      setFullName(metadata.full_name ?? "");
      setHeadline(metadata.headline ?? "");
      setBio(metadata.bio ?? "");
      setLocation(metadata.location ?? "");
      setRoles(metadata.roles ?? "");
      setSkills(metadata.skills ?? "");
      setLoading(false);
    }

    loadProfile();
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: fullName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        location: location.trim(),
        roles: roles.trim(),
        skills: skills.trim(),
      },
    });

    setSaving(false);
    setMessage(
      error ? error.message : "Your profile has been updated successfully."
    );
  }

  if (loading) {
    return (
      <div className="page-wrap">
        <p className="muted">Loading profile...</p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="page-wrap">
        <h1 className="page-title">Your profile</h1>
        <p className="muted">
          {message || "Sign in to create and manage your Backrise profile."}
        </p>
        <div className="panel" style={{ maxWidth: 700, marginTop: 22 }}>
          <Link className="button button-dark" href="/login">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <h1 className="page-title">Your profile</h1>
      <p className="muted">
        Introduce yourself, share your experience and choose the roles you want
        to be discovered for.
      </p>

      <form
        onSubmit={saveProfile}
        className="panel"
        style={{ maxWidth: 700, marginTop: 22, display: "grid", gap: 16 }}
      >
        <div>
          <label className="field-label">Email address</label>
          <input className="input" value={email} disabled />
          <p className="muted" style={{ fontSize: 12 }}>
            Your account email address.
          </p>
        </div>

        <div>
          <label className="field-label">Full name</label>
          <input
            className="input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            required
          />
        </div>

        <div>
          <label className="field-label">Professional headline</label>
          <input
            className="input"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Founder, Software Developer, Investor"
          />
        </div>

        <div>
          <label className="field-label">About you</label>
          <textarea
            className="input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell the Backrise community about yourself..."
            rows={5}
          />
        </div>

        <div>
          <label className="field-label">Location</label>
          <input
            className="input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Ibadan, Nigeria"
          />
        </div>

        <div>
          <label className="field-label">
            Roles you&apos;re interested in
          </label>
          <input
            className="input"
            value={roles}
            onChange={(e) => setRoles(e.target.value)}
            placeholder="e.g. Investor, Mentor, Founder, Partner"
          />
          <p className="muted" style={{ fontSize: 12 }}>
            Separate multiple roles with commas.
          </p>
        </div>

        <div>
          <label className="field-label">Skills and experience</label>
          <textarea
            className="input"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="e.g. Marketing, finance, product design..."
            rows={3}
          />
        </div>

        {message && <p className="muted">{message}</p>}

        <button className="button button-dark" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </div>
  );
}
