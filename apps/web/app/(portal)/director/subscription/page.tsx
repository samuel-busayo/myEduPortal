import { redirect } from "next/navigation";
import { getCachedSession } from "@/lib/server-session";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";
import { TenantSubscriptionView } from "@/components/billing/TenantSubscriptionView";

export const dynamic = "force-dynamic";

export default async function DirectorSubscriptionPage() {
    const session = await getCachedSession();
    const user = session?.user as any;
    if (!user || user.role !== "DIRECTOR") {
        redirect("/login");
    }

    const overview = await getTenantBillingOverviewForUser({
        userId: user.id,
        role: user.role,
        schoolId: user.schoolId ?? null,
        groupId: user.groupId ?? null,
        adminPermissions: user.adminPermissions,
        adminPermissionScope: user.adminPermissionScope,
    });

    if (!overview.allowed || !overview.entity || !overview.badge) {
        redirect("/director");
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

