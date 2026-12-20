import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { formatStudentListName, formatStudentFullName } from "@/lib/utils";
import { StudentRowActions } from "./student-actions";
import { BulkUploadButton } from "./bulk-upload";
import { BulkRemoveButton } from "./bulk-remove";
import { StudentDirectoryFilters } from "./directory-filters";
import { StudentExportPdf } from "./student-export-pdf";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

const PAGE_SIZE = 30;

export default async function StudentsDirectoryPage({
    searchParams,
}: {
    searchParams: Promise<{
        q?: string;
        classId?: string;
        status?: string;
        classArmId?: string;
        gender?: string;
        page?: string;
    }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");
    if (!user.schoolId) {
        return (
            <div className="p-8 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-800">
                Admin account is not bound to an active school.
            </div>
        );
    }

    const { q, classId, status, classArmId, gender, page } = await searchParams;
    const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);

    const where: any = { schoolId: user.schoolId };

    if (q && q.trim()) {
        const queryTerm = q.trim();
        where.OR = [
            { firstName: { contains: queryTerm, mode: "insensitive" } },
            { lastName: { contains: queryTerm, mode: "insensitive" } },
            { middleName: { contains: queryTerm, mode: "insensitive" } },
            { admissionNumber: { contains: queryTerm, mode: "insensitive" } },
            { parentName: { contains: queryTerm, mode: "insensitive" } },
        ];
    }

    if (classId && classId !== "ALL") where.classId = classId;
    if (classArmId && classArmId !== "ALL") where.classArmId = classArmId;
    if (status && status !== "ALL") where.status = status;
    if (gender && gender !== "ALL") where.gender = gender;

    const [
        school,
        rawClasses,
        totalCount,
        totalSchoolStudents,
        activeSchoolStudents,
        inactiveSchoolStudents,
        graduatedSchoolStudents,
        students,
    ] = await Promise.all([
        db.school.findUnique({
            where: { id: user.schoolId },
            select: { name: true, themePrimary: true },
        }),
        db.class.findMany({
            where: { schoolId: user.schoolId },
            select: {
                id: true,
                name: true,
                arms: {
                    select: { id: true, name: true, classId: true },
                    orderBy: { name: "asc" },
                },
            },
            orderBy: { name: "asc" },
        }),
        db.studentProfile.count({ where }),
        db.studentProfile.count({ where: { schoolId: user.schoolId } }),
        db.studentProfile.count({ where: { schoolId: user.schoolId, status: "ACTIVE" } }),
        db.studentProfile.count({ where: { schoolId: user.schoolId, status: "INACTIVE" } }),
        db.studentProfile.count({ where: { schoolId: user.schoolId, status: "GRADUATED" } }),
        db.studentProfile.findMany({
            where,
            skip: (currentPage - 1) * PAGE_SIZE,
            take: PAGE_SIZE,
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                gender: true,
                admissionNumber: true,
                status: true,
                passportPhoto: true,
                parentName: true,
                parentPhone: true,
                parentId: true,
                class: { select: { name: true } },
                classArm: { select: { name: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";
    const classes = rawClasses.map((c) => ({ id: c.id, name: c.name }));
    const allArms = rawClasses.flatMap((c) => c.arms);

    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const startItem = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
    const endItem = Math.min(currentPage * PAGE_SIZE, totalCount);

    const createUrl = (overrides: Record<string, string | undefined>) => {
        const params = new URLSearchParams();
        const merged: Record<string, string | undefined> = {
            q,
            classId,
            classArmId,
            gender,
            status,
            page: currentPage > 1 ? String(currentPage) : undefined,
            ...overrides,
        };
        Object.entries(merged).forEach(([k, v]) => {
            if (v && v !== "ALL" && !(k === "page" && v === "1")) {
                params.set(k, v);
            }
        });
        const qs = params.toString();
        return `/admin/students${qs ? `?${qs}` : ""}`;
    };

    // Compute visible pagination numbers (up to 5 centered around currentPage)
    const getPageNumbers = () => {
        const pages: number[] = [];
        const start = Math.max(1, currentPage - 2);
        const end = Math.min(totalPages, start + 4);
        const adjustedStart = Math.max(1, end - 4);
        for (let p = adjustedStart; p <= end; p++) pages.push(p);
        return pages;
    };

    const statusBadgeClass = (st: string) => {
        switch (st) {
            case "ACTIVE":
                return "bg-emerald-50 text-emerald-800 border-emerald-200";
            case "GRADUATED":
                return "bg-sky-50 text-sky-800 border-sky-200";
            case "EXPELLED":
                return "bg-rose-50 text-rose-800 border-rose-200";
            default:
                return "bg-amber-50 text-amber-800 border-amber-200";
        }
    };

    const activeStatusTab = status || "ALL";

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner */}
            <PortalHeroHeader
                badge="School Personnel"
                title="Student Directory"
                subtitle={
                    <>
                        Manage enrolled student records, academic placements, and guardian links for{" "}
                        <span className="font-bold text-primary">{school?.name || "your school"}</span>.
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Total Registered: {totalSchoolStudents.toLocaleString()}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Active: {activeSchoolStudents.toLocaleString()}
                        </span>
                    </>
                }
                actions={
                    <>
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
                            className="bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm"
                        >
                            <Link href="/admin/students/new">Enroll Student</Link>
                        </Button>
                    </>
                }
            />

            {/* Enrollment KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
                        Total Registered
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-1 tabular-nums">
                        {totalSchoolStudents.toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                        Cumulative student roster
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Active Enrollment
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 mt-1 tabular-nums">
                        {activeSchoolStudents.toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                        Currently attending classes
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        Inactive / Deferred
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-700 mt-1 tabular-nums">
                        {inactiveSchoolStudents.toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                        Paused or deferred status
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-violet-700">
                        Graduated Alumni
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-violet-700 mt-1 tabular-nums">
                        {graduatedSchoolStudents.toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                        Completed final class level
                    </p>
                </div>
            </div>

            {/* Search & Filters */}
            <StudentDirectoryFilters
                classes={classes}
                arms={allArms}
                initialQ={q}
                initialClassId={classId}
                initialStatus={status}
                initialClassArmId={classArmId}
                initialGender={gender}
            />

            {/* Enrolled Students Section */}
            <div className="bg-white border border-primary/15 rounded-2xl shadow-sm overflow-hidden">
                {/* Section Header + Quick Status Segmented Tabs */}
                <div className="px-6 py-5 border-b border-primary/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                            Enrolled Students
                        </h2>
                        <p className="text-sm font-semibold text-slate-600 mt-0.5">
                            {totalCount === 0
                                ? "0 matching records"
                                : `Showing ${startItem}–${endItem} of ${totalCount.toLocaleString()} student${totalCount === 1 ? "" : "s"}`}
                        </p>
                    </div>

                    <div className="inline-flex flex-wrap items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl gap-1 self-start md:self-auto">
                        {[
                            { key: "ALL", label: "All" },
                            { key: "ACTIVE", label: "Active" },
                            { key: "INACTIVE", label: "Inactive" },
                            { key: "GRADUATED", label: "Graduated" },
                        ].map((tab) => {
                            const isCurrent = activeStatusTab === tab.key;
                            return (
                                <Link
                                    key={tab.key}
                                    href={createUrl({ status: tab.key, page: "1" })}
                                    className={`h-9 px-3.5 inline-flex items-center rounded-lg text-sm transition-colors ${
                                        isCurrent
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    }`}
                                >
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </div>
                </div>

                {/* Enrolled Students Table */}
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-primary/[0.05] hover:bg-primary/[0.05] border-b border-primary/15">
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Student Name
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Admission No.
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Class &amp; Arm
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Gender
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Guardian Contact
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                    Status
                                </TableHead>
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-200/70 bg-white">
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="py-16 text-center">
                                        <p className="text-base font-bold text-slate-900">
                                            No student records found
                                        </p>
                                        <p className="text-sm font-medium text-slate-600 mt-1">
                                            {q || classId || status || classArmId || gender
                                                ? "Try adjusting or resetting your search filters above."
                                                : "Get started by enrolling an individual student or uploading an Excel/CSV roster."}
                                        </p>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                (await hydrateStudentsPassportPhotos(students, user.schoolId)).map((student: any) => {
                                    const listName = formatStudentListName(
                                        student.lastName,
                                        student.firstName,
                                        student.middleName
                                    );
                                    const fullName = formatStudentFullName(
                                        student.lastName,
                                        student.firstName,
                                        student.middleName
                                    );
                                    const initials = `${student.firstName?.[0] || ""}${
                                        student.lastName?.[0] || ""
                                    }`.toUpperCase();

                                    return (
                                        <TableRow
                                            key={student.id}
                                            className="hover:bg-primary/[0.03] transition-colors"
                                        >
                                            <TableCell className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {student.passportPhoto ? (
                                                        <div className="relative h-10 w-10 overflow-hidden rounded-full border border-primary/20 shrink-0 bg-primary/5">
                                                            {student.passportPhoto.startsWith("data:") ? (
                                                                <img
                                                                    src={student.passportPhoto}
                                                                    alt={fullName}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <Image
                                                                    src={student.passportPhoto}
                                                                    alt={fullName}
                                                                    fill
                                                                    sizes="40px"
                                                                    unoptimized
                                                                    className="object-cover"
                                                                />
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="h-10 w-10 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/admin/students/profile/${student.id}`}
                                                            title={fullName}
                                                            className="text-sm sm:text-[15px] font-bold text-slate-900 hover:text-primary transition-colors block truncate"
                                                        >
                                                            {listName}
                                                        </Link>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                <span className="inline-block bg-violet-50/80 text-violet-900 border border-violet-200 font-mono text-xs font-bold px-2.5 py-1 rounded-lg">
                                                    {student.admissionNumber}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-flex items-center bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold px-2.5 py-1 rounded-lg">
                                                        {student.class?.name || "Unassigned"}
                                                    </span>
                                                    {student.classArm?.name && (
                                                        <span className="inline-flex items-center bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold px-2.5 py-1 rounded-lg">
                                                            {student.classArm.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-4 text-sm font-medium text-slate-700">
                                                {student.gender || "—"}
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-semibold text-slate-800 truncate max-w-[170px]">
                                                            {student.parentName || "—"}
                                                        </span>
                                                        {student.parentId && (
                                                            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                                                                Linked
                                                            </span>
                                                        )}
                                                    </div>
                                                    {student.parentPhone && (
                                                        <span className="text-xs sm:text-sm font-semibold text-slate-600 block mt-0.5">
                                                            {student.parentPhone}
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                <span
                                                    className={`inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg border ${statusBadgeClass(
                                                        student.status
                                                    )}`}
                                                >
                                                    {student.status}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-6 py-4 text-right">
                                                <StudentRowActions
                                                    studentProfileId={student.id}
                                                    studentName={`${student.firstName} ${student.lastName}`}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Pagination Footer */}
                {totalPages > 1 && (
                    <div className="border-t border-primary/15 bg-primary/[0.03] px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-slate-700">
                            Page <span className="font-black text-slate-900">{currentPage}</span> of{" "}
                            <span className="font-black text-slate-900">{totalPages}</span> (
                            {totalCount.toLocaleString()} total records)
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {currentPage > 1 ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 rounded-xl"
                                >
                                    <Link href={createUrl({ page: String(currentPage - 1) })}>
                                        Previous
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold border-slate-200 bg-white text-slate-600 rounded-xl opacity-50"
                                >
                                    Previous
                                </Button>
                            )}

                            {getPageNumbers().map((p) => (
                                <Button
                                    key={p}
                                    variant={p === currentPage ? "default" : "outline"}
                                    size="sm"
                                    asChild={p !== currentPage}
                                    className={`h-9 min-w-[36px] px-3 text-xs sm:text-sm font-bold rounded-xl ${
                                        p === currentPage
                                            ? "bg-primary hover:bg-primary/90 text-white shadow-sm"
                                            : "bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50"
                                    }`}
                                >
                                    {p === currentPage ? (
                                        <span>{p}</span>
                                    ) : (
                                        <Link href={createUrl({ page: String(p) })}>{p}</Link>
                                    )}
                                </Button>
                            ))}

                            {currentPage < totalPages ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 rounded-xl"
                                >
                                    <Link href={createUrl({ page: String(currentPage + 1) })}>
                                        Next
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold border-slate-200 bg-white text-slate-600 rounded-xl opacity-50"
                                >
                                    Next
                                </Button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
