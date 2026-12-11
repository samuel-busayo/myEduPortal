/**
 * Published SchMgt UniPort native installer metadata hosted in Vercel Blob (`schmgtportal-releases`).
 * Update these URLs after running `npm --workspace=uniport-app run upload:blob`.
 */
export const UNIPORT_RELEASE = {
    version: "0.0.6",
    blobBaseUrl: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport",
    downloads: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.6.exe?download=1",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.6.exe?download=1",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.6.apk?download=1",
    },
    updaterUrls: {
        x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.0.6.exe",
        x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.0.6.exe",
        android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.0.6.apk",
    },
} as const;
