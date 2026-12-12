import React from "react";

/**
 * Shared public marketing layout wrapping `/` and `/uniport`.
 * Scopes Google AdSense solely to public informational pages so authenticated
 * school workspaces, login pages, and the CBT exam room stay ad-free.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4201620230386890"
        crossOrigin="anonymous"
      />
      {children}
    </>
  );
}

