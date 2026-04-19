"use client";

import { useState, useMemo } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TeacherRowActions } from "./teacher-actions";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TeacherDirectoryTableProps {
    teachers: any[];
}

export function TeacherDirectoryTable({ teachers }: TeacherDirectoryTableProps) {

    const [filterSubject, setFilterSubject] = useState("ALL");
    const [filterSection, setFilterSection] = useState("ALL"); // "JSS" | "SSS" | "ALL"
    const [filterRole, setFilterRole] = useState("ALL");       // "CLASS" | "SUBJECT" | "ALL"

    // Derive unique subject names from all teachers' assignments
    const allSubjectNames = useMemo(() => {
        const names = new Set<string>();
        teachers.forEach(t => (t.subjectAssignments || []).forEach((s: any) => names.add(s.subject.name)));
        return Array.from(names).sort();
    }, [teachers]);

    // Filter logic
    const filtered = useMemo(() => {
        return teachers.filter(teacher => {
            const subjects: any[] = teacher.subjectAssignments || [];
            const classRoles: any[] = teacher.classTeacherRoles || [];

            // 1. Filter by subject name
            if (filterSubject !== "ALL") {
                const hasSubject = subjects.some(s => s.subject.name === filterSubject);
                if (!hasSubject) return false;
            }

            // 2. Filter by class section (JSS = starts with J, SSS = starts with S)
            if (filterSection !== "ALL") {
                const prefix = filterSection === "JSS" ? "j" : "s";
                // Check both subject classes and class teacher role classes
                const allClassNames = [
                    ...subjects.map(s => s.class.name.toLowerCase()),
                    ...classRoles.map(r => r.class.name.toLowerCase()),
                ];
                const hasMatch = allClassNames.some(name => name.startsWith(prefix));
                if (!hasMatch) return false;
            }

            // 3. Filter by role
            if (filterRole === "CLASS") {
                if (classRoles.length === 0) return false;
            } else if (filterRole === "SUBJECT") {
                if (subjects.length === 0 || classRoles.length > 0) return false;
            }

            return true;
        });
    }, [teachers, filterSubject, filterSection, filterRole]);

    const hasActiveFilters = filterSubject !== "ALL" || filterSection !== "ALL" || filterRole !== "ALL";

    function clearFilters() {
        setFilterSubject("ALL");
        setFilterSection("ALL");
        setFilterRole("ALL");
    }

    return (
        <div className="flex flex-col gap-0">
            {/* Filter Bar */}
            <div className="px-8 py-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest shrink-0">
                    <Filter className="h-3.5 w-3.5" /> Filter By
                </div>

                {/* Subject Filter */}
                <Select value={filterSubject} onValueChange={setFilterSubject}>
                    <SelectTrigger className="h-9 w-[180px] bg-white border-slate-200 rounded-xl text-sm font-semibold text-slate-700 shadow-sm">
                        <SelectValue placeholder="Subject" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL" className="font-semibold text-slate-500">All Subjects</SelectItem>
                        {allSubjectNames.map(name => (
                            <SelectItem key={name} value={name} className="font-semibold">{name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                {/* Section Filter */}
                <Select value={filterSection} onValueChange={setFilterSection}>
                    <SelectTrigger className="h-9 w-[180px] bg-white border-slate-200 rounded-xl text-sm font-semibold text-slate-700 shadow-sm">
                        <SelectValue placeholder="Class Section" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL" className="font-semibold text-slate-500">All Sections</SelectItem>
                        <SelectItem value="JSS" className="font-semibold">Junior (J.S.S)</SelectItem>
                        <SelectItem value="SSS" className="font-semibold">Senior (S.S.S)</SelectItem>
                    </SelectContent>
                </Select>

                {/* Role Filter */}
                <Select value={filterRole} onValueChange={setFilterRole}>
                    <SelectTrigger className="h-9 w-[180px] bg-white border-slate-200 rounded-xl text-sm font-semibold text-slate-700 shadow-sm">
                        <SelectValue placeholder="Role" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL" className="font-semibold text-slate-500">All Roles</SelectItem>
                        <SelectItem value="CLASS" className="font-semibold">Class Teacher</SelectItem>
                        <SelectItem value="SUBJECT" className="font-semibold">Subject Teacher</SelectItem>
                    </SelectContent>
                </Select>

                {hasActiveFilters && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFilters}
                        className="h-9 text-xs font-bold text-rose-500 hover:bg-rose-50 hover:text-rose-600 rounded-xl px-3 transition-all"
                    >
                        <X className="h-3.5 w-3.5 mr-1" /> Clear Filters
                    </Button>
                )}

                <span className="ml-auto text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {filtered.length} of {teachers.length} shown
                </span>
            </div>

            {/* Table */}
            <Table>
                <TableHeader>
                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b border-slate-200">
                        <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest">Teacher</TableHead>
                        <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest">Teaching Assignment</TableHead>
                        <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-center">Class Role</TableHead>
                        <TableHead className="font-black text-slate-500 py-5 px-8 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className="bg-white">
                    {filtered.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium italic">
                                {teachers.length === 0
                                    ? "No teachers onboarded yet. Click \"Add Teacher\" to add staff."
                                    : "No teachers match your current filters."}
                            </TableCell>
                        </TableRow>
                    ) : (
                        filtered.map((teacher: any) => {
                            const classRoles = teacher.classTeacherRoles || [];
                            const subjects = teacher.subjectAssignments || [];

                            return (
                                <TableRow key={teacher.id} className="hover:bg-slate-50 transition-colors border-b border-slate-100 group">
                                    <TableCell className="px-8 py-5">
                                        <div className="flex items-center gap-4">
                                            <div className="h-11 w-11 bg-primary/10 text-primary rounded-full flex items-center justify-center font-black text-sm">
                                                {teacher.user.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-sm font-black text-slate-900">{teacher.user.name}</span>
                                                <span className="text-xs text-slate-400 font-medium tracking-tight whitespace-nowrap">{teacher.user.email}</span>
                                            </div>
                                        </div>
                                    </TableCell>

                                    <TableCell className="px-8 py-5">
                                        {subjects.length > 0 ? (
                                            <div className="flex flex-wrap gap-1.5 max-w-[300px]">
                                                {subjects.map((s: any, i: number) => (
                                                    <div key={i} className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-sm whitespace-nowrap">
                                                        {s.subject.name} ({s.class.name}{s.classArm ? ` ${s.classArm.name}` : ''})
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-300 italic">No assigned subjects</span>
                                        )}
                                    </TableCell>

                                    <TableCell className="text-center px-8 py-5">
                                        {classRoles.length > 0 ? (
                                            <div className="flex flex-col items-center gap-1">
                                                {classRoles.map((role: any, i: number) => (
                                                    <div key={i} className="bg-primary/10 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm border border-primary/20">
                                                        Class Teacher: {role.class.name}{role.classArm ? ` ${role.classArm.name}` : ''}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : subjects.length > 0 ? (
                                            <div className="inline-block bg-slate-50 text-primary px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm border border-slate-200">
                                                Subject Teacher
                                            </div>
                                        ) : (
                                            <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Staff Only</span>
                                        )}
                                    </TableCell>

                                    <TableCell className="text-right px-8 py-5">
                                        <TeacherRowActions
                                            teacherProfileId={teacher.id}
                                            teacherName={teacher.user.name}
                                        />
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
