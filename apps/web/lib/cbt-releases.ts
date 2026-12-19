/**
 * Published SchMgtPortal CBT desktop & Android installer metadata.
 * Checksums are updated automatically after building and signing release artifacts.
 */
export const CBT_RELEASE = {
    version: "2.0.7",
    releasedAt: "2026-12-19",
    isFinalStandaloneRelease: true,
    recommendedApp: "uniport",
    downloads: {
        x64Exe: "/downloads/schmgtportal-cbt-setup-x64-2.0.7.exe",
        x64Msi: "/downloads/schmgtportal-cbt-setup-x64-2.0.7.msi",
        x86Exe: "/downloads/schmgtportal-cbt-setup-x86-2.0.7.exe",
        x86Msi: "/downloads/schmgtportal-cbt-setup-x86-2.0.7.msi",
        android: "/downloads/schmgtportal-cbt-android-2.0.7.apk",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    checksums: {
        x64Exe: "824d3b2f86e48a35ed04adb3f9c2433dab767a5600c5f8cd151df414c5883ac6",
        x64Msi: "1d6a52e75611f56f58311622e31b8e2be6e530b196e48e2a3cce7ee84c537c65",
        x86Exe: "9cda567cf11e125c22e49bb4c44425e4aa86a5cab527c6d51fae9573d2dc7547",
        x86Msi: "8f19aae86dfae0455143e9981ede38496d6f98fb0a753b5c84e83a8740a23620",
        android: "5a18521291bc504c42a0c0b781c62342686d11ba0ca9b911bfa1aa1a27a09a83",
    },
    changelog: [
        "Final standalone CBT App (Windows & Android) release: auto-syncs pending offline scripts and mandates transitioning to unified SchMgt UniPort v0.0.8",
        "Added 1-click SchMgt UniPort installer verification, launch handoff, and Web CBT PWA fallback inside the standalone transition screen",
        "Web CBT PWA (/cbt-app) continues operating uninterrupted with bumped Service Worker cache (schmgt-cbt-pwa-v3)",
        "Upgraded CBP/CBE attachment syncQueue for Vercel Blob failover headers & URL resolution",
        "Signed Windows (.exe/.msi) and Android (.apk) release installers with in-app SHA-256 integrity checks",
    ],
} as const;

