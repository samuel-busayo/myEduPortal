"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TeacherRowActions } from "./teacher-actions";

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

    // Role counts for quick filter tabs
    const roleCounts = useMemo(() => {
        let classCount = 0;
        let subjectCount = 0;
        let unassignedCount = 0;
        teachers.forEach((t) => {
            const hasClass = (t.classTeacherRoles || []).length > 0;
            const hasSub = (t.subjectAssignments || []).length > 0;
            if (hasClass) classCount++;
            if (hasSub) subjectCount++;
            if (!hasClass && !hasSub) unassignedCount++;
        });
        return {
            ALL: teachers.length,
            CLASS: classCount,
            SUBJECT: subjectCount,
            UNASSIGNED: unassignedCount,
        };
    }, [teachers]);

    // Filtered teachers list
    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return teachers.filter((teacher) => {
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
            {/* Filter Mechanism Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                {/* Top Row: Role Segmented Tabs + Live Count */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="inline-flex flex-wrap items-center rounded-lg bg-slate-100 p-1 gap-0.5">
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
                                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                                        active
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-600 hover:text-slate-900"
                                    }`}
                                >
                                    {tab.label}{" "}
                                    <span className="text-[11px] text-slate-400 ml-0.5 tabular-nums">
                                        ({roleCounts[tab.key]})
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-500">
                            Showing <span className="font-semibold text-slate-900">{filtered.length}</span> of{" "}
                            <span className="font-semibold text-slate-900">{teachers.length}</span> staff
                        </span>
                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={resetFilters}
                                className="h-7 px-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                            >
                                Reset filters
                            </Button>
                        )}
                    </div>
                </div>

                {/* Bottom Row: Search Input + Class Filter + Subject Filter */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    <div className="lg:col-span-6 space-y-1.5">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Search Faculty
                        </label>
                        <div className="relative">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by teacher name, email, phone, subject, or class..."
                                className="h-10 bg-white border-slate-200 rounded-lg text-sm pr-14"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 hover:text-slate-700 px-1.5 py-0.5"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-3 space-y-1.5">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Class Level
                        </label>
                        <select
                            value={filterClassId}
                            onChange={(e) => setFilterClassId(e.target.value)}
                            className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Assigned Subject
                        </label>
                        <select
                            value={filterSubject}
                            onChange={(e) => setFilterSubject(e.target.value)}
                            className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Teacher
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Class Teacher Role
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Subject Allocations
                                </TableHead>
                                <TableHead className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Phone
                                </TableHead>
                                <TableHead className="py-3 px-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="py-16 text-center">
                                        <p className="text-sm font-semibold text-slate-700">
                                            {teachers.length === 0
                                                ? "No teachers registered yet"
                                                : "No staff members match your filters"}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1">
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

                                    // Group subject allocations cleanly by subject name
                                    const groupedSubjects = new Map<string, string[]>();
                                    subjects.forEach((s: any) => {
                                        const subName = s.subject?.name || "Subject";
                                        const clsLabel = `${s.class?.name || ""}${
                                            s.classArm?.name ? ` ${s.classArm.name}` : ""
                                        }`.trim();
                                        if (!groupedSubjects.has(subName)) {
                                            groupedSubjects.set(subName, []);
                                        }
                                        if (clsLabel && !groupedSubjects.get(subName)!.includes(clsLabel)) {
                                            groupedSubjects.get(subName)!.push(clsLabel);
                                        }
                                    });

                                    return (
                                        <TableRow
                                            key={teacher.id}
                                            className="hover:bg-slate-50/70 transition-colors"
                                        >
                                            <TableCell className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-semibold text-xs shrink-0">
                                                        {initials}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/admin/teachers/${teacher.id}/assignments`}
                                                            className="text-sm font-semibold text-slate-900 hover:text-primary transition-colors block truncate"
                                                        >
                                                            {teacher.user?.name}
                                                        </Link>
                                                        <span className="text-xs text-slate-500 block truncate">
                                                            {teacher.user?.email}
                                                        </span>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                {classRoles.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {classRoles.map((role: any, i: number) => (
                                                            <span
                                                                key={i}
                                                                className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            >
                                                                {role.class?.name}
                                                                {role.classArm?.name
                                                                    ? ` (${role.classArm.name})`
                                                                    : ""}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">
                                                        Not a class teacher
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-4">
                                                {groupedSubjects.size > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5 max-w-md">
                                                        {Array.from(groupedSubjects.entries()).map(
                                                            ([subName, classesList]) => (
                                                                <span
                                                                    key={subName}
                                                                    className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-xs"
                                                                >
                                                                    <strong className="font-semibold text-slate-900">
                                                                        {subName}
                                                                    </strong>
                                                                    {classesList.length > 0 && (
                                                                        <span className="text-slate-500">
                                                                            · {classesList.join(", ")}
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            )
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">
                                                        No subjects assigned
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-4 text-xs font-medium text-slate-600 whitespace-nowrap">
                                                {teacher.phone || "—"}
                                            </TableCell>

                                            <TableCell className="px-6 py-4 text-right">
                                                <TeacherRowActions
                                                    teacherProfileId={teacher.id}
                                                    teacherName={teacher.user?.name || "this teacher"}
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
