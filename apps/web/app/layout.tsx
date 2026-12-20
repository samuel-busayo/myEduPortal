import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : "https://schmgtportal.com"),
  title: {
    default: "SchMgtPortal | Cloud Portal & SchMgt UniPort Native Suite",
    template: "%s | SchMgtPortal",
  },
  description: "Launch your single or multi-campus school portal in minutes and empower Directors, Administrators, Teachers, Parents, and Students with SchMgt UniPort — featuring offline operations with auto-sync, 6-stage automated report sheets, fee billing, and an isolated CBT Exam Room on Web, Windows, and Android.",
  keywords: ["School Management System", "SchMgt UniPort", "Multi-Campus School Portal", "Offline School Software", "CBT App", "Parent Portal", "GenAlpha EdTech Solution", "Education Software"],
  authors: [{ name: "GenAlpha EdTech Solution LTD", url: "https://schmgtportal.com" }],
  creator: "GenAlpha EdTech Solution LTD",
  publisher: "GenAlpha EdTech Solution LTD",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "SchMgtPortal | Cloud Portal & SchMgt UniPort Native App",
    description: "Run your entire school across Web, Windows, and Android with offline-first academic sync, multi-campus oversight, lesson notes, parent ward portals, automated reports, and a secure CBT Exam Room.",
    siteName: "SchMgtPortal",
    images: [{
      url: "/opengraph-image",
      width: 1200,
      height: 630,
      alt: "SchMgtPortal & SchMgt UniPort — Complete K-12 School & Exam Platform",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SchMgtPortal & SchMgt UniPort | Unified EdTech Suite",
    description: "Manage single or multi-campus schools across Web, Windows, and Android with offline sync and integrated CBT exams. Built by GenAlpha EdTech Solution LTD.",
    images: ["/twitter-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
};

import { Suspense } from "react";
import { Toaster } from "sonner";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { TopProgressBar } from "@/components/navigation-progress";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(
        "min-h-screen bg-background font-sans antialiased",
        geistSans.variable,
        geistMono.variable
      )}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
        <Toaster position="top-center" richColors />
        <SpeedInsights />
      </body>
    </html>
  );
}
