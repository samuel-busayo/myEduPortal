import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Users, Plus } from "lucide-react";
import Link from "next/link";
import { StudentRowActions } from "./student-actions";

export default async function StudentsDirectoryPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const students = await db.studentProfile.findMany({
        where: { user: { schoolId: user.schoolId } },
        include: {
            user: { select: { name: true, email: true, createdAt: true } },
            class: { select: { name: true } }
        },
        orderBy: { id: 'desc' }
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Students Directory</h1>
                    <p className="text-slate-500 mt-1">Manage global enrollment, edit profiles, and overview academic status.</p>
                </div>
                <Button asChild>
                    <Link href="/admin/students/new"><Plus className="mr-2 h-4 w-4" /> Enroll New Student</Link>
                </Button>
            </div>

            <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl">
                <CardHeader className="border-b bg-white px-6 py-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 text-primary rounded-lg">
                            <Users className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-lg font-bold text-slate-900">
                            Enrolled Roster <span className="text-slate-400 font-normal text-base ml-2">({students.length})</span>
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0 flex flex-col h-full bg-slate-50/50">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Admission #</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Name</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Class</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Status</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider">Join Date</TableHead>
                                <TableHead className="font-semibold text-slate-500 py-4 px-6 uppercase text-[11px] tracking-wider text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="bg-white">
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-32 text-center text-slate-500 font-medium bg-slate-50/50">
                                        No students enrolled yet. Click &quot;Enroll New Student&quot; to get started.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.map((student: any) => (
                                    <TableRow key={student.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100 group">
                                        <TableCell className="font-mono text-slate-500 px-6 py-4 text-sm">{student.admissionNumber}</TableCell>
                                        <TableCell className="font-semibold text-slate-900 px-6 py-4">
                                            {student.user.name}
                                            <div className="text-xs text-slate-500 font-normal mt-0.5">{student.user.email}</div>
                                        </TableCell>
                                        <TableCell className="text-slate-700 font-medium px-6 py-4">
                                            <span className="bg-primary/10 text-primary px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider">
                                                {student.class.name}
                                            </span>
                                        </TableCell>
                                        <TableCell className="px-6 py-4">
                                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                                student.status === 'ACTIVE' 
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                                    : 'bg-slate-50 text-slate-500 border-slate-200'
                                            }`}>
                                                {student.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-slate-500 px-6 py-4 text-sm font-medium">
                                            {student.user.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                        </TableCell>
                                        <TableCell className="text-right px-6 py-4">
                                            <StudentRowActions studentProfileId={student.id} />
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
