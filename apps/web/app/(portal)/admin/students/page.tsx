import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Users, Plus, Search, Filter, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { StudentRowActions } from "./student-actions";
import { BulkUploadButton } from "./bulk-upload";
import { BulkRemoveButton } from "./bulk-remove";
import { StudentDirectoryFilters } from "./directory-filters";
import { StudentExportPdf } from "./student-export-pdf";
import { Input } from "@/components/ui/input";

export default async function StudentsDirectoryPage({ 
    searchParams 
}: { 
    searchParams: Promise<{ q?: string; classId?: string; status?: string; classArmId?: string }> 
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    // Fetch school for branding
    const school = await db.school.findUnique({
        where: { id: user.schoolId },
        select: { name: true, themePrimary: true }
    });

    const { q, classId, status, classArmId } = await searchParams;

    // Fetch classes and arms for filter
    const [classes, allArms] = await Promise.all([
        db.class.findMany({
            where: { schoolId: user.schoolId },
            orderBy: { name: 'asc' }
        }),
        db.classArm.findMany({
            where: { class: { schoolId: user.schoolId } },
            orderBy: { name: 'asc' }
        })
    ]);

    // Build Prisma query
    const where: any = { schoolId: user.schoolId };
    
    if (q) {
        where.OR = [
            { firstName: { contains: q, mode: 'insensitive' } },
            { lastName: { contains: q, mode: 'insensitive' } },
            { admissionNumber: { contains: q, mode: 'insensitive' } }
        ];
    }
    
    if (classId && classId !== 'ALL') {
        where.classId = classId;
    }

    if (classArmId && classArmId !== 'ALL') {
        where.classArmId = classArmId;
    }
    
    if (status && status !== 'ALL') {
        where.status = status;
    }

    const students = await db.studentProfile.findMany({
        where,
        include: {
            user: { select: { name: true, email: true, createdAt: true } },
            class: { select: { name: true } },
            classArm: { select: { name: true } }
        },
        orderBy: { createdAt: 'desc' }
    });

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">Student Directory</h1>
                    <p className="text-slate-500 mt-1 font-medium italic">Manage global enrollment, edit profiles, and overview academic status.</p>
                </div>
                <div className="flex items-center gap-3">
                    <StudentExportPdf students={students} schoolName={school?.name || "School Portal"} themePrimary={school?.themePrimary || "#3f51b5"} />
                    <BulkRemoveButton classes={classes} arms={allArms} />
                    <BulkUploadButton />
                    <Button asChild className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 font-bold rounded-xl h-11 px-6 active:scale-95 transition-all">
                        <Link href="/admin/students/new"><Plus className="mr-2 h-4 w-4" /> Enroll Student</Link>
                    </Button>
                </div>
            </div>

            {/* Global Controls Row */}
            <StudentDirectoryFilters 
                classes={classes}
                arms={allArms}
                initialQ={q}
                initialClassId={classId}
                initialStatus={status}
                initialClassArmId={classArmId}
            />

            <Card className="shadow-xl border-slate-100 overflow-hidden rounded-2xl bg-white">
                <CardHeader className="border-b bg-white px-8 py-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                            <Users className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-xl font-black text-slate-900">
                            Enrolled Students <span className="text-slate-400 font-normal text-base ml-2">({students.length})</span>
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0 bg-slate-50/30">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest">Student / Admission ID</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-center">Academic Placement</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-center">Status</TableHead>
                                <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="bg-white">
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium italic">
                                        { (q || classId || status) ? "No students match your current filters." : "No students enrolled yet." }
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.map((student: any) => (
                                    <TableRow key={student.id} className="hover:bg-slate-50 transition-colors border-b border-slate-50 group">
                                        <TableCell className="px-8 py-5">
                                            <div className="flex items-center gap-4">
                                                {student.passportPhoto ? (
                                                    <div className="relative h-10 w-10 overflow-hidden rounded-full border border-primary/20 shrink-0 bg-slate-100">
                                                        <Image src={student.passportPhoto} alt={`${student.firstName} ${student.lastName}`} fill className="object-cover" />
                                                    </div>
                                                ) : (
                                                    <div className="h-10 w-10 bg-primary/10 text-primary rounded-full flex items-center justify-center font-black text-xs border border-primary/20 uppercase shrink-0">
                                                        {student.firstName[0]}
                                                    </div>
                                                )}
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-slate-900">{student.firstName} {student.lastName}</span>
                                                    <span className="text-[10px] font-mono font-bold text-primary/70 tracking-wider uppercase">Student/Portal ID: {student.admissionNumber}</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center px-8 py-5">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="text-xs font-black text-slate-800">
                                                    {student.class.name}
                                                </span>
                                                {student.classArm && (
                                                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">
                                                        Arm: {student.classArm.name}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center px-8 py-5">
                                            <span className={`inline-flex items-center rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-widest border shadow-sm ${
                                                student.status === 'ACTIVE' 
                                                    ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                                    : 'bg-slate-50 text-slate-400 border-slate-100'
                                            }`}>
                                                {student.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right px-8 py-5">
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
