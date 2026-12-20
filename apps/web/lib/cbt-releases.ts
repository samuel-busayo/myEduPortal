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
        x64Exe: "bf0fab216574109b16f477ded2a6a8c11a49295bb783d9a676a3cd1d23e3c380",
        x64Msi: "8ea0a6033c628cb47d33dbb33447ea622d7c8d6ddfa5c8c608efc115393f3c3a",
        x86Exe: "d8eae29339c7304e20bae4a840f15d252bee8a4ed2abd36e9ad4ea8aa6aec8e7",
        x86Msi: "2a7ad1db6781c6cf120a4ee5c6a1a168aff55d7facbc5f3a89ec0357cc53893a",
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

