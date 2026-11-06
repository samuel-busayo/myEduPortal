import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { StudentRowActions } from "./student-actions";
import { BulkUploadButton } from "./bulk-upload";
import { BulkRemoveButton } from "./bulk-remove";
import { StudentDirectoryFilters } from "./directory-filters";
import { StudentExportPdf } from "./student-export-pdf";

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
            <div className="p-8 rounded-xl border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-700">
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
                return "bg-emerald-50 text-emerald-700 border-emerald-200";
            case "GRADUATED":
                return "bg-blue-50 text-blue-700 border-blue-200";
            case "EXPELLED":
                return "bg-rose-50 text-rose-700 border-rose-200";
            default:
                return "bg-slate-100 text-slate-600 border-slate-200";
        }
    };

    const activeStatusTab = status || "ALL";

    return (
        <div className="space-y-6 pb-12">
            {/* Clean Page Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        School Personnel
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                        Student Directory
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage enrolled student records, academic placements, and guardian links for{" "}
                        <span className="font-semibold text-slate-700">{school?.name || "your school"}</span>.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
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
                        className="h-10 px-4 rounded-lg text-sm font-semibold text-white shadow-xs"
                        style={{ backgroundColor: schoolThemeColor }}
                    >
                        <Link href="/admin/students/new">Enroll Student</Link>
                    </Button>
                </div>
            </div>

            {/* Enrollment Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Total Registered</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                        {totalSchoolStudents.toLocaleString()}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Active Enrollment</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                        {activeSchoolStudents.toLocaleString()}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Inactive / Deferred</p>
                    <p className="text-2xl font-bold text-slate-700 mt-1 tabular-nums">
                        {inactiveSchoolStudents.toLocaleString()}
                    </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-500">Graduated Alumni</p>
                    <p className="text-2xl font-bold text-slate-700 mt-1 tabular-nums">
                        {graduatedSchoolStudents.toLocaleString()}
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
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {/* Section Header + Quick Status Segmented Tabs */}
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base font-bold text-slate-900">Enrolled Students</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {totalCount === 0
                                ? "0 matching records"
                                : `Showing ${startItem}–${endItem} of ${totalCount.toLocaleString()} student${totalCount === 1 ? "" : "s"}`}
                        </p>
                    </div>

                    <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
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
                                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                                        isCurrent
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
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
                            <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Student Name
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Admission No.
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Class &amp; Arm
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Gender
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Guardian Contact
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Status
                                </TableHead>
                                <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {students.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="py-16 text-center">
                                        <p className="text-sm font-semibold text-slate-700">
                                            No student records found
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            {q || classId || status || classArmId || gender
                                                ? "Try adjusting or resetting your search filters above."
                                                : "Get started by enrolling an individual student or uploading an Excel/CSV roster."}
                                        </p>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.map((student: any) => {
                                    const fullName = `${student.lastName}, ${student.firstName}${
                                        student.middleName ? ` ${student.middleName}` : ""
                                    }`;
                                    const initials = `${student.firstName?.[0] || ""}${
                                        student.lastName?.[0] || ""
                                    }`.toUpperCase();

                                    return (
                                        <TableRow
                                            key={student.id}
                                            className="hover:bg-slate-50/70 transition-colors"
                                        >
                                            <TableCell className="px-6 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    {student.passportPhoto ? (
                                                        <div className="relative h-9 w-9 overflow-hidden rounded-full border border-slate-200 shrink-0 bg-slate-100">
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
                                                                    sizes="36px"
                                                                    unoptimized
                                                                    className="object-cover"
                                                                />
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-semibold text-xs shrink-0">
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/admin/students/profile/${student.id}`}
                                                            className="text-sm font-semibold text-slate-900 hover:text-primary transition-colors block truncate"
                                                        >
                                                            {fullName}
                                                        </Link>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <span className="inline-block font-mono text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
                                                    {student.admissionNumber}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-sm font-medium text-slate-800">
                                                        {student.class?.name || "Unassigned"}
                                                    </span>
                                                    {student.classArm?.name && (
                                                        <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                                            {student.classArm.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-xs font-medium text-slate-600">
                                                {student.gender || "—"}
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-medium text-slate-800 truncate max-w-[160px]">
                                                            {student.parentName || "—"}
                                                        </span>
                                                        {student.parentId && (
                                                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                                                Linked
                                                            </span>
                                                        )}
                                                    </div>
                                                    {student.parentPhone && (
                                                        <span className="text-[11px] text-slate-500 block">
                                                            {student.parentPhone}
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <span
                                                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${statusBadgeClass(
                                                        student.status
                                                    )}`}
                                                >
                                                    {student.status}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-6 py-3.5 text-right">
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
                    <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <p className="text-xs text-slate-600">
                            Page <span className="font-semibold text-slate-900">{currentPage}</span> of{" "}
                            <span className="font-semibold text-slate-900">{totalPages}</span> ({totalCount.toLocaleString()} total records)
                        </p>

                        <div className="flex items-center gap-1.5">
                            {currentPage > 1 ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white rounded-lg"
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
                                    className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white rounded-lg opacity-40"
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
                                    className={`h-8 w-8 p-0 text-xs font-semibold rounded-lg ${
                                        p === currentPage
                                            ? "text-white"
                                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                    }`}
                                    style={
                                        p === currentPage
                                            ? { backgroundColor: schoolThemeColor }
                                            : undefined
                                    }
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
                                    className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white rounded-lg"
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
                                    className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white rounded-lg opacity-40"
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
