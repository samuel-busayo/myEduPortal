import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    AFFECTED_DATA_CATEGORIES,
    NDPA_BREACH_WINDOW_HOURS,
    computeNdpcDeadline,
    formatNdpaDeadlineCountdown,
    validateBreachNoticeInput,
} from "./breach-notice";
import {
    COOKIE_CONSENT_STORAGE_KEY,
    buildCookieConsentState,
    parseCookieConsent,
    shouldEnablePersonalizedAds,
} from "./cookie-consent";
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_DPA_VERSION,
    LEGAL_NAV_LINKS,
    SUB_PROCESSORS,
} from "./legal-docs";

test("cookie-consent helpers fail closed on missing or invalid values and track opt-in strictly", () => {
    assert.equal(COOKIE_CONSENT_STORAGE_KEY, "schmgt_cookie_consent_v1");
    assert.equal(parseCookieConsent(null), null);
    assert.equal(parseCookieConsent("not-json"), null);
    assert.equal(parseCookieConsent(JSON.stringify({ marketingAds: "yes" })), null);
    assert.equal(shouldEnablePersonalizedAds(null), false);

    const essentialOnly = buildCookieConsentState(false);
    assert.equal(shouldEnablePersonalizedAds(essentialOnly), false);

    const parsedEssential = parseCookieConsent(JSON.stringify(essentialOnly));
    assert.equal(parsedEssential?.marketingAds, false);

    const acceptedAll = buildCookieConsentState(true);
    assert.equal(shouldEnablePersonalizedAds(acceptedAll), true);
});

test("NDPA 72-hour breach deadline calculator and validator work accurately", () => {
    assert.equal(NDPA_BREACH_WINDOW_HOURS, 72);

    const discovered = new Date("2026-12-20T00:00:00.000Z");
    const deadline = computeNdpcDeadline(discovered);
    assert.equal(deadline.toISOString(), "2026-12-23T00:00:00.000Z");

    const halfway = formatNdpaDeadlineCountdown(
        deadline,
        new Date("2026-12-21T12:00:00.000Z")
    );
    assert.equal(halfway.expired, false);
    assert.equal(halfway.remainingHours, 36);

    const elapsed = formatNdpaDeadlineCountdown(
        deadline,
        new Date("2026-12-23T00:05:00.000Z")
    );
    assert.equal(elapsed.expired, true);
    assert.equal(elapsed.remainingHours, 0);

    const missingSchools = validateBreachNoticeInput({
        severity: "CRITICAL",
        title: "Unauthorized Admin Token Export",
        summary: "Containment applied within 20 minutes after alert.",
        affectedDataTypes: [AFFECTED_DATA_CATEGORIES[1]],
        recommendedActions: "Rotate credentials and verify audit log.",
        discoveredAt: discovered,
        targetScope: "SELECTED_SCHOOLS",
        selectedSchoolIds: [],
    });
    assert.equal(missingSchools.ok, false);

    const validAll = validateBreachNoticeInput({
        severity: "HIGH",
        title: "Suspicious Login Vector Contained",
        summary: "Rate limiter blocked brute-force attempt cleanly across fleet.",
        affectedDataTypes: [AFFECTED_DATA_CATEGORIES[0], AFFECTED_DATA_CATEGORIES[1]],
        recommendedActions: "Review Audit Log and enforce Admin 2FA.",
        discoveredAt: discovered,
        targetScope: "ALL_ACTIVE",
    });
    assert.equal(validAll.ok, true);
});

test("Sub-processor registry and legal metadata accurately reflect platform infrastructure", () => {
    assert.equal(LEGAL_CONTACT_EMAIL, "genalphaedtechltd@gmail.com");
    assert.ok(LEGAL_DPA_VERSION.length > 0);
    assert.equal(LEGAL_NAV_LINKS.length, 5);

    const names = SUB_PROCESSORS.map((sp) => sp.name).join(" ");
    assert.match(names, /Supabase/);
    assert.match(names, /Vercel/);
    assert.match(names, /Render/);
    assert.match(names, /Resend/);
    assert.match(names, /Google/);

    const serialized = JSON.stringify(SUB_PROCESSORS);
    assert.match(serialized, /eu-north-1/);
    assert.match(serialized, /Frankfurt/i);
    assert.match(serialized, /iad1/);
    // Ensure unintegrated gateways are not falsely disclosed as active sub-processors
    assert.doesNotMatch(serialized, /Paystack|Flutterwave|Termii|Twilio/i);
});

test("Legal routes, AdSense consent isolation, click-wrap DPA persistence, and breach dispatch exist cleanly", () => {
    const root = path.resolve(process.cwd(), "../..");

    for (const slug of ["privacy", "terms", "dpa", "cookies", "security"]) {
        const pagePath = path.join(root, "apps/web/app", slug, "page.tsx");
        assert.equal(fs.existsSync(pagePath), true, `Missing public legal route /${slug}`);
    }

    const marketingLayout = fs.readFileSync(
        path.join(root, "apps/web/app/(marketing)/layout.tsx"),
        "utf8"
    );
    assert.match(marketingLayout, /gtag\('consent',\s*'default'/);
    assert.match(marketingLayout, /MarketingCookieBanner/);
    assert.match(marketingLayout, /ca-pub-4201620230386890/);

    const portalLayout = fs.readFileSync(
        path.join(root, "apps/web/app/(portal)/layout.tsx"),
        "utf8"
    );
    assert.doesNotMatch(portalLayout, /adsbygoogle|googlesyndication/i);

    const footer = fs.readFileSync(
        path.join(root, "apps/web/components/marketing/MarketingFooter.tsx"),
        "utf8"
    );
    assert.match(footer, /href="\/privacy"/);
    assert.match(footer, /href="\/terms"/);
    assert.match(footer, /href="\/dpa"/);
    assert.match(footer, /href="\/cookies"/);
    assert.match(footer, /href="\/security"/);

    const sitemap = fs.readFileSync(
        path.join(root, "apps/web/app/sitemap-main.xml/route.ts"),
        "utf8"
    );
    assert.match(sitemap, /\/dpa/);
    assert.match(sitemap, /\/privacy/);

    const registerUi = fs.readFileSync(
        path.join(root, "apps/web/app/register/page-client.tsx"),
        "utf8"
    );
    assert.match(registerUi, /termsAccepted/);
    assert.match(registerUi, /dpaAccepted/);
    assert.doesNotMatch(registerUi, /does not store or have access to plaintext passwords/i);

    const registerApi = fs.readFileSync(
        path.join(root, "apps/web/app/api/auth/register/route.ts"),
        "utf8"
    );
    assert.match(registerApi, /dpaAcceptedAt/);
    assert.match(registerApi, /termsAcceptedAt/);
    assert.match(registerApi, /TENANT_LEGAL_ACCEPTED/);

    const uniportRegister = fs.readFileSync(
        path.join(root, "apps/uniport-app/src/components/onboarding/InAppRegister.tsx"),
        "utf8"
    );
    assert.match(uniportRegister, /termsAccepted:\s*true/);
    assert.match(uniportRegister, /dpaAccepted:\s*true/);

    const controlRoomActions = fs.readFileSync(
        path.join(root, "apps/web/app/actions/control-room.ts"),
        "utf8"
    );
    assert.match(controlRoomActions, /dispatchBreachNoticeAction/);
    assert.match(controlRoomActions, /BREACH_NOTIFICATION_SENT/);
    assert.match(controlRoomActions, /securityIncidentNotice/);
});

