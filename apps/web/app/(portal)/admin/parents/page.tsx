import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ParentsDashboard } from "./parents-dashboard";

export default async function AdminParentsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const [school, parents, broadcasts] = await Promise.all([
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
        }),
        db.parentMessage.findMany({
            where: { schoolId: user.schoolId },
            orderBy: { createdAt: "desc" }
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
                    <p className="text-slate-500 mt-1 font-medium">Manage parent profiles, broadcast school announcements, and copy parent registration portals.</p>
                </div>
            </div>

            <ParentsDashboard
                parents={parents}
                parentRegUrl={parentRegUrl}
                broadcasts={broadcasts}
            />
        </div>
    );
}
