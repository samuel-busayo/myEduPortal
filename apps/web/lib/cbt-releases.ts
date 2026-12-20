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
        x64Exe: "024e278c32b2d0bf12cc1112a4d27432c96f9a13933d056bb796c8c3ff37d735",
        x64Msi: "723614aacdf124e0e77aea9d418e120f3fd81194a00dc0238087ffd0ea145ac3",
        x86Exe: "64c677bb9c1b3238dddc75efe8c9383c04473b39a99ab8da42208205d6bedb18",
        x86Msi: "3dee190c66d871bfba18ada8d041bb8cb9ad575b8027ed956916eccfe7e33a20",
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

