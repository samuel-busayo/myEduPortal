/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal-releases`).
 * Checksums and URLs are maintained automatically by the release checksum/publish pipeline.
 */
export const UNIPORT_RELEASE = {
    version: "0.0.8",
    releasedAt: "2026-12-19",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.8.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.8.exe?download=1",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.8.apk?download=1",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.8.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.8.exe",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.8.apk",
    },
    checksums: {
        x64: "941baaa85bdb51b305bf56832ec5d5c50125aa8586125a55bc3679fed2b74283",
        x86: "adf26d5203e618cd5a1419035d0c432d211482ac3f3df17b688298c66ffe41bd",
        android: "4d0f78e377e3b48b1f5886d0edc947513adc90746c90fbe48c51ac5e46554889",
    },
    changelog: [
        "WhatsApp-style offline-first SQLite caching across all 6 user roles with background delta sync & Offline Sync Drawer",
        "Native background notifications across Windows System Tray and Android JobScheduler / BootReceiver",
        "Unified left-to-right hero headers across Web Portal & UniPort dashboards",
        "Improved Teacher Subject Allocations drawer UI & branded PDF broadsheet exports",
        "Signed desktop (.exe) and Android (.apk) release binaries with mandatory in-app SHA-256 verification",
    ],
} as const;
