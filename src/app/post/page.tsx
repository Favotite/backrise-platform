
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function PostForm() {
  const params = useSearchParams();
  const offer = params.get("type") === "offer";

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    alert(
      "Connect Supabase and complete the database setup to publish listings. This demo form does not save data yet."
    );
  }

  return (
    <div className="page-wrap">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1 className="page-title">
          {offer ? "Share what you offer" : "Publish an idea"}
        </h1>

        <p className="muted">
          Tell the community what you&apos;re building or how you&apos;d like
          to contribute.
        </p>

        <label htmlFor="title">Listing title</label>
        <input
          id="title"
          className="field"
          required
          placeholder="A clear, specific title"
        />

        <label htmlFor="industry">Industry</label>
        <select id="industry" className="field" required>
          <option value="">Select an industry</option>
          <option>Agriculture</option>
          <option>Technology</option>
          <option>Education</option>
          <option>Energy</option>
          <option>Logistics</option>
          <option>Food</option>
          <option>Other</option>
        </select>

        <label htmlFor="stage">Business stage</label>
        <select id="stage" className="field" required>
          <option value="">Select a stage</option>
          <option>Idea stage</option>
          <option>Early stage</option>
          <option>Established</option>
        </select>

        <label htmlFor="summary">Public summary</label>
        <textarea
          id="summary"
          className="field"
          rows={5}
          required
          placeholder="Describe the opportunity without sharing confidential information."
        />

        <label htmlFor="support">What kind of support is needed?</label>
        <input
          id="support"
          className="field"
          placeholder="Investment, co-founder, developer, mentorship…"
        />

        <label htmlFor="location">Location</label>
        <input
          id="location"
          className="field"
          placeholder="e.g. Lagos, Nigeria"
        />

        <p className="muted">
          Keep sensitive plans and documents private. Publish only
          information you are comfortable sharing publicly.
        </p>

        <button className="button button-teal" type="submit">
          Continue
        </button>

        <p className="muted">
          You may need to <Link href="/login">sign in</Link> before publishing.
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
          <p className="muted">Loading form...</p>
        </div>
      }
    >
      <PostForm />
    </Suspense>
  );
}
