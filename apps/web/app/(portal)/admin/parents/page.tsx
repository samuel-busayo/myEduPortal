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
    if (!user.schoolId) {
        return (
            <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
                Admin account is not bound to an active school.
            </div>
        );
    }

    const [school, parents, broadcasts] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: {
                name: true,
                subdomain: true,
                themePrimary: true,
                group: { select: { subdomain: true } },
            },
        }),
        db.parentProfile.findMany({
            where: {
                OR: [
                    { schoolId: user.schoolId },
                    { students: { some: { schoolId: user.schoolId } } },
                ],
            },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                students: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        middleName: true,
                        admissionNumber: true,
                        schoolId: true,
                        school: { select: { id: true, name: true, campusName: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        }),
        db.parentMessage.findMany({
            where: { schoolId: user.schoolId },
            include: {
                _count: { select: { reads: true } },
            },
            orderBy: { createdAt: "desc" },
        }),
    ]);

    const effectiveSubdomain = school?.group?.subdomain || school?.subdomain || "portal";
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const parentRegUrl =
        process.env.NODE_ENV === "development"
            ? `http://${effectiveSubdomain}.localhost:3000/parent`
            : `https://${effectiveSubdomain}.${rootDomain}/parent`;

    return (
        <div className="space-y-6 pb-12">
            <ParentsDashboard
                schoolName={school?.name || "School Portal"}
                themePrimary={school?.themePrimary || "#1d4ed8"}
                parents={parents}
                parentRegUrl={parentRegUrl}
                broadcasts={broadcasts}
            />
        </div>
    );
}
