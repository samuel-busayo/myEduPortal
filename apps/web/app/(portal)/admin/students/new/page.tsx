import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, UserPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StudentRegistrationForm } from "./student-form";

export default async function AddStudentPage() {
    // 1. Authenticate
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }
    
    if (!user.schoolId) {
        return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;
    }

    // 2. Fetch available classes and arms for this school
    const [classes, arms] = await Promise.all([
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

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10 max-w-5xl mx-auto">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 border-slate-200 text-slate-500 hover:text-slate-900 shadow-sm" asChild>
                    <Link href="/admin/students">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                </Button>
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Enroll New Student</h1>
                    <p className="text-slate-500 mt-1 font-medium">Create a new student profile and issue credentials.</p>
                </div>
            </div>

            <Card className="shadow-lg border-slate-200 overflow-hidden rounded-2xl">
                <div className="h-2 bg-gradient-to-r from-indigo-600 via-emerald-500 to-indigo-400" />
                <CardHeader className="bg-white border-b px-8 py-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                            <UserPlus className="h-6 w-6" />
                        </div>
                        <div>
                            <CardTitle className="text-xl font-extrabold text-slate-900">Student Identity & Placement</CardTitle>
                            <CardDescription className="font-medium mt-1">Please ensure information matches official school records.</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-8 bg-white">
                    <StudentRegistrationForm classes={classes} allArms={arms} />
                </CardContent>
            </Card>
        </div>
    );
}
