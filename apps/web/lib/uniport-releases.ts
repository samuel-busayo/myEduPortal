/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal-releases`).
 * Checksums and URLs are maintained automatically by the release checksum/publish pipeline.
 */
export const UNIPORT_RELEASE = {
    version: "0.0.9",
    releasedAt: "2026-12-20",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.9.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.9.exe?download=1",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.9.apk?download=1",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.9.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.9.exe",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.9.apk",
    },
    checksums: {
        x64: "60d8022c948d93980ab6a1525836b54c09c26c540a880e27e8925e3946ce888a",
        x86: "cd067b542f2a4a076c49c24ad75560e9748694337ed30801888b9580f8776280",
        android: "242a44578de6224381e6513e0437e07a5f92c7a1b03f5eb90cd8dfbdd109edf6",
    },
    changelog: [
        "Hardened CBT API security with signed student Bearer JWT sessions and server-authoritative answer grading",
        "Aligned media, report assets, and onboarding flows with NDPA private signed URL protections",
        "Published Authenticode-signed Windows x64/x86 installers and v2/v3 release-signed Android APK with SHA-256 checksums",
        "WhatsApp-style offline-first SQLite caching across all 6 user roles with background delta sync & Offline Sync Drawer",
        "Native background notifications across Windows System Tray and Android JobScheduler / BootReceiver",
        "Unified left-to-right hero headers across Web Portal & UniPort dashboards",
        "Improved Teacher Subject Allocations drawer UI & branded PDF broadsheet exports",
        "Signed desktop (.exe) and Android (.apk) release binaries with mandatory in-app SHA-256 verification",
    ],
} as const;
