
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

type NotificationRecord = {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  body: string | null;
  listing_id: string | null;
};

function safeSecretMatch(received: string, expected: string) {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

function getNotificationUrl(record: NotificationRecord) {
  switch (record.type) {
    case "new_message":
    case "message":
      return "/messages";

    case "connection_request":
    case "connection_accepted":
    case "connection_declined":
      return "/connections";

    case "verification_approved":
    case "verification_rejected":
      return "/verification";

    case "promotion_activated":
      return record.listing_id
        ? `/listing/${record.listing_id}`
        : "/discover";

    default:
      return "/notifications";
  }
}

function isAllowedPushEndpoint(value: string) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return false;

    const host = url.hostname.toLowerCase();

    return (
      host === "fcm.googleapis.com" ||
      host.endsWith(".push.services.mozilla.com") ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com")
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.PUSH_WEBHOOK_SECRET;
    const received = request.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "");

    if (!secret || !received || !safeSecretMatch(received, secret)) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT;

    if (
      !supabaseUrl ||
      !serviceRoleKey ||
      !publicKey ||
      !privateKey ||
      !subject
    ) {
      return NextResponse.json(
        { error: "Push sender configuration is incomplete" },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    webpush.setVapidDetails(subject, publicKey, privateKey);

    const payload = await request.json();

    if (
      payload.type !== "INSERT" ||
      payload.table !== "notifications" ||
      payload.schema !== "public"
    ) {
      return NextResponse.json({ ignored: true });
    }

    const record = payload.record as NotificationRecord;

    if (!record?.id || !record?.user_id) {
      return NextResponse.json(
        { error: "Invalid notification record" },
        { status: 400 }
      );
    }

    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", record.user_id);

    if (error) throw error;

    if (!subscriptions?.length) {
      return NextResponse.json({
        sent: 0,
        message: "No registered devices for this user",
      });
    }

    const message = JSON.stringify({
      title: record.title || "Backrise",
      body: record.body || "You have a new notification.",
      url: getNotificationUrl(record),
      tag: `backrise-${record.id}`,
    });

    let sent = 0;
    let failed = 0;
    let removed = 0;

    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        if (!isAllowedPushEndpoint(item.endpoint)) {
          failed++;
          return;
        }

        const subscription = {
          endpoint: item.endpoint,
          keys: {
            p256dh: item.p256dh,
            auth: item.auth,
          },
        };

        try {
          await webpush.sendNotification(
            subscription,
            message,
            { TTL: 86400 }
          );

          sent++;
        } catch (error: unknown) {
          const statusCode =
            typeof error === "object" &&
            error !== null &&
            "statusCode" in error
              ? Number(error.statusCode)
              : 0;

          if (statusCode === 404 || statusCode === 410) {
            const { error: deleteError } = await supabase
              .from("push_subscriptions")
              .delete()
              .eq("endpoint", item.endpoint)
              .eq("user_id", record.user_id);

            if (deleteError) throw deleteError;
            removed++;
          } else {
            failed++;
          }
        }
      })
    );

    const unexpectedFailures = results.filter(
      (result) => result.status === "rejected"
    ).length;

    return NextResponse.json({
      success: true,
      sent,
      failed: failed + unexpectedFailures,
      removed,
    });
  } catch (error) {
    console.error("Push sender error:", error);

    return NextResponse.json(
      { error: "Unable to send push notification" },
      { status: 500 }
    );
  }
}
