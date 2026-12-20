import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootNodeModules = path.resolve(__dirname, "../../node_modules");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  outputFileTracingExcludes: {
    '**/*': ['./public/downloads/**/*', './public/videos/**/*', './public/cbt-app/**/*'],
  },
  turbopack: {
    root: path.resolve(__dirname, "../.."),
    resolveAlias: {
      "clsx": "../../node_modules/clsx",
      "tailwind-merge": "../../node_modules/tailwind-merge",
      "tslib": "../../node_modules/tslib",
      "@supabase/supabase-js": "../../node_modules/@supabase/supabase-js",
    },
  },
  serverExternalPackages: ["@prisma/client", "mammoth", "@react-pdf/renderer", "jspdf", "jspdf-autotable", "fflate", "sharp"],
  experimental: {
    serverActions: {
      bodySizeLimit: '55mb',
    },
  },
  images: {
    dangerouslyAllowSVG: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      }
    ],
  },
  async headers() {
    return [
      {
        source: "/cbt-app/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/cbt-app/" },
        ],
      },
      {
        source: "/cbt-app/manifest.webmanifest",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
        ],
      },
    ];
  },
  async redirects() {
    const blobBase = "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport";
    return [
      {
        source: "/cbt-app",
        destination: "/cbt-app/index.html",
        permanent: false,
      },
      {
        source: "/downloads/schmgt-uniport-setup-x64-:version.exe",
        destination: `${blobBase}/schmgt-uniport-setup-x64-0.0.9.exe?download=1`,
        permanent: false,
      },
      {
        source: "/downloads/schmgt-uniport-setup-x86-:version.exe",
        destination: `${blobBase}/schmgt-uniport-setup-x86-0.0.9.exe?download=1`,
        permanent: false,
      },
      {
        source: "/downloads/schmgt-uniport-android-:version.apk",
        destination: `${blobBase}/schmgt-uniport-android-0.0.9.apk?download=1`,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;


// Force Turbopack cache invalidation to recognize new Prisma client path
