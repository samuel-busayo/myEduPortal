"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, ArrowRight, ExternalLink, LogIn, Laptop, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";
import { SchoolPortalFinderModal } from "./SchoolPortalFinderModal";

const NAV_LINKS = [
  { label: "Platform", href: "/#platform" },
  { label: "Roles", href: "/#roles" },
  { label: "Reports & CBT", href: "/#evidence" },
  { label: "UniPort App", href: "/#uniport" },
  { label: "Trial & Billing", href: "/#onboarding" },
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
      <header className="sticky top-0 z-50 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] lg:h-[76px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 min-h-[44px]">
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
              <span className="font-[family-name:var(--font-marketing-display)] font-extrabold text-base sm:text-lg tracking-tight text-[#092957] leading-none">
                SchMgtPortal
              </span>
              <span className="hidden xl:block text-[10px] font-semibold text-[#607086] mt-0.5 tracking-wide">
                by GenAlpha EdTech
              </span>
            </div>
          </Link>

          {/* Desktop Center Nav */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-6" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#172B4D] hover:text-[#092957] transition-colors whitespace-nowrap py-2"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <a
              href={MARKETING_CONTACT.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 min-h-[44px] text-sm font-semibold text-[#092957] hover:bg-[#F5F7FA] rounded-xl transition-colors"
            >
              Live Demo
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFinderOpen(true)}
              className="h-10 min-h-[44px] px-4 rounded-xl border-[#E2E8F0] bg-white hover:bg-[#F5F7FA] text-[#092957] font-semibold text-xs sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 mr-1.5 text-[#16477F]" />
              School Sign In
            </Button>

            <Button
              size="sm"
              className="h-10 min-h-[44px] px-5 rounded-xl bg-[#F8C21A] text-[#092957] hover:bg-[#eab308] font-extrabold text-xs sm:text-sm shadow-xs border border-[#eab308]/40"
              asChild
            >
              <Link href="/register">
                Start Free Trial
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Link>
            </Button>
          </div>

          {/* Mobile / Tablet Compact Actions + Drawer */}
          <div className="flex md:hidden items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFinderOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl border-[#E2E8F0] bg-white text-[#092957] font-bold text-xs"
            >
              Sign In
            </Button>

            {mounted ? (
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Toggle navigation menu"
                    className="h-11 w-11 min-h-[44px] min-w-[44px]"
                  >
                    <Menu className="h-5 w-5 text-[#092957]" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[310px] sm:w-[350px] bg-white flex flex-col justify-between p-6">
                  <div className="space-y-5">
                    <SheetTitle className="text-left font-[family-name:var(--font-marketing-display)] font-extrabold text-lg text-[#092957] flex items-center gap-2">
                      <Image
                        src="/schmgt_logo.png"
                        alt="SchMgtPortal"
                        width={28}
                        height={28}
                        className="object-contain"
                      />
                      SchMgtPortal
                    </SheetTitle>

                    <nav className="flex flex-col space-y-1 border-t border-[#E2E8F0] pt-4">
                      {NAV_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#172B4D] hover:bg-[#F5F7FA] hover:text-[#092957] transition-colors flex items-center"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <Link
                        href="/uniport"
                        onClick={() => setMobileOpen(false)}
                        className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#172B4D] hover:bg-[#F5F7FA] hover:text-[#092957] transition-colors flex items-center gap-2"
                      >
                        <Laptop className="h-4 w-4 text-[#16477F]" />
                        Download SchMgt UniPort
                      </Link>
                    </nav>
                  </div>

                  <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
                    <a
                      href={MARKETING_CONTACT.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileOpen(false)}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp Onboarding: {MARKETING_CONTACT.whatsappDisplay}
                    </a>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMobileOpen(false);
                        setFinderOpen(true);
                      }}
                      className="w-full min-h-[44px] rounded-xl border-[#E2E8F0] font-semibold text-sm text-[#092957] justify-center"
                    >
                      <LogIn className="h-4 w-4 mr-2 text-[#16477F]" />
                      Find School Login
                    </Button>

                    <Button
                      variant="outline"
                      className="w-full min-h-[44px] rounded-xl border-[#E2E8F0] font-semibold text-sm text-[#092957]"
                      asChild
                    >
                      <a
                        href={MARKETING_CONTACT.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                      >
                        Try Live Demo (No Signup)
                        <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                      </a>
                    </Button>

                    <Button
                      className="w-full min-h-[44px] rounded-xl bg-[#F8C21A] text-[#092957] hover:bg-[#eab308] font-extrabold text-sm"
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
              <Button variant="ghost" size="icon" aria-label="Toggle navigation menu" className="h-11 w-11">
                <Menu className="h-5 w-5 text-[#092957]" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <SchoolPortalFinderModal open={finderOpen} onOpenChange={setFinderOpen} />
    </>
  );
}
