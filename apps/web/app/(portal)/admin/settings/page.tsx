import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Building2, ShieldCheck } from "lucide-react";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const school = await db.school.findUnique({ where: { id: user.schoolId } });
    if (!school) return <div className="p-10 font-bold text-rose-500">Critical Error: School record missing.</div>;

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10 max-w-4xl">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Platform Settings</h1>
                <p className="text-slate-500 mt-1">Manage your institution&apos;s profile, domains, and global preferences.</p>
            </div>

            <div className="grid gap-8">
                {/* School Profile Card — interactive form */}
                <Card className="shadow-sm border-slate-200 rounded-2xl overflow-hidden">
                    <CardHeader className="bg-white border-b px-6 py-5 flex flex-row items-center gap-4">
                        <div className="p-3 bg-primary/10 text-primary rounded-xl">
                            <Building2 className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className="text-lg font-bold text-slate-900">Institutional Profile</CardTitle>
                            <CardDescription>Public-facing details for your portal.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="p-6 bg-slate-50/50">
                        <SettingsForm school={{ name: school.name, subdomain: school.subdomain, logoUrl: school.logoUrl, themePrimary: school.themePrimary, themeSecondary: school.themeSecondary }} />
                    </CardContent>
                </Card>

                {/* Security & Subscription */}
                <Card className="shadow-sm border-slate-200 rounded-2xl overflow-hidden">
                    <CardHeader className="bg-white border-b px-6 py-5 flex flex-row items-center gap-4">
                        <div className="p-3 bg-slate-100 text-slate-600 rounded-xl">
                            <ShieldCheck className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className="text-lg font-bold text-slate-900">Security & Billing</CardTitle>
                            <CardDescription>Manage active subscription and admin accounts.</CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="p-6 bg-slate-50/50">
                        <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl">
                            <div>
                                <h4 className="font-bold text-slate-900">Current Plan</h4>
                                <p className="text-sm font-medium text-emerald-600">Enterprise Edition (Active)</p>
                            </div>
                            <Button variant="outline" className="font-bold">Manage Subscription</Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
