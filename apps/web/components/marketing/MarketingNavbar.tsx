"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, ArrowRight, ExternalLink, LogIn, Laptop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SchoolPortalFinderModal } from "./SchoolPortalFinderModal";

const NAV_LINKS = [
  { label: "Platform", href: "/#platform" },
  { label: "Role Workspaces", href: "/#roles" },
  { label: "CBT & UniPort", href: "/#uniport" },
  { label: "Onboarding", href: "/#onboarding" },
  { label: "FAQ", href: "/#faq" },
];

export function MarketingNavbar() {
  const [finderOpen, setFinderOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-[#FAF9F5]/95 backdrop-blur-md">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <Image
              src="/schmgt_logo.png"
              alt="SchMgtPortal Logo"
              width={36}
              height={36}
              priority
              className="object-contain"
              style={{ height: "36px", width: "auto" }}
            />
            <div className="flex flex-col">
              <span className="font-bold text-base sm:text-lg tracking-tight text-primary leading-none">
                SchMgtPortal
              </span>
              <span className="hidden xl:block text-[10px] font-medium text-slate-500 mt-0.5 tracking-wide">
                by GenAlpha EdTech
              </span>
            </div>
          </Link>

          {/* Desktop Center Nav */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-slate-600 hover:text-primary transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <a
              href="https://demo.schmgtportal.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-600 hover:text-primary transition-colors"
            >
              Live Demo
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFinderOpen(true)}
              className="h-9 px-3.5 rounded-lg border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 mr-1.5 text-primary" />
              School Sign In
            </Button>

            <Button
              size="sm"
              className="h-9 px-4 rounded-lg bg-primary text-white hover:bg-primary/90 font-semibold text-xs sm:text-sm shadow-sm"
              asChild
            >
              <Link href="/register">
                Get Started
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Link>
            </Button>
          </div>

          {/* Mobile Compact Actions + Drawer */}
          <div className="flex md:hidden items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFinderOpen(true)}
              className="h-9 px-3 rounded-lg border-slate-300 bg-white text-slate-800 font-semibold text-xs"
            >
              Sign In
            </Button>

            {mounted ? (
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Toggle navigation menu" className="h-9 w-9">
                    <Menu className="h-5 w-5 text-slate-800" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[300px] sm:w-[340px] bg-white flex flex-col justify-between p-6">
                  <div className="space-y-6">
                    <SheetTitle className="text-left font-bold text-lg text-primary flex items-center gap-2">
                      <Image
                        src="/schmgt_logo.png"
                        alt="SchMgtPortal"
                        width={28}
                        height={28}
                        className="object-contain"
                      />
                      SchMgtPortal
                    </SheetTitle>

                    <nav className="flex flex-col space-y-1 border-t border-slate-100 pt-4">
                      {NAV_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="py-2.5 px-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary transition-colors"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <Link
                        href="/uniport"
                        onClick={() => setMobileOpen(false)}
                        className="py-2.5 px-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary transition-colors flex items-center gap-2"
                      >
                        <Laptop className="h-4 w-4 text-primary" />
                        Download UniPort App
                      </Link>
                    </nav>
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMobileOpen(false);
                        setFinderOpen(true);
                      }}
                      className="w-full h-10 rounded-xl border-slate-300 font-semibold text-sm justify-center"
                    >
                      <LogIn className="h-4 w-4 mr-2 text-primary" />
                      Find School Login
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full h-10 rounded-xl border-slate-200 font-semibold text-sm"
                      asChild
                    >
                      <a
                        href="https://demo.schmgtportal.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                      >
                        View Live Demo
                        <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                      </a>
                    </Button>

                    <Button
                      className="w-full h-11 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-sm"
                      asChild
                    >
                      <Link href="/register" onClick={() => setMobileOpen(false)}>
                        Create Free School Portal
                        <ArrowRight className="h-4 w-4 ml-1.5" />
                      </Link>
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <Button variant="ghost" size="icon" aria-label="Toggle navigation menu" className="h-9 w-9">
                <Menu className="h-5 w-5 text-slate-800" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <SchoolPortalFinderModal open={finderOpen} onOpenChange={setFinderOpen} />
    </>
  );
}

