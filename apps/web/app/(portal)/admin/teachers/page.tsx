import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { BookOpen, Plus } from "lucide-react";
import Link from "next/link";
import { TeacherRowActions } from "./teacher-actions";
import { BulkUploadButton } from "./bulk-upload";
import { TeacherExportPdf } from "./teacher-export-pdf";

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
                <CardContent className="p-0 bg-slate-50/30">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest">Teacher</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest">Teaching Assignment</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-center">Class Role</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="bg-white">
                            {teachers.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium italic">
                                        No teachers onboarded yet. Click "Add Teacher" to add staff.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                teachers.map((teacher: any) => {
                                    const classRoles = teacher.classTeacherRoles || [];
                                    const subjects = teacher.subjectAssignments || [];
                                    
                                    return (
                                        <TableRow key={teacher.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100 group">
                                            <TableCell className="px-8 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="h-11 w-11 bg-primary/10 text-primary rounded-full flex items-center justify-center font-black text-sm">
                                                        {teacher.user.name.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-black text-slate-900">{teacher.user.name}</span>
                                                        <span className="text-xs text-slate-400 font-medium tracking-tight whitespace-nowrap">{teacher.user.email}</span>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            
                                            <TableCell className="px-8 py-5">
                                                {subjects.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5 max-w-[300px]">
                                                        {subjects.map((s: any, i: number) => (
                                                            <div key={i} className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-sm whitespace-nowrap">
                                                                {s.subject.name} ({s.class.name}{s.classArm ? ` ${s.classArm.name}` : ''})
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-300 italic">No assigned subjects</span>
                                                )}
                                            </TableCell>

                                            <TableCell className="text-center px-8 py-5">
                                                {classRoles.length > 0 ? (
                                                    <div className="flex flex-col items-center gap-1">
                                                        {classRoles.map((role: any, i: number) => (
                                                            <div key={i} className="bg-primary/10 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm border border-primary/20">
                                                                Class Teacher: {role.class.name}{role.classArm ? ` ${role.classArm.name}` : ''}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : subjects.length > 0 ? (
                                                    <div className="inline-block bg-slate-50 text-primary px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm border border-slate-200">
                                                        Subject Teacher
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Staff Only</span>
                                                )}
                                            </TableCell>

                                            <TableCell className="text-right px-8 py-5">
                                                <TeacherRowActions
                                                    teacherProfileId={teacher.id}
                                                    teacherName={teacher.user.name}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
