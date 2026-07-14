import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Link as LinkIcon } from "lucide-react";
import { ParentsTable } from "./parents-table";
import { CopyLinkWidget } from "./copy-link-widget";

export default async function AdminParentsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const [school, parents] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, subdomain: true }
        }),
        db.parentProfile.findMany({
            where: { schoolId: user.schoolId },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                students: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } }
            },
            orderBy: { id: 'desc' }
        })
    ]);

    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const parentRegUrl = process.env.NODE_ENV === "development"
        ? `http://${school?.subdomain}.localhost:3000/parent`
        : `https://${school?.subdomain}.${rootDomain}/parent`;

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Parent Management</h1>
                    <p className="text-slate-500 mt-1 font-medium">Manage parent profiles, link them to student accounts, and view dynamic registrations.</p>
                </div>
            </div>

            {/* Registration Link Widget */}
            <Card className="shadow-lg border-slate-100 overflow-hidden rounded-2xl bg-white text-slate-900">
                <CardHeader className="border-b bg-white px-8 py-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 text-primary rounded-xl">
                            <LinkIcon className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-lg font-black text-slate-900">
                            Parent Registration Link
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="px-8 py-6 space-y-4">
                    <p className="text-sm font-semibold text-slate-500 leading-normal">
                        Share this unique link with parents to let them automatically sign up and link their dashboard to their children's accounts:
                    </p>
                    <CopyLinkWidget link={parentRegUrl} />
                </CardContent>
            </Card>

            {/* Directory Card */}
            <Card className="shadow-lg border-slate-100 overflow-hidden rounded-2xl bg-white text-slate-900">
                <CardHeader className="border-b bg-white px-8 py-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                            <Users className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-xl font-black text-slate-900">
                            Parents Directory <span className="text-slate-400 font-normal text-base ml-2">({parents.length})</span>
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-white">
                    <ParentsTable parents={parents} />
                </CardContent>
            </Card>
        </div>
    );
}
