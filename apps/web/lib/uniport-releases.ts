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
        x64: "750bf17ec190ed9a9626c0cbb4661e966232c51311d0f2bd2049533ec02d5245",
        x86: "ae28a1a095c62fe814f95d9b8eeba6f18931e34bbbc910fc2dab0d8e2643f793",
        android: "84a1772883f77f7b55902d211bdc34af10685c7ae580260b447f93062e7d009c",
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
