import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { AcademicsTabs } from "./academics-tabs";

export default async function AcademicsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10">No school bound.</div>;

    const schoolId = user.schoolId;

    // Fetch everything
    const [sessions, classes, subjects, gradingSystems] = await Promise.all([
        (db as any).academicSession.findMany({
            where: { schoolId },
            include: { 
                terms: { 
                    include: { 
                        mockExams: { 
                            orderBy: { name: "asc" },
                            include: { gradingSystem: { select: { id: true, name: true } } }
                        } 
                    } 
                } 
            },
            orderBy: { name: 'desc' }
        }),
        db.class.findMany({
            where: { schoolId },
            include: { arms: true },
            orderBy: { name: 'asc' }
        }),
        (db as any).subject.findMany({
            where: { class: { schoolId } }, // Through class
            include: { class: true, classArm: true },
            orderBy: { name: 'asc' }
        }),
        db.gradingSystem.findMany({
            where: { schoolId },
            select: { id: true, name: true, isDefault: true },
            orderBy: { name: 'asc' }
        })
    ]);


    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-primary/20">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
                        <BookOpen className="h-8 w-8 text-primary" /> Academics Hub
                    </h1>
                    <p className="text-slate-500 mt-2 font-medium italic">Configure your school's structural identity and curriculum.</p>
                </div>
            </div>

            <AcademicsTabs 
                sessions={sessions} 
                classes={classes} 
                subjects={subjects}
                gradingSystems={gradingSystems}
            />
        </div>
    );
}
