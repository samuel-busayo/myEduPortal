import { Metadata } from "next";
import { headers } from "next/headers";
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
  return <ParentRegisterPageClient subdomain={subdomain} />;
}
