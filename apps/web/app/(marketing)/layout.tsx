import React from "react";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingCookieBanner } from "@/components/marketing/MarketingCookieBanner";
import { cn } from "@/lib/utils";

const marketingDisplay = localFont({
  src: "../fonts/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-marketing-display",
  display: "swap",
});

const marketingBody = localFont({
  src: "../fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-marketing-body",
  display: "swap",
});

const marketingMono = localFont({
  src: "../fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-marketing-mono",
  display: "swap",
});

export const metadata: Metadata = {
  other: {
    "google-adsense-account": "ca-pub-4201620230386890",
  },
};

const CONSENT_INIT_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('consent', 'default', {
  'ad_storage': 'denied',
  'ad_user_data': 'denied',
  'ad_personalization': 'denied',
  'analytics_storage': 'denied',
  'wait_for_update': 500
});
window.adsbygoogle = window.adsbygoogle || [];
window.adsbygoogle.requestNonPersonalizedAds = 1;
`;

/**
 * Shared public marketing layout wrapping `/` and `/uniport`.
 * Emits AdSense ownership verification metadata, Stitch display/body/mono typography tokens,
 * unified MarketingNavbar/MarketingFooter chrome, and NDPA cookie consent isolation while keeping authenticated school portals ad-free.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        marketingDisplay.variable,
        marketingBody.variable,
        marketingMono.variable,
        "min-h-screen flex flex-col font-[family-name:var(--font-marketing-body)] text-[#172B4D] bg-white antialiased"
      )}
    >
      <script dangerouslySetInnerHTML={{ __html: CONSENT_INIT_SCRIPT }} />
      <script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4201620230386890"
        crossOrigin="anonymous"
      />
      <MarketingNavbar />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
      <MarketingCookieBanner />
    </div>
  );
}
