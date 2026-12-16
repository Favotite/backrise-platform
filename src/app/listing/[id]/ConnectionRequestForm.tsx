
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

      const { data, error } = await supabase
        .from("connections")
        .select("id,status")
        .eq("listing_id", listingId)
        .eq("requester_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setMessage("Could not load your connection request.");
      } else if (data) {
        setExistingRequest(data as ExistingRequest);
      }

      setLoading(false);
    }

    loadRequest();

    return () => {
      active = false;
    };
  }, [listingId]);

  async function sendRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!supabase) {
      setMessage("Connection service is unavailable.");
      return;
    }

    if (!userId) {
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

    let error;

    if (
      existingRequest &&
      ["declined", "withdrawn"].includes(existingRequest.status)
    ) {
      const result = await supabase
        .from("connections")
        .update({
          introduction: cleanIntroduction,
          status: "pending",
          created_at: new Date().toISOString(),
        })
        .eq("id", existingRequest.id);

      error = result.error;

      if (!error) {
        setExistingRequest({
          id: existingRequest.id,
          status: "pending",
        });
      }
    } else if (!existingRequest) {
      const result = await supabase.from("connections").insert({
        listing_id: listingId,
        requester_id: userId,
        owner_id: ownerId,
        introduction: cleanIntroduction,
        status: "pending",
      });

      error = result.error;

      if (!error) {
        setExistingRequest({
          id: listingId,
          status: "pending",
        });
      }
    } else {
      setMessage("You already have an active connection request.");
      setSending(false);
      return;
    }

    if (error) {
      console.error("Connection request error:", error);

      if (error.code === "23505") {
        setMessage("You have already sent a request for this listing.");
      } else if (error.code === "42501") {
        setMessage("You are not permitted to perform this action.");
      } else {
        setMessage(error.message || "Could not send your request.");
      }

      setSending(false);
      return;
    }

    setIntroduction("");
    setMessage("Your connection request has been sent successfully.");
    setSending(false);
  }

  if (loading) {
    return <p>Checking connection status...</p>;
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
    return (
      <p className="text-sm text-gray-600">
        This is your listing.
      </p>
    );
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
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        Your connection request is awaiting a response.
      </p>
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
          Introduce yourself and explain how you could contribute or what
          you would like to discuss.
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
