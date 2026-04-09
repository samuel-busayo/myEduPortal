import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, UserCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StudentProfileForm } from "./profile-form";

export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
    // params is a Promise in Next.js 15+
    const { id } = await params;

    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    // Fetch data in parallel
    const [student, classes, allArms] = await Promise.all([
        db.studentProfile.findFirst({
            where: { id, schoolId: user.schoolId },
            include: {
                user: { select: { name: true, email: true } },
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } }
            }
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        }),
        db.classArm.findMany({
            where: { class: { schoolId: user.schoolId } },
            select: { id: true, name: true, classId: true },
            orderBy: { name: 'asc' }
        })
    ]);

    if (!student) {
        notFound();
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 max-w-6xl mx-auto">
            {/* Header / Back Navigation */}
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 border-slate-200 text-slate-500 hover:text-indigo-600 shadow-sm rounded-xl" asChild>
                    <Link href="/admin/students">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                </Button>
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Student Profile</h1>
                    <p className="text-slate-500 mt-1 font-medium italic">Viewing and editing details for {student.firstName} {student.lastName}</p>
                </div>
            </div>

            {/* Profile Overview Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-12">
                     <StudentProfileForm 
                        student={student} 
                        classes={classes} 
                        allArms={allArms} 
                    />
                </div>
            </div>
        </div>
    );
}
