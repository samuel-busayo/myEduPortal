"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Loader2, BookOpen, Users, CheckCircle2, ShieldAlert } from "lucide-react";
import { toggleSubjectExclusion } from "@/app/actions/class-teacher";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
            className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/30",
                isExcluded ? "bg-slate-200" : "bg-primary"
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

export function ClassSubjectClient({ students, subjects, exclusions, className, classArmName }: ClientProps) {
    const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const [, startTransition] = useTransition();

    // Build a mutable local exclusion set for optimistic UI
    const [localExclusions, setLocalExclusions] = useState<Set<string>>(
        () => new Set(exclusions.map((e) => buildExclusionKey(e.studentId, e.subjectId)))
    );

    const openManageSheet = (student: any) => {
        setSelectedStudent(student);
        setIsSheetOpen(true);
    };

    const handleToggle = (studentId: string, subjectId: string) => {
        const key = buildExclusionKey(studentId, subjectId);
        const isCurrentlyExcluded = localExclusions.has(key);
        const willExclude = !isCurrentlyExcluded;

        // Optimistic update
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
                // Revert optimistic update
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
            <Card className="border-slate-100 shadow-sm rounded-3xl overflow-hidden bg-white">
                {/* Table Header */}
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <p className="font-black text-slate-900 uppercase text-sm tracking-tight flex items-center gap-2">
                        <Users className="h-4 w-4 text-slate-400" />
                        Student Subject Roster
                    </p>
                    <Badge variant="secondary" className="font-black text-xs bg-slate-100 text-slate-600 rounded-lg px-3 py-1">
                        {students.length} Students
                    </Badge>
                </div>

                {students.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <Users className="h-10 w-10 text-slate-200 mb-3" />
                        <p className="font-black text-slate-400 uppercase tracking-wider text-sm">No students enrolled</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-100">
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">#</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Student</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Enrolled Subjects</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Subject Tags</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Manage</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {students.map((student, i) => {
                                    const studentExclusionCount = subjects.filter(
                                        (s: any) => localExclusions.has(buildExclusionKey(student.id, s.id))
                                    ).length;
                                    const assignedCount = subjects.length - studentExclusionCount;
                                    const allAssigned = assignedCount === subjects.length;

                                    return (
                                        <tr key={student.id} className="hover:bg-slate-50/60 transition-colors group">
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-black text-slate-300">{i + 1}</span>
                                            </td>
                                            <td className="px-6 py-4 min-w-[200px]">
                                                <div className="flex items-center gap-3">
                                                    {student.passportPhoto ? (
                                                        <div className="relative h-9 w-9 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                                                            <Image
                                                                src={student.passportPhoto}
                                                                alt={student.firstName}
                                                                fill className="object-cover" sizes="36px"
                                                                unoptimized={student.passportPhoto.startsWith("data:")}
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm shrink-0">
                                                            {student.firstName?.[0]}{student.lastName?.[0]}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-black text-slate-900 text-sm uppercase leading-tight">
                                                            {student.lastName}, {student.firstName}
                                                            {student.middleName ? ` ${student.middleName.charAt(0)}.` : ""}
                                                        </p>
                                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">
                                                            {student.admissionNumber}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span className={cn(
                                                        "text-sm font-black",
                                                        allAssigned ? "text-emerald-600" : "text-primary"
                                                    )}>
                                                        {assignedCount}/{subjects.length}
                                                    </span>
                                                    <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className={cn(
                                                                "h-full rounded-full transition-all duration-500",
                                                                allAssigned ? "bg-emerald-400" : "bg-primary"
                                                            )}
                                                            style={{ width: subjects.length > 0 ? `${Math.round((assignedCount / subjects.length) * 100)}%` : "0%" }}
                                                        />
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 max-w-[300px]">
                                                <div className="flex flex-wrap gap-1">
                                                    {subjects.slice(0, 5).map((subject: any) => {
                                                        const excluded = localExclusions.has(buildExclusionKey(student.id, subject.id));
                                                        return excluded ? null : (
                                                            <span
                                                                key={subject.id}
                                                                className="text-[8px] uppercase font-black tracking-widest px-1.5 py-0.5 bg-primary/8 text-primary rounded-md border border-primary/15"
                                                            >
                                                                {subject.name}
                                                            </span>
                                                        );
                                                    })}
                                                    {studentExclusionCount > 0 && (
                                                        <span className="text-[8px] uppercase font-black tracking-widest px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md border border-rose-100">
                                                            +{studentExclusionCount} removed
                                                        </span>
                                                    )}
                                                    {assignedCount > 5 && studentExclusionCount === 0 && (
                                                        <span className="text-[8px] uppercase font-black text-slate-400">+{assignedCount - 5} more</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Button
                                                    size="sm"
                                                    onClick={() => openManageSheet(student)}
                                                    disabled={subjects.length === 0}
                                                    className="rounded-xl h-9 px-4 font-black uppercase text-[10px] tracking-widest bg-slate-800 hover:bg-primary text-white transition-all"
                                                >
                                                    <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Manage
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {/* Subject Management Sheet */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent
                    side="right"
                    className="w-[420px] sm:max-w-[440px] flex flex-col gap-0 p-0 bg-white"
                >
                    {/* Sheet header */}
                    <div className="px-6 py-5 border-b border-slate-100 bg-slate-50">
                        <p className="text-[9px] font-black text-primary uppercase tracking-widest flex items-center gap-1">
                            <BookOpen className="h-3 w-3" /> Subject Assignment
                        </p>
                        <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight mt-0.5">
                            {selectedStudent?.lastName}, {selectedStudent?.firstName}
                        </h2>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                            {className} — {classArmName}
                        </p>

                        {selectedStudent && (() => {
                            const studentExclusionCount = subjects.filter(
                                (s: any) => localExclusions.has(buildExclusionKey(selectedStudent.id, s.id))
                            ).length;
                            const assignedCount = subjects.length - studentExclusionCount;
                            return (
                                <div className="flex items-center gap-2 mt-3">
                                    <span className={cn(
                                        "inline-block text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg",
                                        assignedCount === subjects.length
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-primary/10 text-primary"
                                    )}>
                                        {assignedCount}/{subjects.length} subjects enrolled
                                    </span>
                                    {studentExclusionCount > 0 && (
                                        <span className="inline-block text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-rose-50 text-rose-500">
                                            {studentExclusionCount} exempted
                                        </span>
                                    )}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Subject list */}
                    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                        {subjects.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-center py-16">
                                <ShieldAlert className="h-10 w-10 text-slate-200 mb-3" />
                                <p className="font-black text-slate-400 uppercase tracking-widest text-sm">No subjects in this class</p>
                                <p className="text-xs text-slate-400 mt-1">Ask admin to add subjects to {className}.</p>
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
                                            "flex items-center justify-between px-4 py-3.5 border rounded-2xl transition-all duration-200",
                                            isExcluded
                                                ? "bg-slate-50 border-slate-100 opacity-70"
                                                : "bg-white border-primary/20 shadow-sm"
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "h-9 w-9 rounded-xl flex items-center justify-center",
                                                isExcluded ? "bg-slate-100 text-slate-400" : "bg-primary/10 text-primary"
                                            )}>
                                                <BookOpen className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-slate-900 uppercase leading-none">
                                                    {subject.name}
                                                </p>
                                                <p className={cn(
                                                    "text-[9px] font-black uppercase tracking-widest mt-1",
                                                    isExcluded ? "text-rose-500" : "text-emerald-600"
                                                )}>
                                                    {isExcluded ? "Exempted" : (
                                                        <span className="flex items-center gap-1">
                                                            <CheckCircle2 className="h-2.5 w-2.5" /> Enrolled
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        <SubjectToggle
                                            isExcluded={isExcluded}
                                            pending={isTogglePending}
                                            onToggle={() => selectedStudent && handleToggle(selectedStudent.id, subject.id)}
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Footer note */}
                    <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">
                            Toggle OFF to exempt a student from a subject. Changes save instantly. By default, all students take all class subjects.
                        </p>
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
