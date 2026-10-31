import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ParentReportsClient } from "./parent-reports-client";

export default async function ParentReportsPage({
    searchParams,
}: {
    searchParams: Promise<{ studentId?: string }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") redirect("/login");

    const [parent, school] = await Promise.all([
        db.parentProfile.findUnique({
            where: { userId: user.id },
            include: {
                students: {
                    include: { class: true, classArm: true, school: true }
                }
            }
        }),
        user.schoolId ? db.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";
    const students = parent?.students || [];
    if (students.length === 0) {
        return <div className="p-10 font-bold text-amber-600">No linked student profiles found.</div>;
    }

    const { studentId } = await searchParams;
    const activeStudentId = studentId || (students[0]?.id as string);
    const activeStudent = students.find((s) => s.id === activeStudentId);

    if (!activeStudent) {
        return <div className="p-10 font-bold text-red-500">Student not found.</div>;
    }

    // Fetch student's published report card statuses
    const reports = await db.studentReportStatus.findMany({
        where: {
            studentId: activeStudent.id,
            isPublished: true
        },
        include: {
            term: true,
            session: true
        },
        orderBy: [{ session: { name: "desc" } }, { term: { name: "asc" } }]
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            {/* Page Title Hero */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">Report Sheets</h1>
                    <p className="text-slate-500 mt-1 font-medium text-xs">Download or preview academic report sheets compiled for your children.</p>
                </div>
            </div>

            <ParentReportsClient
                students={students}
                activeStudentId={activeStudentId}
                reports={reports}
            />
        </div>
    );
}
