import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { UserCircle } from "lucide-react";
import { ProfileForm } from "./profile-form";
import { prisma } from "@/lib/db";

export default async function ProfilePage() {
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
        redirect("/login");
    }

    const user = session.user as any;

    // Detect demo school — disable password changes for demo users
    let isDemo = false;
    let roleTitle = undefined;
    
    if (user.id) {
        const dbUser = await (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { 
                school: { select: { subdomain: true } },
                adminProfile: { select: { roleTitle: true } }
            }
        });
        isDemo = dbUser?.school?.subdomain === "demo";
        if (dbUser?.adminProfile?.roleTitle) {
            roleTitle = dbUser.adminProfile.roleTitle;
        }
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10 max-w-3xl mx-auto mt-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-slate-200">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <UserCircle className="h-8 w-8 text-primary" /> My Profile
                    </h1>
                    <p className="text-slate-500 mt-2 font-medium italic">Manage your account identity and security credentials.</p>
                </div>
            </div>

            <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden text-slate-900">
                <CardHeader className="bg-white border-b px-8 py-6">
                    <CardTitle className="text-xl font-black">Personal Information</CardTitle>
                    <CardDescription className="font-semibold text-slate-500 italic">Update your name, email, and password.</CardDescription>
                </CardHeader>
                <CardContent className="p-8 bg-slate-50/30">
                    <ProfileForm 
                        initialData={{
                            name: user.name || "",
                            email: user.email || "",
                            role: user.role || "STUDENT",
                            roleTitle: roleTitle
                        }}
                        isDemo={isDemo}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
