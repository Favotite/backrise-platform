
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  try {
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!paystackSecret || !supabaseUrl || !supabaseAnonKey || !serviceKey) {
      return NextResponse.json(
        { error: "Payment verification is not configured." },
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

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to verify your payment." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reference = body?.reference;

    if (typeof reference !== "string" || !reference.startsWith("br_")) {
      return NextResponse.json(
        { error: "Invalid payment reference." },
        { status: 400 }
      );
    }

    const verifyResponse = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
        },
        cache: "no-store",
      }
    );

    const verifyData = await verifyResponse.json();

    if (
      !verifyResponse.ok ||
      !verifyData.status ||
      verifyData.data?.status !== "success" ||
      verifyData.data?.reference !== reference ||
      verifyData.data?.currency !== "NGN"
    ) {
      return NextResponse.json(
        { error: "Paystack could not confirm this payment." },
        { status: 400 }
      );
    }

    const params = new URLSearchParams({
      reference: `eq.${reference}`,
      user_id: `eq.${user.id}`,
      select: "id,user_id,purpose,listing_id,amount_minor,currency,status",
    });

    const paymentResponse = await fetch(
      `${supabaseUrl}/rest/v1/payments?${params.toString()}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        cache: "no-store",
      }
    );

    const payments = await paymentResponse.json();

    if (!paymentResponse.ok || !Array.isArray(payments) || !payments.length) {
      return NextResponse.json(
        { error: "No matching payment record was found." },
        { status: 404 }
      );
    }

    const payment = payments[0];

    if (
      Number(verifyData.data.amount) !== payment.amount_minor ||
      verifyData.data.currency !== payment.currency
    ) {
      return NextResponse.json(
        { error: "Payment amount or currency does not match." },
        { status: 400 }
      );
    }

    if (payment.status !== "success") {
      const completeResponse = await fetch(
        `${supabaseUrl}/rest/v1/rpc/complete_backrise_payment`,
        {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_reference: reference,
            p_user_id: user.id,
          }),
          cache: "no-store",
        }
      );

      if (!completeResponse.ok) {
        console.error(
          "Payment completion failed:",
          await completeResponse.text()
        );

        return NextResponse.json(
          {
            error:
              "Payment was received but its Backrise update failed. Please contact support.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      status: "success",
      reference,
      purpose: payment.purpose,
      message:
        payment.purpose === "verification"
          ? "Payment confirmed. Your verification is pending review."
          : "Payment confirmed. Your listing promotion has been activated.",
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "An unexpected verification error occurred." },
      { status: 500 }
    );
  }
}
