
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Check,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import styles from "./page.module.css";
import { supabase } from "@/lib/supabase";

export default function Profile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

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
        setMessageType("error");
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

  const initials = useMemo(() => {
    const name = fullName.trim();
    if (!name) return "ME";

    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }, [fullName]);

  const roleList = roles
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const skillList = skills
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const completionItems = [
    Boolean(fullName.trim()),
    Boolean(headline.trim()),
    Boolean(bio.trim()),
    Boolean(location.trim()),
    roleList.length > 0,
    skillList.length > 0,
  ];

  const completion = Math.round(
    (completionItems.filter(Boolean).length / completionItems.length) * 100
  );

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured.");
      setMessageType("error");
      return;
    }

    if (fullName.trim().length < 2) {
      setMessage("Please enter your full name.");
      setMessageType("error");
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

    if (error) {
      setMessage(error.message);
      setMessageType("error");
      return;
    }

    setMessage("Your profile has been saved successfully.");
    setMessageType("success");
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Preparing your profile...</p>
        </div>
      </main>
    );
  }

  if (!userId) {
    return (
      <main className={styles.page}>
        <div className={styles.loginCard}>
          <div className={styles.avatar}>
            <UserRound size={30} />
          </div>
          <h1>Your professional profile</h1>
          <p>Sign in to introduce yourself to the Backrise community.</p>
          <Link href="/login" className={styles.primaryButton}>
            Sign in <ArrowUpRight size={17} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.heading}>
          <div>
            <div className={styles.eyebrow}>
              <Sparkles size={15} /> YOUR BACKRISE IDENTITY
            </div>
            <h1>My profile</h1>
            <p>
              Make a strong first impression. Tell people what you do,
              what you know and what you are looking for.
            </p>
          </div>

          <div className={styles.completion}>
            <span>PROFILE COMPLETION</span>
            <strong>{completion}%</strong>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>
        </header>

        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            <section className={styles.profileCard}>
              <div className={styles.cover}>
                <span>BACKRISE</span>
              </div>

              <div className={styles.avatarWrap}>
                <div className={styles.avatarLarge}>{initials}</div>
              </div>

              <div className={styles.identity}>
                <h2>{fullName || "Your name"}</h2>
                <p>{headline || "Your professional headline"}</p>

                {location && (
                  <span className={styles.location}>
                    <MapPin size={14} /> {location}
                  </span>
                )}
              </div>

              <div className={styles.cardDivider} />

              <div className={styles.profileStats}>
                <div>
                  <strong>{roleList.length}</strong>
                  <span>Roles</span>
                </div>
                <div>
                  <strong>{skillList.length}</strong>
                  <span>Skills</span>
                </div>
              </div>

              <div className={styles.previewLabel}>
                <ShieldCheck size={15} />
                Profile preview
              </div>
            </section>

            <section className={styles.tipCard}>
              <div className={styles.tipIcon}>
                <Sparkles size={18} />
              </div>
              <h3>Make your profile count</h3>
              <p>
                A clear introduction and relevant skills help other
                members understand how they could work with you.
              </p>
            </section>
          </aside>

          <section className={styles.editor}>
            <form onSubmit={saveProfile}>
              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <div>
                    <span className={styles.sectionNumber}>01</span>
                    <h2>Personal information</h2>
                    <p>Start with the basics.</p>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fullWidth}>
                    <label htmlFor="fullName">Full name</label>
                    <input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      maxLength={100}
                      required
                    />
                  </div>

                  <div className={styles.fullWidth}>
                    <label htmlFor="email">Email address</label>
                    <input
                      id="email"
                      value={email}
                      disabled
                      className={styles.disabledInput}
                    />
                    <small>Your registered account email.</small>
                  </div>

                  <div className={styles.fullWidth}>
                    <label htmlFor="location">Location</label>
                    <input
                      id="location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Lagos, Nigeria"
                      maxLength={100}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <div>
                    <span className={styles.sectionNumber}>02</span>
                    <h2>Professional introduction</h2>
                    <p>Give people a reason to connect with you.</p>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fullWidth}>
                    <label htmlFor="headline">Professional headline</label>
                    <input
                      id="headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="e.g. Startup Founder | Product Designer"
                      maxLength={120}
                    />
                    <small>
                      A short description that appears beneath your name.
                    </small>
                  </div>

                  <div className={styles.fullWidth}>
                    <label htmlFor="bio">About you</label>
                    <textarea
                      id="bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Share your background, experience, interests and what motivates you..."
                      rows={6}
                      maxLength={1500}
                    />
                    <small>{bio.length}/1500 characters</small>
                  </div>
                </div>
              </div>

              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <div>
                    <span className={styles.sectionNumber}>03</span>
                    <h2>What brings you to Backrise?</h2>
                    <p>Help members understand how you want to participate.</p>
                  </div>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fullWidth}>
                    <label htmlFor="roles">Roles and interests</label>
                    <input
                      id="roles"
                      value={roles}
                      onChange={(e) => setRoles(e.target.value)}
                      placeholder="e.g. Investor, Mentor, Founder, Partner"
                    />
                    <small>Separate each role with a comma.</small>

                    {roleList.length > 0 && (
                      <div className={styles.tags}>
                        {roleList.map((role, index) => (
                          <span key={`${role}-${index}`}>{role}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={styles.fullWidth}>
                    <label htmlFor="skills">Skills and experience</label>
                    <textarea
                      id="skills"
                      value={skills}
                      onChange={(e) => setSkills(e.target.value)}
                      placeholder="e.g. Financial analysis, marketing, software development, business strategy"
                      rows={4}
                    />
                    <small>
                      Separate skills with commas to create profile tags.
                    </small>

                    {skillList.length > 0 && (
                      <div className={styles.tags}>
                        {skillList.map((skill, index) => (
                          <span key={`${skill}-${index}`}>{skill}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {message && (
                <div
                  className={
                    messageType === "success"
                      ? styles.successMessage
                      : styles.errorMessage
                  }
                  role="status"
                >
                  {messageType === "success" && <Check size={17} />}
                  {message}
                </div>
              )}

              <div className={styles.formFooter}>
                <p>Your changes are saved to your Backrise account.</p>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saving}
                >
                  {saving ? "Saving changes..." : "Save my profile"}
                  {!saving && <ArrowUpRight size={17} />}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
