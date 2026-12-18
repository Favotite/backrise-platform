
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const env = readFileSync(".env.local", "utf8");

function getEnv(name) {
  const match = env.match(new RegExp(`^${name}=(.*)$`, "m"));
  return match?.[1]?.trim().replace(/^["']|["']$/g, "");
}

const supabase = createClient(
  getEnv("NEXT_PUBLIC_SUPABASE_URL"),
  getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
);

const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;
const listingId = process.env.TEST_LISTING_ID;

if (!email || !password || !listingId) {
  console.error("Missing TEST_EMAIL, TEST_PASSWORD or TEST_LISTING_ID.");
  process.exit(1);
}

const { error: loginError } = await supabase.auth.signInWithPassword({
  email,
  password,
});

if (loginError) {
  console.error("Test account login failed:", loginError.message);
  process.exit(1);
}

const { error } = await supabase.rpc("record_listing_view", {
  p_listing_id: listingId,
});

if (error) {
  console.error("View recording failed:", error.message);
  process.exit(1);
}

console.log("Test view submitted successfully.");

await supabase.auth.signOut();
