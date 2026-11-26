import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootNodeModules = path.resolve(__dirname, "../../node_modules");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  outputFileTracingExcludes: {
    '**/*': ['./public/downloads/**/*', './public/videos/**/*'],
  },
  turbopack: {
    root: "../../",
    resolveAlias: {
      "clsx": "../../node_modules/clsx",
      "tailwind-merge": "../../node_modules/tailwind-merge",
      "tslib": "../../node_modules/tslib",
      "@supabase/supabase-js": "../../node_modules/@supabase/supabase-js",
    },
  },
  serverExternalPackages: ["@prisma/client", "mammoth", "@react-pdf/renderer"],
  transpilePackages: ["jspdf", "fflate"],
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
};

export default nextConfig;


// Force Turbopack cache invalidation to recognize new Prisma client path
