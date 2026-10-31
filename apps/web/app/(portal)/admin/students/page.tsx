import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Users, Plus, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { StudentRowActions } from "./student-actions";
import { BulkUploadButton } from "./bulk-upload";
import { BulkRemoveButton } from "./bulk-remove";
import { StudentDirectoryFilters } from "./directory-filters";
import { StudentExportPdf } from "./student-export-pdf";

const PAGE_SIZE = 30;

export default async function StudentsDirectoryPage({ 
    searchParams 
}: { 
    searchParams: Promise<{ q?: string; classId?: string; status?: string; classArmId?: string; page?: string }> 
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;

    const { q, classId, status, classArmId, page } = await searchParams;
    const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);

    // Build Prisma query condition
    const where: any = { schoolId: user.schoolId };
    
    if (q && q.trim()) {
        const queryTerm = q.trim();
        where.OR = [
            { firstName: { contains: queryTerm, mode: 'insensitive' } },
            { lastName: { contains: queryTerm, mode: 'insensitive' } },
            { admissionNumber: { contains: queryTerm, mode: 'insensitive' } }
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

    // Parallelize all data fetching with selective projections for speed
    const [school, rawClasses, totalCount, students] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, themePrimary: true }
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId },
            select: {
                id: true,
                name: true,
                arms: {
                    select: { id: true, name: true, classId: true },
                    orderBy: { name: 'asc' }
                }
            },
            orderBy: { name: 'asc' }
        }),
        db.studentProfile.count({ where }),
        db.studentProfile.findMany({
            where,
            skip: (currentPage - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNumber: true,
                status: true,
                passportPhoto: true,
                class: { select: { name: true } },
                classArm: { select: { name: true } }
            },
            orderBy: { createdAt: 'desc' }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";
    const classes = rawClasses.map(c => ({ id: c.id, name: c.name }));
    const allArms = rawClasses.flatMap(c => c.arms);

    // Pagination calculations
    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const startItem = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
    const endItem = Math.min(currentPage * PAGE_SIZE, totalCount);

    // Helper to construct pagination URLs while preserving current filters
    const createPageUrl = (targetPage: number) => {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (classId && classId !== "ALL") params.set("classId", classId);
        if (classArmId && classArmId !== "ALL") params.set("classArmId", classArmId);
        if (status && status !== "ALL") params.set("status", status);
        if (targetPage > 1) params.set("page", targetPage.toString());
        const qs = params.toString();
        return `/admin/students${qs ? `?${qs}` : ""}`;
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-300 pb-12">
            {/* Page Header with School Primary Outline */}
            <div 
                className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6"
                style={{ 
                    border: `2px solid ${schoolThemeColor}`, 
                    outline: `2px solid ${schoolThemeColor}33`, 
                    outlineOffset: '2px' 
                }}
            >
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2 bg-slate-100 text-slate-700">
                        <Users className="h-3.5 w-3.5" style={{ color: schoolThemeColor }} />
                        School Enrollment Directory
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        Student Directory
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 font-medium">
                        Manage global enrollment, edit profiles, and overview academic status for <span className="font-bold text-slate-700">{school?.name || "School Portal"}</span>.
                    </p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                    <StudentExportPdf 
                        schoolName={school?.name || "School Portal"} 
                        themePrimary={schoolThemeColor} 
                        filters={{ q, classId, classArmId, status }}
                        totalCount={totalCount}
                    />
                    <BulkRemoveButton classes={classes} arms={allArms} />
                    <BulkUploadButton />
                    <Button 
                        asChild 
                        className="text-white shadow-md font-bold rounded-xl h-11 px-6 active:scale-95 transition-all"
                        style={{ backgroundColor: schoolThemeColor }}
                    >
                        <Link href="/admin/students/new">
                            <Plus className="mr-2 h-4 w-4" /> Enroll Student
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Global Search and Dependent Filters */}
            <StudentDirectoryFilters 
                classes={classes}
                arms={allArms}
                initialQ={q}
                initialClassId={classId}
                initialStatus={status}
                initialClassArmId={classArmId}
            />

            {/* Students Table */}
            <Card className="shadow-sm border border-slate-200 overflow-hidden rounded-2xl bg-white">
                <CardHeader className="border-b border-slate-100 bg-white px-6 py-5 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div 
                            className="p-2.5 rounded-xl"
                            style={{ backgroundColor: `${schoolThemeColor}15`, color: schoolThemeColor }}
                        >
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <CardTitle className="text-lg font-black text-slate-900">
                                Enrolled Students
                            </CardTitle>
                            <p className="text-xs text-slate-500 font-medium">
                                Showing {startItem}–{endItem} of {totalCount} total registered students
                            </p>
                        </div>
                    </div>
                    {totalPages > 1 && (
                        <div className="text-xs font-bold text-slate-400">
                            Page {currentPage} of {totalPages}
                        </div>
                    )}
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                                <TableHead className="font-black text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Student / Admission ID</TableHead>
                                <TableHead className="font-black text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest text-center">Academic Placement</TableHead>
                                <TableHead className="font-black text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest text-center">Status</TableHead>
                                <TableHead className="font-black text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="bg-white divide-y divide-slate-100">
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-36 text-center text-slate-400 font-medium italic">
                                        { (q || classId || status || classArmId) 
                                            ? "No students match your selected search criteria." 
                                            : "No students enrolled in this school yet." }
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.map((student: any) => (
                                    <TableRow key={student.id} className="hover:bg-slate-50/80 transition-colors group">
                                        <TableCell className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                {student.passportPhoto ? (
                                                    <div className="relative h-10 w-10 overflow-hidden rounded-full border border-slate-200 shrink-0 bg-slate-100">
                                                        {student.passportPhoto.startsWith("data:") ? (
                                                            <img 
                                                                src={student.passportPhoto} 
                                                                alt={`${student.firstName} ${student.lastName}`} 
                                                                className="h-full w-full object-cover" 
                                                            />
                                                        ) : (
                                                            <Image 
                                                                src={student.passportPhoto} 
                                                                alt={`${student.firstName} ${student.lastName}`} 
                                                                fill 
                                                                sizes="40px" 
                                                                unoptimized={true}
                                                                className="object-cover" 
                                                            />
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div 
                                                        className="h-10 w-10 rounded-full flex items-center justify-center font-black text-xs uppercase shrink-0"
                                                        style={{ backgroundColor: `${schoolThemeColor}15`, color: schoolThemeColor }}
                                                    >
                                                        {student.firstName[0]}
                                                    </div>
                                                )}
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-sm font-black text-slate-900 truncate">
                                                        {student.firstName} {student.lastName}
                                                    </span>
                                                    <span className="text-[11px] font-mono font-bold text-slate-500 uppercase">
                                                        ID: {student.admissionNumber}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center px-6 py-4">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="text-xs font-black text-slate-800">
                                                    {student.class?.name || "Unassigned"}
                                                </span>
                                                {student.classArm && (
                                                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                                                        Arm: {student.classArm.name}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center px-6 py-4">
                                            <span className={`inline-flex items-center rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                                                student.status === 'ACTIVE' 
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                                    : 'bg-slate-50 text-slate-500 border-slate-200'
                                            }`}>
                                                {student.status}
                                            </span>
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

                {/* Responsive Pagination Footer */}
                {totalPages > 1 && (
                    <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="text-xs font-medium text-slate-500">
                            Showing <span className="font-bold text-slate-800">{startItem}</span> to <span className="font-bold text-slate-800">{endItem}</span> of <span className="font-bold text-slate-800">{totalCount}</span> records
                        </div>

                        <div className="flex items-center gap-1.5">
                            {/* First Page */}
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                disabled={currentPage <= 1}
                                className={`h-8 w-8 p-0 rounded-lg border-slate-200 ${currentPage <= 1 ? "pointer-events-none opacity-40" : "hover:bg-white text-slate-600"}`}
                                title="First Page"
                            >
                                <Link href={createPageUrl(1)}>
                                    <ChevronsLeft className="h-4 w-4" />
                                </Link>
                            </Button>

                            {/* Previous Page */}
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                disabled={currentPage <= 1}
                                className={`h-8 px-2.5 rounded-lg border-slate-200 text-xs font-bold ${currentPage <= 1 ? "pointer-events-none opacity-40" : "hover:bg-white text-slate-600"}`}
                            >
                                <Link href={createPageUrl(currentPage - 1)}>
                                    <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Prev
                                </Link>
                            </Button>

                            {/* Numeric Page Window */}
                            <div className="flex items-center gap-1 px-1">
                                {Array.from({ length: totalPages }, (_, i) => i + 1)
                                    .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                                    .reduce((acc: (number | string)[], p, idx, arr) => {
                                        if (idx > 0 && p - (arr[idx - 1] as number) > 1) {
                                            acc.push("...");
                                        }
                                        acc.push(p);
                                        return acc;
                                    }, [])
                                    .map((p, idx) => {
                                        if (p === "...") {
                                            return <span key={`ellipsis-${idx}`} className="px-1 text-slate-400 font-bold text-xs select-none">...</span>;
                                        }
                                        const pageNum = p as number;
                                        const isCurrent = pageNum === currentPage;
                                        return (
                                            <Button
                                                key={`page-${pageNum}`}
                                                size="sm"
                                                asChild
                                                className={`h-8 w-8 p-0 rounded-lg text-xs font-bold transition-all ${
                                                    isCurrent 
                                                        ? "text-white shadow-sm" 
                                                        : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                                                }`}
                                                style={isCurrent ? { backgroundColor: schoolThemeColor } : {}}
                                            >
                                                <Link href={createPageUrl(pageNum)}>
                                                    {pageNum}
                                                </Link>
                                            </Button>
                                        );
                                    })}
                            </div>

                            {/* Next Page */}
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                disabled={currentPage >= totalPages}
                                className={`h-8 px-2.5 rounded-lg border-slate-200 text-xs font-bold ${currentPage >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-white text-slate-600"}`}
                            >
                                <Link href={createPageUrl(currentPage + 1)}>
                                    Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
                                </Link>
                            </Button>

                            {/* Last Page */}
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                disabled={currentPage >= totalPages}
                                className={`h-8 w-8 p-0 rounded-lg border-slate-200 ${currentPage >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-white text-slate-600"}`}
                                title="Last Page"
                            >
                                <Link href={createPageUrl(totalPages)}>
                                    <ChevronsRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}
