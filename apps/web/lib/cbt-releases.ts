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
        x64Exe: "ffa432dcc0df5143577fc98f695de568b91d5776553ccf81f1414531ccb5ea52",
        x64Msi: "ca18b54e7199c3fe34a7266be6debfaaa877f1d874357058535909458c5f92ad",
        x86Exe: "7a5effd44143095afa6018e4f7442a7e97168c4ac7c45393f3329e201b8b82dc",
        x86Msi: "144ad0dd9298f454872839d168a0edd746b407812a644188b74d6124349949d6",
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

