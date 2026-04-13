/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  transpilePackages: ["jspdf", "fflate"],
};

export default nextConfig;

// Force Turbopack cache invalidation to recognize new Prisma client path
