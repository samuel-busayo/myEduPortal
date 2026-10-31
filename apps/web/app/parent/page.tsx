import { Metadata } from "next";
import { headers } from "next/headers";
import { resolveTenant, getTenantInfo } from "@/lib/tenant";
import ParentRegisterPageClient from "./page-client";

export const metadata: Metadata = {
  title: "Parent Registration Portal",
  description: "Link to your child's academic dashboard, monitor results, and e-notes on SchMgtPortal.",
  alternates: {
    canonical: "/parent",
  },
};

export default async function ParentRegisterPage() {
  const headersList = await headers();
  const subdomain = headersList.get("x-subdomain") || "";
  let school = null;
  if (subdomain) {
    const tenant = await resolveTenant(subdomain);
    const info = getTenantInfo(tenant);
    if (info) {
      school = {
        name: info.name,
        logoUrl: info.logoUrl || null,
        themePrimary: info.themePrimary || null
      };
    }
  }
  return <ParentRegisterPageClient subdomain={subdomain} initialSchool={school} />;
}
