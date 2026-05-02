import type { Metadata } from "next";
import "./globals.css";
import { cn } from "@/lib/utils";
// Fonts are now loaded via Google Fonts CDN in the HTML head to bypass Vercel build-time fetch errors.
const interVariable = "--font-inter";
const robotoVariable = "--font-roboto";
const outfitVariable = "--font-outfit";

export const metadata: Metadata = {
  title: "SchMgtPortal Management",
  description: "Phase 1 - Manage your school instantly.",
};

import { Toaster } from "sonner";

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
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
