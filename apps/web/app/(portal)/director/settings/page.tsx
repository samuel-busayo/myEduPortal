import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";
import { GovernanceControlsCard } from "@/components/compliance/governance-controls-card";
import { AlertCircle } from "lucide-react";

export const metadata = {
    title: "Platform Settings | Director Portal",
    description: "Manage institution branding, logos, and global themes."
};

export const dynamic = "force-dynamic";

export default async function DirectorSettingsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");

    const user = session.user as any;
    if (user.role !== "DIRECTOR" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    const directorProfile = await db.directorProfile.findUnique({
        where: { userId: user.id },
        include: { group: true }
    });

    if (!directorProfile || !directorProfile.group) {
        return (
            <div className="p-8 max-w-4xl mx-auto mt-10">
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-rose-600" />
                        Settings Error
                    </h2>
                    <p className="mt-2 text-sm text-rose-700">
                        Director profile or institutional group record not found.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-10">
            <SettingsClient group={directorProfile.group} />
            <div className="px-6 md:px-8 max-w-5xl mx-auto">
                <GovernanceControlsCard
                    subdomain={directorProfile.group.subdomain}
                    initialRequireAdmin2FA={Boolean((directorProfile.group as any).requireAdmin2FA)}
                    initialOfflineAuthMaxDays={Number((directorProfile.group as any).offlineAuthMaxDays || 0)}
                    initialDeletionScheduledFor={
                        (directorProfile.group as any).deletionScheduledFor
                            ? new Date((directorProfile.group as any).deletionScheduledFor).toISOString()
                            : null
                    }
                    initialDeletionReason={(directorProfile.group as any).deletionReason ?? null}
                    scopeLabel="Institution"
                />
            </div>
        </div>
    );
}

