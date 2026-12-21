/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal.com` public bucket).
 * Checksums are updated automatically after building and signing release artifacts.
 */
export const UNIPORT_RELEASE = {
    version: "0.1.1",
    releasedAt: "2026-12-20",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.1.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.1.exe?download=1",
        android: "/downloads/schmgt-uniport-android-0.1.1.apk",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.1.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.1.exe",
        android: "https://schmgtportal.com/downloads/schmgt-uniport-android-0.1.1.apk",
    },
    checksums: {
        x64: "2a3a78a7c211624a2e5f48c8e02b9140d9a371b514ba421e2c64db37672e5bf2",
        x86: "c2aed75b5e1551635bc530bfab941d6bb90f7f0da21803ed8bdc2aa2caf5cbe7",
        android: "61219fe74878f2548aac8f9d1ce768643eb52be46aa25219ec0cbb23f3e17cd7",
    },
    changelog: [
        "Fixed Android document & E-Note saving via chunked Scoped MediaStore writes and SAF Save-As fallback",
        "Defaulted Assessment Hubs, Result Analytics & Parent Performance to the active term with session/term filters for historical records",
        "Removed confusing student assessment count badges & stats while adding Class/Arms compact chips across Assessment Hubs",
        "Refined mobile Left-to-Right responsive headers, circular loading spinners across all sections, and removed redundant sync buttons",
        "Signed Windows (x64/x86) installers and slim ARM-only (~12 MB) v2/v3 lineage-signed Android APK hosted directly on schmgtportal.com with SHA-256 verification",
    ],
} as const;
