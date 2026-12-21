"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TeacherRowActions } from "./teacher-actions";
import { SubjectAllocationsCell } from "@/components/teachers/subject-allocations-cell";
import { PersonnelAccessBadge } from "@/components/personnel/PersonnelAccessModal";

interface TeacherDirectoryTableProps {
    teachers: any[];
    availableClasses?: { id: string; name: string }[];
    themePrimary?: string;
}

export function TeacherDirectoryTable({
    teachers,
    availableClasses = [],
}: TeacherDirectoryTableProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [filterRole, setFilterRole] = useState<"ALL" | "CLASS" | "SUBJECT" | "UNASSIGNED">("ALL");
    const [accessTab, setAccessTab] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED">("ACTIVE");
    const [filterClassId, setFilterClassId] = useState("ALL");
    const [filterSubject, setFilterSubject] = useState("ALL");

    // Derive unique subject names from teacher allocations
    const allSubjectNames = useMemo(() => {
        const names = new Set<string>();
        teachers.forEach((t) =>
            (t.subjectAssignments || []).forEach((s: any) => {
                if (s.subject?.name) names.add(s.subject.name);
            })
        );
        return Array.from(names).sort();
    }, [teachers]);

    // Derive class options from either availableClasses prop or assigned classes
    const classOptions = useMemo(() => {
        if (availableClasses.length > 0) return availableClasses;
        const map = new Map<string, string>();
        teachers.forEach((t) => {
            (t.subjectAssignments || []).forEach((s: any) => {
                if (s.class?.id && s.class?.name) map.set(s.class.id, s.class.name);
            });
            (t.classTeacherRoles || []).forEach((r: any) => {
                if (r.class?.id && r.class?.name) map.set(r.class.id, r.class.name);
            });
        });
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [availableClasses, teachers]);

    const accessCounts = useMemo(() => {
        let active = 0;
        let suspended = 0;
        let terminated = 0;
        teachers.forEach((t) => {
            const st = String(t.user?.accessStatus || "ACTIVE").toUpperCase();
            if (st === "TERMINATED") terminated++;
            else if (st === "SUSPENDED") suspended++;
            else active++;
        });
        return { ACTIVE: active, SUSPENDED: suspended, TERMINATED: terminated };
    }, [teachers]);

    // Role counts for quick filter tabs (active staff focus)
    const roleCounts = useMemo(() => {
        let classCount = 0;
        let subjectCount = 0;
        let unassignedCount = 0;
        const scoped = teachers.filter(
            (t) => String(t.user?.accessStatus || "ACTIVE").toUpperCase() === accessTab
        );
        scoped.forEach((t) => {
            const hasClass = (t.classTeacherRoles || []).length > 0;
            const hasSub = (t.subjectAssignments || []).length > 0;
            if (hasClass) classCount++;
            if (hasSub) subjectCount++;
            if (!hasClass && !hasSub) unassignedCount++;
        });
        return {
            ALL: scoped.length,
            CLASS: classCount,
            SUBJECT: subjectCount,
            UNASSIGNED: unassignedCount,
        };
    }, [teachers, accessTab]);

    // Filtered teachers list
    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return teachers.filter((teacher) => {
            const st = String(teacher.user?.accessStatus || "ACTIVE").toUpperCase();
            if (st !== accessTab) return false;
            const subjects: any[] = teacher.subjectAssignments || [];
            const classRoles: any[] = teacher.classTeacherRoles || [];

            // 1. Role segment filter
            if (filterRole === "CLASS" && classRoles.length === 0) return false;
            if (filterRole === "SUBJECT" && subjects.length === 0) return false;
            if (filterRole === "UNASSIGNED" && (classRoles.length > 0 || subjects.length > 0)) {
                return false;
            }

            // 2. Class filter (matches either class teacher role OR subject allocation in that class)
            if (filterClassId !== "ALL") {
                const inClassRole = classRoles.some(
                    (r) => r.class?.id === filterClassId || r.classId === filterClassId
                );
                const inSubjectClass = subjects.some(
                    (s) => s.class?.id === filterClassId || s.classId === filterClassId
                );
                if (!inClassRole && !inSubjectClass) return false;
            }

            // 3. Subject filter
            if (filterSubject !== "ALL") {
                const teachesSubject = subjects.some((s) => s.subject?.name === filterSubject);
                if (!teachesSubject) return false;
            }

            // 4. Search query (name, email, phone, class name, or subject name)
            if (q) {
                const subjectText = subjects
                    .map((s) => `${s.subject?.name || ""} ${s.class?.name || ""}`)
                    .join(" ");
                const classText = classRoles
                    .map((r) => `${r.class?.name || ""} ${r.classArm?.name || ""}`)
                    .join(" ");
                const haystack = `${teacher.user?.name || ""} ${teacher.user?.email || ""} ${
                    teacher.phone || ""
                } ${subjectText} ${classText}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }

            return true;
        });
    }, [teachers, searchQuery, filterRole, filterClassId, filterSubject]);

    const hasActiveFilters =
        searchQuery.trim() !== "" ||
        filterRole !== "ALL" ||
        filterClassId !== "ALL" ||
        filterSubject !== "ALL";

    function resetFilters() {
        setSearchQuery("");
        setFilterRole("ALL");
        setFilterClassId("ALL");
        setFilterSubject("ALL");
    }

    return (
        <div className="space-y-4">
            {/* Access Status Switcher */}
            <div className="flex flex-wrap items-center gap-2">
                {(
                    [
                        { key: "ACTIVE", label: "Active Staff" },
                        { key: "SUSPENDED", label: "Suspended" },
                        { key: "TERMINATED", label: "Terminated / Former Staff" },
                    ] as const
                ).map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        onClick={() => setAccessTab(t.key)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            accessTab === t.key
                                ? t.key === "TERMINATED"
                                    ? "bg-rose-600 text-white border-rose-600"
                                    : t.key === "SUSPENDED"
                                      ? "bg-amber-600 text-white border-amber-600"
                                      : "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                    >
                        {t.label} ({accessCounts[t.key]})
                    </button>
                ))}
            </div>

            {/* Filter Mechanism Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                {/* Top Row: Role Segmented Tabs + Live Count */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-primary/15">
                    <div className="inline-flex flex-wrap items-center rounded-xl bg-primary/[0.06] border border-primary/15 p-1 gap-1">
                        {(
                            [
                                { key: "ALL", label: "All Staff" },
                                { key: "CLASS", label: "Class Teachers" },
                                { key: "SUBJECT", label: "Subject Teachers" },
                                { key: "UNASSIGNED", label: "Unassigned" },
                            ] as const
                        ).map((tab) => {
                            const active = filterRole === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setFilterRole(tab.key)}
                                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                                        active
                                            ? "bg-primary text-white shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80"
                                    }`}
                                >
                                    {tab.label}{" "}
                                    <span className={`text-xs ml-1 tabular-nums ${active ? "text-white/80" : "text-slate-500 font-semibold"}`}>
                                        ({roleCounts[tab.key]})
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                        <span className="text-slate-600 font-medium">
                            Showing <span className="font-bold text-slate-900">{filtered.length}</span> of{" "}
                            <span className="font-bold text-slate-900">{teachers.length}</span> staff
                        </span>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={resetFilters}
                                className="h-8 px-3 text-xs sm:text-sm font-bold text-primary hover:bg-primary/10 rounded-lg"
                            >
                                Reset filters
                            </Button>
                        )}
                    </div>
                </div>

                {/* Bottom Row: Search Input + Class Filter + Subject Filter */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    <div className="lg:col-span-6 space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                            Search Faculty
                        </label>
                        <div className="relative">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by teacher name, email, phone, subject, or class..."
                                className="h-11 bg-white border-slate-200 focus:border-primary rounded-xl text-sm font-medium pr-14"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800 px-1.5 py-0.5"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-3 space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                            Class Level
                        </label>
                        <select
                            value={filterClassId}
                            onChange={(e) => setFilterClassId(e.target.value)}
                            className="w-full h-11 bg-white border border-slate-200 rounded-xl px-3.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="ALL">All Classes</option>
                            {classOptions.map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                    {cls.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="lg:col-span-3 space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                            Assigned Subject
                        </label>
                        <select
                            value={filterSubject}
                            onChange={(e) => setFilterSubject(e.target.value)}
                            className="w-full h-11 bg-white border border-slate-200 rounded-xl px-3.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="ALL">All Subjects</option>
                            {allSubjectNames.map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Staff Directory Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-primary/[0.05] hover:bg-primary/[0.05] border-b border-primary/15">
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Teacher
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Class Teacher Role
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Subject Allocations
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Phone
                                </TableHead>
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900 text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="py-16 text-center">
                                        <p className="text-base font-bold text-slate-800">
                                            {teachers.length === 0
                                                ? "No teachers registered yet"
                                                : "No staff members match your filters"}
                                        </p>
                                        <p className="text-sm text-slate-600 mt-1">
                                            {teachers.length === 0
                                                ? 'Click "Add Teacher" above to onboard academic staff.'
                                                : "Try clearing or changing the active search, role, class, or subject filters."}
                                        </p>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filtered.map((teacher: any) => {
                                    const classRoles: any[] = teacher.classTeacherRoles || [];
                                    const subjects: any[] = teacher.subjectAssignments || [];
                                    const initials = (teacher.user?.name || "ST")
                                        .split(" ")
                                        .map((n: string) => n[0])
                                        .join("")
                                        .slice(0, 2)
                                        .toUpperCase();

                                    return (
                                        <TableRow
                                            key={teacher.id}
                                            className="hover:bg-slate-50/70 transition-colors"
                                        >
                                            <TableCell className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                                                        {initials}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <Link
                                                                href={`/admin/teachers/${teacher.id}/assignments`}
                                                                className="text-sm sm:text-[15px] font-bold text-slate-900 hover:text-primary transition-colors block truncate"
                                                            >
                                                                {teacher.user?.name}
                                                            </Link>
                                                            <PersonnelAccessBadge
                                                                accessStatus={teacher.user?.accessStatus}
                                                                suspendedUntil={teacher.user?.suspendedUntil}
                                                            />
                                                        </div>
                                                        <span className="text-xs sm:text-sm font-semibold text-slate-600 block truncate">
                                                            {teacher.user?.email}
                                                        </span>
                                                        {teacher.user?.revokedReason && (
                                                            <span className="text-[11px] font-medium text-rose-600 block truncate">
                                                                {teacher.user.revokedReason}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                {classRoles.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {classRoles.map((role: any, i: number) => (
                                                            <span
                                                                key={i}
                                                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
                                                            >
                                                                {role.class?.name}
                                                                {role.classArm?.name
                                                                    ? ` (${role.classArm.name})`
                                                                    : ""}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs sm:text-sm font-medium text-slate-400">
                                                        Not a class teacher
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                <SubjectAllocationsCell
                                                    teacherName={teacher.user?.name || "Teacher"}
                                                    teacherEmail={teacher.user?.email}
                                                    assignments={subjects}
                                                    manageHref={`/admin/teachers/${teacher.id}/assignments`}
                                                />
                                            </TableCell>

                                            <TableCell className="px-4 py-4 text-sm font-semibold text-slate-700 whitespace-nowrap">
                                                {teacher.phone || "—"}
                                            </TableCell>

                                            <TableCell className="px-6 py-4 text-right">
                                                <TeacherRowActions
                                                    teacherProfileId={teacher.id}
                                                    teacherUserId={teacher.user?.id || teacher.userId}
                                                    teacherName={teacher.user?.name || "this teacher"}
                                                    teacherEmail={teacher.user?.email || ""}
                                                    accessStatus={teacher.user?.accessStatus}
                                                    revokedReason={teacher.user?.revokedReason}
                                                    suspendedUntil={
                                                        teacher.user?.suspendedUntil
                                                            ? new Date(teacher.user.suspendedUntil).toISOString()
                                                            : null
                                                    }
                                                />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    );
}
