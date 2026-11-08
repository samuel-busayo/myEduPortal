"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Loader2 } from "lucide-react";
import { toggleSubjectExclusion } from "@/app/actions/class-teacher";
import { toast } from "sonner";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";

interface ClientProps {
    students: any[];
    subjects: any[];
    exclusions: { studentId: string; subjectId: string }[];
    className: string;
    classArmName: string;
}

function buildExclusionKey(studentId: string, subjectId: string) {
    return `${studentId}::${subjectId}`;
}

function SubjectToggle({
    isExcluded,
    pending,
    onToggle,
}: {
    isExcluded: boolean;
    pending: boolean;
    onToggle: () => void;
}) {
    return (
        <button
            type="button"
            disabled={pending}
            onClick={onToggle}
            aria-label={isExcluded ? "Re-enroll student in subject" : "Exempt student from subject"}
            className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/30",
                isExcluded ? "bg-slate-300" : "bg-primary"
            )}
        >
            <span
                className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200",
                    isExcluded ? "translate-x-0.5" : "translate-x-5"
                )}
            />
            {pending && (
                <span className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                </span>
            )}
        </button>
    );
}

export function ClassSubjectClient({
    students,
    subjects,
    exclusions,
    className,
    classArmName,
}: ClientProps) {
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [, startTransition] = useTransition();

    const [localExclusions, setLocalExclusions] = useState<Set<string>>(
        () => new Set(exclusions.map((e) => buildExclusionKey(e.studentId, e.subjectId)))
    );

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return students;
        return students.filter((s) => {
            const fullName = formatStudentFullName(s.lastName, s.firstName, s.middleName).toLowerCase();
            const adm = (s.admissionNumber || "").toLowerCase();
            return fullName.includes(q) || adm.includes(q);
        });
    }, [students, searchQuery]);

    const openManageSheet = (student: any) => {
        setSelectedStudent(student);
        setIsSheetOpen(true);
    };

    const handleToggle = (studentId: string, subjectId: string) => {
        const key = buildExclusionKey(studentId, subjectId);
        const isCurrentlyExcluded = localExclusions.has(key);
        const willExclude = !isCurrentlyExcluded;

        setLocalExclusions((prev) => {
            const next = new Set(prev);
            willExclude ? next.add(key) : next.delete(key);
            return next;
        });

        setPendingKey(key);
        startTransition(async () => {
            const res = await toggleSubjectExclusion(studentId, subjectId, willExclude);
            setPendingKey(null);
            if (res?.error) {
                setLocalExclusions((prev) => {
                    const next = new Set(prev);
                    willExclude ? next.delete(key) : next.add(key);
                    return next;
                });
                toast.error(res.error);
            } else {
                toast.success(willExclude ? "Subject removed from student" : "Subject re-assigned to student");
            }
        });
    };

    return (
        <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {/* Header + Search */}
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                            Student Subject Allocations
                        </h2>
                        <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                            Manage optional subject exemptions per student ({filteredStudents.length} of {students.length} shown).
                        </p>
                    </div>

                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search student or admission no..."
                        className="h-10 w-full sm:w-72 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-500"
                    />
                </div>

                {filteredStudents.length === 0 ? (
                    <div className="py-16 px-6 text-center">
                        <p className="text-base font-bold text-slate-900">
                            {students.length === 0 ? "No students enrolled" : "No matching students"}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                            {students.length === 0
                                ? "Enrolled students will appear here automatically."
                                : "Try a different student name or admission number."}
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Mobile Cards */}
                        <div className="md:hidden divide-y divide-slate-200">
                            {filteredStudents.map((student, idx) => {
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
                                const studentExclusionCount = subjects.filter((s: any) =>
                                    localExclusions.has(buildExclusionKey(student.id, s.id))
                                ).length;
                                const assignedCount = subjects.length - studentExclusionCount;
                                const allAssigned = assignedCount === subjects.length;
                                const pct =
                                    subjects.length > 0
                                        ? Math.round((assignedCount / subjects.length) * 100)
                                        : 0;

                                return (
                                    <div key={student.id} className="p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                {student.passportPhoto ? (
                                                    <div className="relative h-10 w-10 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                                                        <Image
                                                            src={student.passportPhoto}
                                                            alt={fullName}
                                                            fill
                                                            className="object-cover"
                                                            sizes="40px"
                                                            unoptimized={student.passportPhoto.startsWith("data:")}
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-black text-xs shrink-0 uppercase">
                                                        {student.firstName?.[0]}
                                                        {student.lastName?.[0]}
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <p
                                                        title={fullName}
                                                        className="font-bold text-slate-900 text-sm uppercase leading-tight truncate"
                                                    >
                                                        {idx + 1}. {listName}
                                                    </p>
                                                    <p className="text-xs font-mono font-semibold text-slate-600 truncate">
                                                        {student.admissionNumber}
                                                    </p>
                                                </div>
                                            </div>

                                            <span
                                                className={cn(
                                                    "shrink-0 px-2.5 py-0.5 rounded-md text-xs font-bold border tabular-nums",
                                                    allAssigned
                                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                                )}
                                            >
                                                {assignedCount}/{subjects.length}
                                            </span>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={cn(
                                                        "h-full rounded-full transition-all",
                                                        allAssigned ? "bg-emerald-600" : "bg-primary"
                                                    )}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            {studentExclusionCount > 0 && (
                                                <p className="text-xs font-bold text-rose-700">
                                                    {studentExclusionCount} subject{studentExclusionCount === 1 ? "" : "s"} exempted
                                                </p>
                                            )}
                                        </div>

                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => openManageSheet(student)}
                                            disabled={subjects.length === 0}
                                            className="w-full h-9 rounded-xl font-bold text-xs bg-primary hover:bg-primary/90 text-white"
                                        >
                                            Manage Subject Allocations
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-primary/[0.05] border-b border-primary/15">
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary w-14">
                                            #
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Student
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Enrolled Subjects
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Active Tags
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/70 bg-white">
                                    {filteredStudents.map((student, i) => {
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
                                        const studentExclusionCount = subjects.filter((s: any) =>
                                            localExclusions.has(buildExclusionKey(student.id, s.id))
                                        ).length;
                                        const assignedCount = subjects.length - studentExclusionCount;
                                        const allAssigned = assignedCount === subjects.length;

                                        return (
                                            <tr key={student.id} className="hover:bg-primary/[0.02] transition-colors">
                                                <td className="px-5 py-3.5 text-xs font-bold text-slate-600 tabular-nums">
                                                    {i + 1}
                                                </td>
                                                <td className="px-4 py-3.5 min-w-[220px]">
                                                    <div className="flex items-center gap-3">
                                                        {student.passportPhoto ? (
                                                            <div className="relative h-9 w-9 rounded-xl overflow-hidden shrink-0 border border-slate-200">
                                                                <Image
                                                                    src={student.passportPhoto}
                                                                    alt={fullName}
                                                                    fill
                                                                    className="object-cover"
                                                                    sizes="36px"
                                                                    unoptimized={student.passportPhoto.startsWith("data:")}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-black text-xs shrink-0 uppercase">
                                                                {student.firstName?.[0]}
                                                                {student.lastName?.[0]}
                                                            </div>
                                                        )}
                                                        <div>
                                                            <p
                                                                title={fullName}
                                                                className="font-bold text-slate-900 text-sm uppercase leading-tight"
                                                            >
                                                                {listName}
                                                            </p>
                                                            <p className="text-xs font-mono text-slate-600 font-semibold">
                                                                {student.admissionNumber}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <span
                                                            className={cn(
                                                                "text-sm font-black tabular-nums",
                                                                allAssigned ? "text-emerald-700" : "text-primary"
                                                            )}
                                                        >
                                                            {assignedCount}/{subjects.length}
                                                        </span>
                                                        <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className={cn(
                                                                    "h-full rounded-full transition-all duration-300",
                                                                    allAssigned ? "bg-emerald-600" : "bg-primary"
                                                                )}
                                                                style={{
                                                                    width:
                                                                        subjects.length > 0
                                                                            ? `${Math.round((assignedCount / subjects.length) * 100)}%`
                                                                            : "0%",
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 max-w-[320px]">
                                                    <div className="flex flex-wrap gap-1.5 items-center">
                                                        {subjects
                                                            .filter(
                                                                (subject: any) =>
                                                                    !localExclusions.has(
                                                                        buildExclusionKey(student.id, subject.id)
                                                                    )
                                                            )
                                                            .slice(0, 4)
                                                            .map((subject: any) => (
                                                                <span
                                                                    key={subject.id}
                                                                    className="text-[11px] uppercase font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-md border border-primary/20"
                                                                >
                                                                    {subject.name}
                                                                </span>
                                                            ))}
                                                        {assignedCount > 4 && (
                                                            <span className="text-[11px] font-bold text-slate-600">
                                                                +{assignedCount - 4} more
                                                            </span>
                                                        )}
                                                        {studentExclusionCount > 0 && (
                                                            <span className="text-[11px] uppercase font-bold px-2 py-0.5 bg-rose-50 text-rose-700 rounded-md border border-rose-200">
                                                                {studentExclusionCount} exempted
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() => openManageSheet(student)}
                                                        disabled={subjects.length === 0}
                                                        className="rounded-xl h-9 px-4 font-bold text-xs bg-slate-900 hover:bg-primary text-white transition-colors"
                                                    >
                                                        Manage Subjects
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>

            {/* Subject Management Drawer */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent
                    side="right"
                    className="w-full sm:w-[440px] sm:max-w-[440px] flex flex-col gap-0 p-0 bg-white"
                >
                    <div className="px-5 sm:px-6 py-5 border-b border-slate-200 bg-slate-50">
                        <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                            Subject Enrollment Control
                        </span>
                        <SheetTitle className="text-lg font-black text-slate-900 uppercase tracking-tight mt-0.5">
                            {selectedStudent
                                ? formatStudentFullName(
                                      selectedStudent.lastName,
                                      selectedStudent.firstName,
                                      selectedStudent.middleName
                                  )
                                : "Student"}
                        </SheetTitle>
                        <p className="text-xs font-semibold text-slate-600 mt-0.5">
                            {className} &middot; {classArmName}
                            {selectedStudent?.admissionNumber ? ` · ${selectedStudent.admissionNumber}` : ""}
                        </p>

                        {selectedStudent &&
                            (() => {
                                const studentExclusionCount = subjects.filter((s: any) =>
                                    localExclusions.has(buildExclusionKey(selectedStudent.id, s.id))
                                ).length;
                                const assignedCount = subjects.length - studentExclusionCount;
                                return (
                                    <div className="flex flex-wrap items-center gap-2 mt-3">
                                        <span
                                            className={cn(
                                                "inline-block text-xs font-bold px-2.5 py-1 rounded-lg border",
                                                assignedCount === subjects.length
                                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                    : "bg-primary/10 text-primary border-primary/20"
                                            )}
                                        >
                                            {assignedCount}/{subjects.length} enrolled
                                        </span>
                                        {studentExclusionCount > 0 && (
                                            <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                                                {studentExclusionCount} exempted
                                            </span>
                                        )}
                                    </div>
                                );
                            })()}
                    </div>

                    <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-2.5">
                        {subjects.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-center py-16">
                                <p className="font-bold text-slate-900 text-sm">No subjects in this class</p>
                                <p className="text-xs text-slate-600 mt-1">
                                    Ask the school administrator to add subjects to {className}.
                                </p>
                            </div>
                        ) : (
                            subjects.map((subject: any) => {
                                const key = buildExclusionKey(selectedStudent?.id, subject.id);
                                const isExcluded = localExclusions.has(key);
                                const isTogglePending = pendingKey === key;

                                return (
                                    <div
                                        key={subject.id}
                                        className={cn(
                                            "flex items-center justify-between gap-3 px-4 py-3.5 border rounded-xl transition-colors",
                                            isExcluded
                                                ? "bg-slate-50 border-slate-200"
                                                : "bg-white border-primary/25 shadow-xs"
                                        )}
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-900 uppercase truncate">
                                                {subject.name}
                                            </p>
                                            <p
                                                className={cn(
                                                    "text-xs font-bold mt-0.5",
                                                    isExcluded ? "text-rose-700" : "text-emerald-700"
                                                )}
                                            >
                                                {isExcluded ? "Exempted from assessments" : "Currently Enrolled"}
                                            </p>
                                        </div>

                                        <SubjectToggle
                                            isExcluded={isExcluded}
                                            pending={isTogglePending}
                                            onToggle={() =>
                                                selectedStudent && handleToggle(selectedStudent.id, subject.id)
                                            }
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50">
                        <p className="text-xs font-medium text-slate-600 leading-relaxed">
                            Toggle a switch off to exempt this student from an optional subject. Changes apply immediately to broadsheets and score entry sheets.
                        </p>
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
