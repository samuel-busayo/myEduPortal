/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal.com` public bucket).
 * Checksums are updated automatically after building and signing release artifacts.
 */
export const UNIPORT_RELEASE = {
    version: "0.1.0",
    releasedAt: "2026-12-20",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.0.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.0.exe?download=1",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.1.0.apk?download=1",
        checksums: "/downloads/SHA256SUMS.txt",
        certificate: "/downloads/genalpha-codesign.cer",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.0.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.0.exe",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.1.0.apk",
    },
    checksums: {
        x64: "5776cbd7ade806b5debbee775d05f8494844712c45936b7852c49fcb9960606c",
        x86: "010a3e95aba170d388cfa8df333aad26965c4bb7d0576ac430e9129af535aeb3",
        android: "7cf9020210180b21c05057c3e9d07c45226b2b244155b2aa9c8fba1bd624e381",
    },
    changelog: [
        "Launched Offline-First Lesson Note Studio for Teachers with Nigerian 5-Column Presentation Tables, Bloom's verb helpers, KaTeX equations, and compressed diagram uploads",
        "Added Academic Departments, HOD Teacher designation, customizable Curriculum Templates, and Termly Compliance Matrices with A4 PDF, editable Word (.docx), and Excel (.xlsx) exports",
        "Introduced role-tailored Feature Awareness walkthrough modals (Teachers, Admins & Directors) constrained to <=80% screen height with Next/Previous, Skip & Don't Show Again controls",
        "Enforced UniPort-exclusivity for Teacher lesson note authoring while giving Web Portal HODs, Admins, and Directors full supervision and export access",
        "WhatsApp-style offline-first SQLite caching across all 6 user roles with background delta sync & native notifications",
        "Signed Windows (x64/x86) installers and v2/v3 release-signed Android APK with SHA-256 verification and automatic previous-release Blob cleanup",
    ],
} as const;
