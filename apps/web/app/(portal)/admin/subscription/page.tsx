import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";
import { TenantSubscriptionView } from "@/components/billing/TenantSubscriptionView";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionPage() {
    const session = await getCachedSession();
    const user = session?.user as any;
    if (!user || user.role !== "ADMIN") {
        redirect("/login");
    }

    // Re-check live school.groupId in case a single-campus school was upgraded to Multi-Campus
    const liveSchool = user.schoolId
        ? await prisma.school.findUnique({
              where: { id: user.schoolId },
              select: { groupId: true },
          })
        : null;

    const overview = await getTenantBillingOverviewForUser({
        userId: user.id,
        role: user.role,
        schoolId: user.schoolId ?? null,
        groupId: liveSchool?.groupId ?? user.groupId ?? null,
        adminPermissions: user.adminPermissions,
        adminPermissionScope: user.adminPermissionScope,
    });

    // If a School Director governs this network (or admin lacks FULL_ADMIN), deny /admin/subscription
    if (!overview.allowed || !overview.entity || !overview.badge) {
        redirect("/admin");
    }

    return (
        <TenantSubscriptionView
            badge={overview.badge}
            entity={overview.entity}
            template={overview.template}
            invoices={overview.invoices}
        />
    );
}

