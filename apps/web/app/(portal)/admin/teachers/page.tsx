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

export default async function TeachersDirectoryPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const [teachers, availableClasses] = await Promise.all([
        db.teacherProfile.findMany({
            where: { user: { schoolId: user.schoolId } },
            include: {
                user: { select: { name: true, email: true, createdAt: true } },
                classes: { select: { id: true, name: true } }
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
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Faculty & Teachers</h1>
                    <p className="text-slate-500 mt-1">Manage teaching staff, class assignments, and onboarding records.</p>
                </div>
                <Button asChild>
                    <Link href="/admin/teachers/new"><Plus className="mr-2 h-4 w-4" /> Onboard Teacher</Link>
                </Button>
            </div>

            <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl">
                <CardHeader className="border-b bg-white px-6 py-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                            <BookOpen className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-lg font-bold text-slate-900">
                            Active Faculty Roster <span className="text-slate-400 font-normal text-base ml-2">({teachers.length})</span>
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0 flex flex-col h-full bg-slate-50/50">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Teacher</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Account ID (Email)</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Assigned Classes</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Date Joined</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="bg-white">
                            {teachers.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-32 text-center text-slate-500 font-medium bg-slate-50/50">
                                        No teachers onboarded yet. Click &quot;Onboard Teacher&quot; to add staff.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                teachers.map((teacher: any) => (
                                    <TableRow key={teacher.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100 group">
                                        <TableCell className="font-semibold text-slate-900 px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="h-9 w-9 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-xs">
                                                    {teacher.user.name.substring(0, 2).toUpperCase()}
                                                </div>
                                                {teacher.user.name}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-slate-500 font-medium px-6 py-4">{teacher.user.email}</TableCell>
                                        <TableCell className="text-slate-700 font-medium px-6 py-4">
                                            {teacher.classes && teacher.classes.length > 0 ? (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {teacher.classes.map((cls: any, i: number) => (
                                                        <span key={i} className="bg-primary/10 text-primary px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider">
                                                            {cls.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400 italic">Unassigned</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-slate-500 px-6 py-4 text-sm font-medium">
                                            {teacher.user.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                        </TableCell>
                                        <TableCell className="text-right px-6 py-4">
                                            <TeacherRowActions
                                                teacherProfileId={teacher.id}
                                                availableClasses={availableClasses}
                                                assignedClassIds={teacher.classes.map((c: any) => c.id)}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
