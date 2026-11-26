import type { Metadata } from "next";
import "./globals.css";
import { cn } from "@/lib/utils";
// Fonts are now loaded via Google Fonts CDN in the HTML head to bypass Vercel build-time fetch errors.
const interVariable = "--font-inter";
const robotoVariable = "--font-roboto";
const outfitVariable = "--font-outfit";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : "https://schmgtportal.com"),
  title: {
    default: "SchMgtPortal | The Intelligent School Management Engine",
    template: "%s | SchMgtPortal",
  },
  description: "Create your dedicated school portal instantly. Manage students, teachers, reports, and conduct robust CBT exams with zero technical setup. A product of GenAlpha EdTech Solution LTD.",
  keywords: ["School Management System", "EdTech", "CBT App", "Computer Based Test", "Student Portal", "GenAlpha EdTech Solution", "Instant School Portal", "Education Software"],
  authors: [{ name: "GenAlpha EdTech Solution LTD", url: "https://genalphaedtech.com" }],
  creator: "GenAlpha EdTech Solution LTD",
  publisher: "GenAlpha EdTech Solution LTD",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "SchMgtPortal | Instant School Management System",
    description: "Launch your dedicated school portal in minutes. Seamlessly manage academic records, reports, and run robust offline-capable CBT exams.",
    siteName: "SchMgtPortal",
    images: [{
      url: "/schmgt_logo.png",
      width: 800,
      height: 600,
      alt: "SchMgtPortal Logo",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SchMgtPortal | Intelligent EdTech Software",
    description: "Manage your school instantly and run robust CBT exams. Built by GenAlpha EdTech Solution LTD.",
    images: ["/schmgt_logo.png"],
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body className={cn(
        "min-h-screen bg-background font-sans antialiased",
        interVariable,
        robotoVariable,
        outfitVariable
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
