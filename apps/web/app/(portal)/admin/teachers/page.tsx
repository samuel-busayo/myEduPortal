import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Plus } from "lucide-react";
import Link from "next/link";
import { TeacherRowActions } from "./teacher-actions";
import { BulkUploadButton } from "./bulk-upload";
import { TeacherExportPdf } from "./teacher-export-pdf";
import { TeacherDirectoryTable } from "./teacher-directory-table";

export default async function TeachersDirectoryPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const [school, teachers, availableClasses] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, themePrimary: true }
        }),
        (db as any).teacherProfile.findMany({
            where: { user: { schoolId: user.schoolId } },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                subjectAssignments: {
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } }
                    }
                },
                classTeacherRoles: {
                    include: {
                        class: { select: { name: true } },
                        classArm: { select: { name: true } }
                    }
                }
            },
            orderBy: { id: 'desc' }
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        })
    ]);

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Teachers</h1>
                    <p className="text-slate-500 mt-1 font-medium">Manage teacher accounts, assign classes, and view the full staff list.</p>
                </div>
                <div className="flex items-center gap-3">
                    <TeacherExportPdf teachers={teachers} schoolName={school?.name || "School Portal"} themePrimary={school?.themePrimary || "#3f51b5"} />
                    <BulkUploadButton />
                    <Button asChild className="bg-primary text-white hover:bg-primary/95 font-bold rounded-xl shadow-lg shadow-primary/10 transition-all active:scale-95">
                        <Link href="/admin/teachers/new"><Plus className="mr-2 h-4 w-4" /> Add Teacher</Link>
                    </Button>
                </div>
            </div>

            <Card className="shadow-lg border-slate-100 overflow-hidden rounded-2xl bg-white text-slate-900">
                <CardHeader className="border-b bg-white px-8 py-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                            <BookOpen className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-xl font-black text-slate-900">
                            Teachers <span className="text-slate-400 font-normal text-base ml-2">({teachers.length})</span>
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-white">
                    <TeacherDirectoryTable teachers={teachers} />
                </CardContent>
            </Card>
        </div>
    );
}
