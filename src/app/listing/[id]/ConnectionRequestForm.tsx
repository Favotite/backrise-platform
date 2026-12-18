
"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Props = {
  listingId: string;
  ownerId: string;
};

type ExistingRequest = {
  id: string;
  status: string;
};

export default function ConnectionRequestForm({
  listingId,
  ownerId,
}: Props) {
  const [userId, setUserId] = useState<string | null>(null);
  const [existingRequest, setExistingRequest] =
    useState<ExistingRequest | null>(null);
  const [introduction, setIntroduction] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [verificationRequired, setVerificationRequired] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadRequest() {
      if (!supabase) {
        if (active) {
          setMessage("Connection service is unavailable.");
          setLoading(false);
        }
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        setLoading(false);
        return;
      }

      setUserId(user.id);

      if (user.id === ownerId) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("connections")
        .select("id,status")
        .eq("listing_id", listingId)
        .eq("requester_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("Connection lookup error:", error);
        setMessage("Could not load your connection request.");
      } else if (data) {
        setExistingRequest(data as ExistingRequest);
      }

      setLoading(false);
    }

    void loadRequest();

    return () => {
      active = false;
    };
  }, [listingId, ownerId]);

  async function sendRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setVerificationRequired(false);

    if (!supabase || !userId) {
      setMessage("Please sign in to send a connection request.");
      return;
    }

    const cleanIntroduction = introduction.trim();

    if (cleanIntroduction.length < 20) {
      setMessage("Please write at least 20 characters.");
      return;
    }

    if (cleanIntroduction.length > 1000) {
      setMessage("Your introduction must not exceed 1,000 characters.");
      return;
    }

    setSending(true);

    try {
      const { data: isVerified, error: verificationError } =
        await supabase.rpc("is_user_verified", {
          target_user_id: userId,
        });

      if (verificationError) {
        throw new Error(
          "We could not check your verification status. Please try again."
        );
      }

      if (isVerified !== true) {
        setVerificationRequired(true);
        setMessage(
          "Identity verification is required before requesting protected access."
        );
        return;
      }

      if (
        existingRequest &&
        !["declined", "withdrawn"].includes(existingRequest.status)
      ) {
        setMessage("You already have an active connection request.");
        return;
      }

      if (existingRequest) {
        const { error } = await supabase
          .from("connections")
          .update({
            introduction: cleanIntroduction,
            status: "pending",
            created_at: new Date().toISOString(),
          })
          .eq("id", existingRequest.id);

        if (error) throw error;

        setExistingRequest({
          id: existingRequest.id,
          status: "pending",
        });
      } else {
        const { data, error } = await supabase
          .from("connections")
          .insert({
            listing_id: listingId,
            requester_id: userId,
            owner_id: ownerId,
            introduction: cleanIntroduction,
            status: "pending",
          })
          .select("id,status")
          .single();

        if (error) throw error;

        setExistingRequest(data as ExistingRequest);
      }

      setIntroduction("");
      setMessage("Your connection request has been sent successfully.");
    } catch (error) {
      console.error("Connection request error:", error);

      const dbError = error as { code?: string; message?: string };

      if (dbError.code === "23505") {
        setMessage("You have already sent a request for this listing.");
      } else if (dbError.code === "42501") {
        setMessage("You are not permitted to perform this action.");
      } else {
        setMessage(
          dbError.message || "Could not send your request. Please try again."
        );
      }
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <p className="muted">Checking connection status...</p>;
  }

  if (!userId) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-gray-600">
          Sign in to introduce yourself and request a connection.
        </p>
        <Link
          href="/login"
          className="inline-flex rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (userId === ownerId) {
    return <p className="muted">This is your listing.</p>;
  }

  if (existingRequest?.status === "accepted") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-green-700">
          Your connection request was accepted.
        </p>
        <Link
          href="/messages"
          className="inline-flex rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
        >
          Open messages
        </Link>
      </div>
    );
  }

  if (existingRequest?.status === "pending") {
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Your connection request is awaiting a response.
        </p>
        {message && <p className="muted">{message}</p>}
      </div>
    );
  }

  const isResubmission = Boolean(existingRequest);

  return (
    <form onSubmit={sendRequest} className="space-y-4">
      <div>
        <h3 className="font-semibold text-gray-900">
          {isResubmission ? "Send another request" : "Request a connection"}
        </h3>
        <p className="mt-1 text-sm text-gray-600">
          Introduce yourself and explain what you would like to discuss or
          contribute.
        </p>
      </div>

      <textarea
        value={introduction}
        onChange={(event) => setIntroduction(event.target.value)}
        placeholder="Hello, I came across your listing and would like to connect because..."
        rows={5}
        minLength={20}
        maxLength={1000}
        required
        className="w-full rounded-xl border border-gray-300 p-3 text-sm outline-none focus:border-gray-900"
      />

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>20–1,000 characters</span>
        <span>{introduction.length}/1000</span>
      </div>

      {message && (
        <p className="text-sm text-gray-700" role="status">
          {message}
        </p>
      )}

      {verificationRequired && (
        <Link
          href="/verification"
          className="inline-flex rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
        >
          Complete identity verification
        </Link>
      )}

      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-xl bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {sending
          ? "Sending..."
          : isResubmission
            ? "Resubmit connection request"
            : "Send connection request"}
      </button>
    </form>
  );
}
