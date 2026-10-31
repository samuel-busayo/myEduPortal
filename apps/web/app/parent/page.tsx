import { Metadata } from "next";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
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
    school = await prisma.school.findUnique({
      where: { subdomain },
      select: { name: true, logoUrl: true, themePrimary: true }
    });
  }
  return <ParentRegisterPageClient subdomain={subdomain} initialSchool={school} />;
}
