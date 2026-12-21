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
        x64Exe: "4ce59afeef2cdc90eae889fc5ac5ef912510da3b38cda5f6ebf5e596d8d6ec95",
        x64Msi: "04fe48fbe549a1462504a1e73507b038447934a4245bcf7fa3d95af9ec4fc82c",
        x86Exe: "d84931f2075f3edf77536c208f5501adf99610163ec8f672854d3d549abb8b5b",
        x86Msi: "bfbfb1525b9851cfab06a9327a511c4b05a52ba609d8d7fac84e40cab9e46f41",
        android: "5a18521291bc504c42a0c0b781c62342686d11ba0ca9b911bfa1aa1a27a09a83",
    },
    changelog: [
        "Final standalone CBT App (Windows & Android) release: auto-syncs pending offline scripts and mandates transitioning to unified SchMgt UniPort v0.0.9",
        "Added 1-click SchMgt UniPort installer verification, launch handoff, and Web CBT PWA fallback inside the standalone transition screen",
        "Web CBT PWA (/cbt-app) continues operating uninterrupted with bumped Service Worker cache (schmgt-cbt-pwa-v3)",
        "Upgraded CBP/CBE attachment syncQueue for Vercel Blob failover headers & URL resolution",
        "Signed Windows (.exe/.msi) and Android (.apk) release installers with in-app SHA-256 integrity checks",
    ],
} as const;

