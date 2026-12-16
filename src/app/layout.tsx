
import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileNav from "./mobile-nav";
import CookieConsent from "@/components/CookieConsent";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: "Backrise — Ideas meet capital. Ambition meets opportunity.",
    template: "%s | Backrise",
  },
  description:
    "Discover business ideas, connect with founders, and find investors, co-founders, mentors and partners across Nigeria.",
  applicationName: "Backrise",
  openGraph: {
    type: "website",
    siteName: "Backrise",
    title: "Backrise — Ideas meet capital",
    description:
      "A discovery and connection platform for founders, investors and business partners.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Backrise — Ideas meet capital",
    description:
      "Connect with founders, investors and business partners.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
        <MobileNav />
        <CookieConsent />
      </body>
    </html>
  );
}
