"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, Check, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    COOKIE_CONSENT_STORAGE_KEY,
    COOKIE_PREFERENCES_EVENT,
    CookieConsentState,
    buildCookieConsentState,
    parseCookieConsent,
} from "@/lib/cookie-consent";

function applyGoogleConsent(marketingAds: boolean) {
    if (typeof window === "undefined") return;
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    const gtag =
        w.gtag ||
        function () {
            // eslint-disable-next-line prefer-rest-params
            w.dataLayer.push(arguments);
        };
    w.gtag = gtag;

    const grantedOrDenied = marketingAds ? "granted" : "denied";
    gtag("consent", "update", {
        ad_storage: grantedOrDenied,
        ad_user_data: grantedOrDenied,
        ad_personalization: grantedOrDenied,
        analytics_storage: grantedOrDenied,
    });

    w.adsbygoogle = w.adsbygoogle || [];
    w.adsbygoogle.requestNonPersonalizedAds = marketingAds ? 0 : 1;
}

export function persistAndApplyCookieConsent(marketingAds: boolean): CookieConsentState {
    const next = buildCookieConsentState(marketingAds);
    if (typeof window !== "undefined") {
        try {
            window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(next));
        } catch {
            // Ignore web storage restrictions
        }
        applyGoogleConsent(marketingAds);
    }
    return next;
}

/**
 * Rendered ONLY inside `(marketing)/layout.tsx` (public landing & `/uniport` pages).
 * School portals, login screens, CBT exams, and UniPort apps stay completely ad-free.
 */
export function MarketingCookieBanner() {
    const [mounted, setMounted] = useState(false);
    const [consent, setConsent] = useState<CookieConsentState | null>(null);
    const [bannerVisible, setBannerVisible] = useState(false);

    useEffect(() => {
        setMounted(true);
        const stored =
            typeof window !== "undefined"
                ? parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY))
                : null;
        if (stored) {
            setConsent(stored);
            applyGoogleConsent(stored.marketingAds);
            setBannerVisible(false);
        } else {
            applyGoogleConsent(false);
            setBannerVisible(true);
        }

        const handleOpen = () => setBannerVisible(true);
        window.addEventListener(COOKIE_PREFERENCES_EVENT, handleOpen);
        return () => window.removeEventListener(COOKIE_PREFERENCES_EVENT, handleOpen);
    }, []);

    if (!mounted || !bannerVisible) return null;

    const choose = (marketingAds: boolean) => {
        const next = persistAndApplyCookieConsent(marketingAds);
        setConsent(next);
        setBannerVisible(false);
    };

    return (
        <div
            role="dialog"
            aria-label="Cookie & Privacy Preferences"
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md z-50 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl p-5 text-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Cookie className="h-4 w-4" />
                    </div>
                    <span>Privacy &amp; Cookie Notice (NDPA)</span>
                </div>
                {consent && (
                    <button
                        type="button"
                        onClick={() => setBannerVisible(false)}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                        aria-label="Dismiss cookie preferences"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                Public informational pages on SchMgtPortal use essential cookies plus optional Google AdSense advertising cookies.{" "}
                <strong className="text-slate-800">Authenticated school portals, CBT rooms, and student data never load ads.</strong>{" "}
                Read our{" "}
                <Link href="/cookies" className="text-primary font-semibold underline hover:text-primary/80">
                    Cookie Policy
                </Link>{" "}
                or{" "}
                <Link href="/privacy" className="text-primary font-semibold underline hover:text-primary/80">
                    Privacy Policy
                </Link>
                .
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    onClick={() => choose(true)}
                    className="h-9 rounded-xl bg-primary text-white hover:bg-primary/90 text-xs font-bold flex-1"
                >
                    <Check className="h-3.5 w-3.5 mr-1.5" />
                    Accept All Cookies
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => choose(false)}
                    className="h-9 rounded-xl border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold flex-1"
                >
                    <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-emerald-700" />
                    Essential Only
                </Button>
            </div>
        </div>
    );
}

/**
 * Interactive preference card rendered inside `/cookies` so visitors can inspect
 * or withdraw consent at any time.
 */
export function CookiePreferencesPanel() {
    const [consent, setConsent] = useState<CookieConsentState | null>(null);
    const [savedNotice, setSavedNotice] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window === "undefined") return;
        setConsent(parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY)));
    }, []);

    const handleSelect = (marketingAds: boolean) => {
        const next = persistAndApplyCookieConsent(marketingAds);
        setConsent(next);
        setSavedNotice(
            marketingAds
                ? "Preferences saved: Essential + Google AdSense personalization enabled on marketing pages."
                : "Preferences saved: Only essential functional cookies enabled; personalized ads paused."
        );
    };

    return (
        <div
            id="preferences"
            className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6 space-y-4 scroll-mt-24"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-primary" />
                    <h3 className="text-base font-bold text-slate-900">Manage Your Cookie Consent</h3>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full border bg-white text-slate-700">
                    Current status:{" "}
                    {consent === null
                        ? "Not yet selected (Personalized Ads Denied by Default)"
                        : consent.marketingAds
                          ? "All Marketing Cookies Accepted"
                          : "Essential Cookies Only"}
                </span>
            </div>

            {savedNotice && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                    {savedNotice}
                </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5">
                    <p className="font-bold text-slate-900">Strictly Necessary Cookies (Always Active)</p>
                    <p className="text-slate-600 leading-relaxed">
                        NextAuth HTTP-only session tokens (`__Host-next-auth.csrf-token`, `__Secure-next-auth.session-token`), school subdomain routing, and your cookie preference choice. Never used for cross-site ad profiling.
                    </p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5">
                    <p className="font-bold text-slate-900">Advertising Cookies — Marketing Site Only</p>
                    <p className="text-slate-600 leading-relaxed">
                        Google AdSense (`ca-pub-4201620230386890`) runs exclusively on `schmgtportal.com` homepage and `/uniport` download info. Personalized ads remain disabled (`denied`) unless you opt in.
                    </p>
                </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
                <Button
                    type="button"
                    size="sm"
                    onClick={() => handleSelect(false)}
                    variant={consent?.marketingAds === false ? "default" : "outline"}
                    className="h-9 rounded-xl text-xs font-bold"
                >
                    Use Essential Cookies Only
                </Button>
                <Button
                    type="button"
                    size="sm"
                    onClick={() => handleSelect(true)}
                    variant={consent?.marketingAds === true ? "default" : "outline"}
                    className="h-9 rounded-xl text-xs font-bold"
                >
                    Accept All Marketing Cookies
                </Button>
            </div>
        </div>
    );
}

