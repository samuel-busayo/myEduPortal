import React from "react";
import { MarketingCookieBanner } from "@/components/marketing/MarketingCookieBanner";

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
 * Scopes Google AdSense and the NDPA cookie consent banner solely to public informational
 * pages so authenticated school workspaces, login pages, and the CBT exam room stay ad-free.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: CONSENT_INIT_SCRIPT }} />
      <script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4201620230386890"
        crossOrigin="anonymous"
      />
      {children}
      <MarketingCookieBanner />
    </>
  );
}
