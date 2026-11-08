"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";

export interface ClassRosterStudent {
    id: string;
    firstName: string;
    lastName: string;
    middleName: string | null;
    admissionNumber: string;
    gender: string | null;
    passportPhoto: string | null;
    parentName: string | null;
    parentPhone: string | null;
    parentEmail: string | null;
    classArm?: { name: string } | null;
}

interface ClassRosterClientProps {
    students: ClassRosterStudent[];
}

export function ClassRosterClient({ students }: ClassRosterClientProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [genderFilter, setGenderFilter] = useState<"ALL" | "MALE" | "FEMALE">("ALL");

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return students.filter((s) => {
            const g = (s.gender || "").toUpperCase();
            if (genderFilter === "MALE" && g !== "MALE") return false;
            if (genderFilter === "FEMALE" && g !== "FEMALE") return false;

            if (!q) return true;
            const fullName = formatStudentFullName(s.lastName, s.firstName, s.middleName).toLowerCase();
            const adm = (s.admissionNumber || "").toLowerCase();
            const guardian = (s.parentName || "").toLowerCase();
            const phone = (s.parentPhone || "").toLowerCase();
            return (
                fullName.includes(q) ||
                adm.includes(q) ||
                guardian.includes(q) ||
                phone.includes(q)
            );
        });
    }, [students, searchQuery, genderFilter]);

    return (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {/* Toolbar Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                <div>
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900">
                        Enrolled Student Roster
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                        Showing {filteredStudents.length} of {students.length} enrolled student{students.length === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name, admission no., or guardian..."
                        className="h-10 w-full sm:w-72 rounded-xl border-slate-300 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-500"
                    />

                    <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1 self-start sm:self-auto shrink-0">
                        {(
                            [
                                { id: "ALL", label: "All" },
                                { id: "MALE", label: "Boys" },
                                { id: "FEMALE", label: "Girls" },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setGenderFilter(tab.id)}
                                className={cn(
                                    "h-8 px-3 rounded-lg text-xs font-bold transition-colors",
                                    genderFilter === tab.id
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {filteredStudents.length === 0 ? (
                <div className="py-16 px-6 text-center">
                    <p className="text-base font-bold text-slate-900">
                        {students.length === 0 ? "No students enrolled in this class" : "No matching students found"}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        {students.length === 0
                            ? "Students will appear here as soon as the school administrator completes enrollment."
                            : "Try adjusting your search query or gender filter."}
                    </p>
                    {(searchQuery || genderFilter !== "ALL") && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearchQuery("");
                                setGenderFilter("ALL");
                            }}
                            className="mt-4 h-9 rounded-xl border-slate-300 text-xs font-bold text-slate-700"
                        >
                            Reset Filters
                        </Button>
                    )}
                </div>
            ) : (
                <>
                    {/* Mobile Card View */}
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
                            const isMale = (student.gender || "").toUpperCase() === "MALE";
                            const isFemale = (student.gender || "").toUpperCase() === "FEMALE";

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
                                                    className="font-bold text-slate-900 text-sm uppercase leading-snug truncate"
                                                >
                                                    {idx + 1}. {listName}
                                                </p>
                                                <p className="text-xs text-slate-600 font-semibold font-mono truncate">
                                                    {student.admissionNumber}
                                                </p>
                                            </div>
                                        </div>

                                        <span
                                            className={cn(
                                                "shrink-0 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase border",
                                                isMale
                                                    ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                                    : isFemale
                                                        ? "bg-rose-50 text-rose-800 border-rose-200"
                                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                            )}
                                        >
                                            {isMale ? "Male" : isFemale ? "Female" : student.gender || "—"}
                                        </span>
                                    </div>

                                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1 text-xs">
                                        <p className="font-bold text-slate-800 truncate">
                                            Guardian: {student.parentName || "Not recorded"}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600 font-medium">
                                            <span>{student.parentPhone || "No phone"}</span>
                                            {student.parentEmail && (
                                                <span className="truncate">{student.parentEmail}</span>
                                            )}
                                        </div>
                                    </div>

                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-9 rounded-xl border-slate-300 font-bold text-xs text-slate-800 hover:bg-primary hover:text-white hover:border-primary"
                                    >
                                        <Link href={`/class/students/${student.id}/edit`}>
                                            Edit Student Record
                                        </Link>
                                    </Button>
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-primary/[0.05] border-b border-primary/15">
                                    <th className="py-3.5 px-5 text-xs font-bold uppercase tracking-wider text-primary w-14">
                                        #
                                    </th>
                                    <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-primary">
                                        Student
                                    </th>
                                    <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-primary">
                                        Admission No.
                                    </th>
                                    <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                        Gender
                                    </th>
                                    <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-primary">
                                        Guardian Contact
                                    </th>
                                    <th className="py-3.5 px-5 text-xs font-bold uppercase tracking-wider text-primary text-right">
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
                                    const isMale = (student.gender || "").toUpperCase() === "MALE";
                                    const isFemale = (student.gender || "").toUpperCase() === "FEMALE";

                                    return (
                                        <tr key={student.id} className="hover:bg-primary/[0.02] transition-colors">
                                            <td className="px-5 py-3.5 text-xs font-bold text-slate-600 tabular-nums">
                                                {i + 1}
                                            </td>

                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-3 min-w-0">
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
                                                    <div className="min-w-0">
                                                        <p
                                                            title={fullName}
                                                            className="font-bold text-slate-900 text-sm uppercase leading-tight truncate max-w-[260px]"
                                                        >
                                                            {listName}
                                                        </p>
                                                        {student.classArm?.name && (
                                                            <p className="text-xs text-slate-600 font-medium mt-0.5">
                                                                Arm: {student.classArm.name}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-4 py-3.5">
                                                <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2 py-1 rounded-md">
                                                    {student.admissionNumber}
                                                </span>
                                            </td>

                                            <td className="px-4 py-3.5 text-center">
                                                <span
                                                    className={cn(
                                                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase border",
                                                        isMale
                                                            ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                                            : isFemale
                                                                ? "bg-rose-50 text-rose-800 border-rose-200"
                                                                : "bg-slate-100 text-slate-700 border-slate-200"
                                                    )}
                                                >
                                                    {isMale ? "Male" : isFemale ? "Female" : student.gender || "—"}
                                                </span>
                                            </td>

                                            <td className="px-4 py-3.5">
                                                <div className="space-y-0.5 min-w-0 max-w-[240px]">
                                                    <p className="text-sm font-bold text-slate-800 truncate">
                                                        {student.parentName || "Not recorded"}
                                                    </p>
                                                    <p className="text-xs font-medium text-slate-600 truncate">
                                                        {student.parentPhone || "No phone"}
                                                        {student.parentEmail ? ` · ${student.parentEmail}` : ""}
                                                    </p>
                                                </div>
                                            </td>

                                            <td className="px-5 py-3.5 text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                    className="h-9 px-3.5 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-primary hover:text-white hover:border-primary transition-colors"
                                                >
                                                    <Link href={`/class/students/${student.id}/edit`}>
                                                        Edit Profile
                                                    </Link>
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
    );
}

