
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!secret || !supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: "Payment service is not configured." },
        { status: 503 }
      );
    }

    const cookieStore = await cookies();

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options: Parameters<typeof cookieStore.set>[2];
          }[]
        ) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: "Please sign in before making a payment." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const purpose = body?.purpose;

    if (!["verification", "promotion"].includes(purpose)) {
      return NextResponse.json(
        { error: "Invalid payment purpose." },
        { status: 400 }
      );
    }

    const listingId =
      purpose === "promotion" ? body?.listing_id : null;

    if (
      purpose === "promotion" &&
      (typeof listingId !== "string" || !listingId)
    ) {
      return NextResponse.json(
        { error: "A listing is required for promotion." },
        { status: 400 }
      );
    }

    const amount = purpose === "verification" ? 500000 : 50000;
    const reference = `br_${crypto.randomUUID()}`;

    const { error: paymentError } = await supabase.rpc(
      "create_pending_payment",
      {
        p_purpose: purpose,
        p_reference: reference,
        p_listing_id: listingId,
        p_amount_minor: amount,
        p_currency: "NGN",
      }
    );

    if (paymentError) {
      console.error("Payment record creation failed:", paymentError);
      return NextResponse.json(
        { error: "Could not create payment record." },
        { status: 400 }
      );
    }

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const response = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: user.email,
          amount,
          currency: "NGN",
          reference,
          callback_url: `${siteUrl}/payments/callback`,
        }),
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok || !data.status) {
      console.error("Paystack initialization failed:", data.message);
      return NextResponse.json(
        { error: data.message || "Could not start checkout." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorization_url: data.data.authorization_url,
      reference: data.data.reference,
    });
  } catch (error) {
    console.error("Payment initialization error:", error);
    return NextResponse.json(
      { error: "An unexpected payment error occurred." },
      { status: 500 }
    );
  }
}
