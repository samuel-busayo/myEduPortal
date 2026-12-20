import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/db";
import { authOptions } from "@/lib/auth";
import { ProfileForm } from "@/app/(portal)/profile/profile-form";
import { TwoFactorSettingsCard } from "@/components/auth/two-factor-settings-card";
import { ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "SuperAdmin Profile | Control Room",
};

export default async function ControlRoomProfilePage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        redirect("/");
    }

    const sessionUser = session.user as any;
    if (sessionUser.role !== "SUPERADMIN") {
        redirect("/");
    }

    const dbUser = sessionUser.id
        ? await prisma.user.findUnique({
              where: { id: String(sessionUser.id) },
              select: { createdAt: true, mustChangePassword: true },
          })
        : null;

    const createdAtStr = dbUser?.createdAt
        ? new Date(dbUser.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
          })
        : "—";

    const displayName = String(sessionUser.name || "Super Admin");
    const initials =
        displayName
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((p: string) => p[0]?.toUpperCase() || "")
            .join("") || "SA";

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                    Control Room Operator Profile
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                    Manage your Global SuperAdmin credentials and operator identity.
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
                        <div className="flex items-center gap-3.5">
                            <div className="h-14 w-14 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center text-lg font-black shrink-0">
                                {initials}
                            </div>
                            <div className="min-w-0">
                                <p className="font-black text-slate-900 truncate">{displayName}</p>
                                <p className="text-xs text-slate-500 truncate">{sessionUser.email}</p>
                            </div>
                        </div>

                        <div className="border-t border-slate-100 pt-4 space-y-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-600">Role</span>
                                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400">
                                    <ShieldCheck className="h-3.5 w-3.5" /> Global SuperAdmin
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-600">Domain Scope</span>
                                <span className="text-xs font-bold text-slate-800">control-room</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-600">Password Status</span>
                                <span
                                    className={`text-xs font-bold px-2 py-0.5 rounded-md border ${
                                        dbUser?.mustChangePassword
                                            ? "bg-amber-50 text-amber-800 border-amber-200"
                                            : "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    }`}
                                >
                                    {dbUser?.mustChangePassword ? "Reset Required" : "Verified"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-600">Member Since</span>
                                <span className="text-xs font-semibold text-slate-700">{createdAtStr}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-8 space-y-6">
                    <ProfileForm
                        initialData={{
                            name: displayName,
                            email: String(sessionUser.email || ""),
                            role: "SUPERADMIN",
                        }}
                        isDemo={false}
                        themePrimary="#0f172a"
                    />
                    <div id="two-factor" className="scroll-mt-6">
                        <TwoFactorSettingsCard />
                    </div>
                </div>
            </div>
        </div>
    );
}

