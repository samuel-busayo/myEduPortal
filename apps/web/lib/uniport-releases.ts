/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal.com` public bucket).
 * Checksums are updated automatically after building and signing release artifacts.
 */
export const UNIPORT_RELEASE = {
    version: "0.1.2",
    releasedAt: "2026-12-21",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.2.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.2.exe?download=1",
        android: "/downloads/schmgt-uniport-android-0.1.2.apk",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.2.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.2.exe",
        android: "https://schmgtportal.com/downloads/schmgt-uniport-android-0.1.2.apk",
    },
    checksums: {
        x64: "dfce3da58f078c7409c8f5bb116abcae6ef63d04cde9d667b32f7451e28402fe",
        x86: "504b0deaee81cd2bd8590959ac69773ac19e8c97182876a477308f0882c99649",
        android: "e6c9ca80b7a17adf4a742809fa08ae69e8d27653c9103bf193f80ae92e393115",
    },
    sizes: {
        x64: 4997096,
        x86: 4731144,
        android: 12932613,
    },
    changelog: [
        "Curriculum & Scheme of Work Hub (Phases 1–3): Curriculum Repository, HOD Scheme Builder, Official Week 1 Verification, Lesson Note linking, 3-Metric Compliance Monitor, Director multi-campus oversight & published Student/Parent Syllabus views",
        "Academic Personnel Termination, Handover & Portal Access Revocation: Zero-trust tokenVersion enforcement, instant Web & UniPort cache wipe, Subject/Class/HOD handover, configurable Offline Auth Heartbeat Limit, and background poller cutoff",
        "Upgraded In-App Updater with real-time download speed, ETA, remaining size, and Pause/Resume controls on both Windows Desktop and Android",
        "Added in-app & Web school subscription billing proof/receipt submission for Directors and SuperAdmin approval, plus top-layer End-Session modal prioritization",
        "Signed Windows (x64/x86) Authenticode installers and slim ARM-only v2/v3 lineage-signed Android APK with SHA-256 verification",
    ],
} as const;
