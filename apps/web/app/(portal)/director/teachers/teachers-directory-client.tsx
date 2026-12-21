"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    GraduationCap,
    Building2,
    Search,
    Users,
    BookOpen,
    Phone,
    MapPin,
    Eye,
    UserCheck,
    UserX,
    Calendar,
    Laptop,
} from "lucide-react";
import { StaffCredentialControls } from "@/components/director/credential-cell";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    PersonnelAccessBadge,
    PersonnelAccessModal,
    type PersonnelAccessTarget,
} from "@/components/personnel/PersonnelAccessModal";
import {
    buildStructuredSubjectAllocations,
    SubjectAllocationsCell,
    SubjectAllocationsMatrix,
} from "@/components/teachers/subject-allocations-cell";

interface CampusItem {
    id: string;
    campusName: string;
    status: string;
}

interface TeacherRecord {
    id: string;
    userId: string;
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string | null;
    isLegacyPassword: boolean;
    mustChangePassword: boolean;
    phone: string;
    gender: string | null;
    address: string | null;
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
    campusId: string;
    campusName: string;
    campusStatus: string;
    isClassTeacher: boolean;
    isSubjectTeacher: boolean;
    classRoles: {
        id: string;
        classId: string;
        className: string;
        classArmId: string | null;
        classArmName: string | null;
        label: string;
    }[];
    subjects: {
        id: string;
        subjectId: string;
        subjectName: string;
        classId: string;
        className: string;
        classArmId: string | null;
        classArmName: string | null;
        label: string;
    }[];
    examsCreatedCount: number;
    notesUploadedCount: number;
    scoreSubmissionsCount: number;
    createdAt: string;
}

export function TeachersDirectoryClient({
    institutionName,
    campuses,
    teachers: initialTeachers,
    kpis,
}: {
    institutionName: string;
    campuses: CampusItem[];
    teachers: TeacherRecord[];
    kpis: {
        totalTeachers: number;
        classTeachersCount: number;
        subjectTeachersCount: number;
        unassignedCount: number;
        totalCampuses: number;
    };
}) {
    const [teachers, setTeachers] = useState<TeacherRecord[]>(initialTeachers);
    const [selectedCampusId, setSelectedCampusId] = useState<string>("ALL");
    const [roleFilter, setRoleFilter] = useState<
        "ALL" | "CLASS_TEACHER" | "SUBJECT_TEACHER" | "BOTH" | "UNASSIGNED"
    >("ALL");
    const [accessTab, setAccessTab] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED">("ACTIVE");
    const [search, setSearch] = useState("");
    const [selectedTeacher, setSelectedTeacher] = useState<TeacherRecord | null>(null);
    const [accessTarget, setAccessTarget] = useState<PersonnelAccessTarget | null>(null);

    const handlePasswordUpdated = (userId: string, newPassword: string) => {
        setTeachers((prev) =>
            prev.map((t) =>
                t.userId === userId
                    ? { ...t, password: newPassword, isLegacyPassword: false }
                    : t
            )
        );
        if (selectedTeacher?.userId === userId) {
            setSelectedTeacher((prev) =>
                prev ? { ...prev, password: newPassword, isLegacyPassword: false } : null
            );
        }
    };

    const filteredTeachers = useMemo(() => {
        return teachers.filter((t) => {
            const st = String(t.accessStatus || "ACTIVE").toUpperCase();
            if (st !== accessTab) return false;
            if (selectedCampusId !== "ALL" && t.campusId !== selectedCampusId) return false;

            if (roleFilter === "CLASS_TEACHER" && !t.isClassTeacher) return false;
            if (roleFilter === "SUBJECT_TEACHER" && !t.isSubjectTeacher) return false;
            if (roleFilter === "BOTH" && !(t.isClassTeacher && t.isSubjectTeacher)) return false;
            if (roleFilter === "UNASSIGNED" && (t.isClassTeacher || t.isSubjectTeacher)) return false;

            if (search.trim()) {
                const q = search.trim().toLowerCase();
                const hitName = t.name.toLowerCase().includes(q);
                const hitEmail = t.email.toLowerCase().includes(q);
                const hitPhone = (t.phone || "").toLowerCase().includes(q);
                const hitCampus = t.campusName.toLowerCase().includes(q);
                const hitClass = t.classRoles.some((r) => r.label.toLowerCase().includes(q));
                const hitSubject = t.subjects.some((s) => s.label.toLowerCase().includes(q));
                if (!(hitName || hitEmail || hitPhone || hitCampus || hitClass || hitSubject)) {
                    return false;
                }
            }
            return true;
        });
    }, [teachers, selectedCampusId, roleFilter, search]);

    const groupedByCampus = useMemo(() => {
        const targetCampuses =
            selectedCampusId === "ALL"
                ? campuses
                : campuses.filter((c) => c.id === selectedCampusId);

        return targetCampuses.map((campus) => ({
            campus,
            items: filteredTeachers.filter((t) => t.campusId === campus.id),
        }));
    }, [campuses, filteredTeachers, selectedCampusId]);

    return (
        <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            {/* Header */}
            <PortalHeroHeader
                badge="Faculty & Form Masters Registry"
                badgeIcon={<GraduationCap className="w-3.5 h-3.5" />}
                title="Teachers & Class Teachers Directory"
                subtitle={`Full profiles, class teacher roles, subject assignments, login emails, and passwords across every campus of ${institutionName}.`}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Total Faculty: {kpis.totalTeachers}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Campuses Indexed: {campuses.length}
                        </span>
                    </>
                }
            />

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Total Faculty
                            </p>
                            <p className="text-2xl font-black text-foreground mt-1">{kpis.totalTeachers}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                            <Users className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Class Teachers
                            </p>
                            <p className="text-2xl font-black text-indigo-600 mt-1">{kpis.classTeachersCount}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                            <UserCheck className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Subject Teachers
                            </p>
                            <p className="text-2xl font-black text-emerald-600 mt-1">{kpis.subjectTeachersCount}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                            <BookOpen className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Unassigned Staff
                            </p>
                            <p className="text-2xl font-black text-amber-600 mt-1">{kpis.unassignedCount}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                            <UserX className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2">
                {(
                    [
                        { key: "ACTIVE", label: "Active Faculty" },
                        { key: "SUSPENDED", label: "Suspended" },
                        { key: "TERMINATED", label: "Terminated / Former Faculty" },
                    ] as const
                ).map((t) => {
                    const count = teachers.filter(
                        (item) => String(item.accessStatus || "ACTIVE").toUpperCase() === t.key
                    ).length;
                    return (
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
                            {t.label} ({count})
                        </button>
                    );
                })}
            </div>

            <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardContent className="p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                    {/* Campus Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                        <button
                            type="button"
                            onClick={() => setSelectedCampusId("ALL")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                                selectedCampusId === "ALL"
                                    ? "bg-primary text-primary-foreground shadow-sm"
                                    : "bg-muted text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            All Campuses ({teachers.length})
                        </button>
                        {campuses.map((c) => {
                            const count = teachers.filter((t) => t.campusId === c.id).length;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setSelectedCampusId(c.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                                        selectedCampusId === c.id
                                            ? "bg-primary text-primary-foreground shadow-sm"
                                            : "bg-muted text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {c.campusName} ({count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 lg:ml-auto">
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value as any)}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                        >
                            <option value="ALL">All Faculty Roles</option>
                            <option value="CLASS_TEACHER">Class Teachers Only</option>
                            <option value="SUBJECT_TEACHER">Subject Teachers Only</option>
                            <option value="BOTH">Class + Subject Teachers</option>
                            <option value="UNASSIGNED">Unassigned Staff</option>
                        </select>

                        <div className="relative flex-1 sm:w-64">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, email, class, subject..."
                                className="h-9 pl-9 rounded-xl text-xs"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Per-Campus Faculty & Class Teachers Table */}
            <div className="space-y-8">
                {groupedByCampus.map(({ campus, items }) => {
                    const campusClassTeachers = items.filter((t) => t.isClassTeacher).length;
                    return (
                        <Card key={campus.id} className="rounded-2xl border-border/60 shadow-sm overflow-hidden">
                            <CardHeader className="bg-slate-50/80 border-b border-border/50 px-6 py-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                            <Building2 className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                                {campus.campusName}
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        campus.status === "ACTIVE"
                                                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]"
                                                            : "bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px]"
                                                    }
                                                >
                                                    {campus.status}
                                                </Badge>
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                {items.length} Teachers shown • {campusClassTeachers} Class Teachers
                                            </CardDescription>
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="p-0">
                                {items.length === 0 ? (
                                    <div className="p-8 text-center text-xs text-muted-foreground italic">
                                        No teachers match the selected filters for {campus.campusName}.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-100 bg-white text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                    <th className="py-3.5 px-6">Teacher Profile</th>
                                                    <th className="py-3.5 px-4">Class &amp; Subject Roles</th>
                                                    <th className="py-3.5 px-4">Login Email &amp; Password</th>
                                                    <th className="py-3.5 px-6 text-right">Details</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-sm">
                                                {items.map((teacher) => (
                                                    <tr key={teacher.id} className="hover:bg-slate-50/70 transition-colors">
                                                        <td className="py-4 px-6">
                                                            <div className="flex items-start gap-3">
                                                                <div className="w-10 h-10 rounded-full bg-indigo-500/10 text-indigo-600 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                                                                    {teacher.name.slice(0, 2).toUpperCase()}
                                                                </div>
                                                                <div className="space-y-0.5">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <p className="font-bold text-slate-900 text-sm">
                                                                            {teacher.name}
                                                                        </p>
                                                                        <PersonnelAccessBadge
                                                                            accessStatus={teacher.accessStatus}
                                                                            suspendedUntil={teacher.suspendedUntil}
                                                                        />
                                                                        {teacher.gender && (
                                                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                                                                                {teacher.gender}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {teacher.phone && (
                                                                        <p className="text-xs text-slate-500 flex items-center gap-1">
                                                                            <Phone className="w-3 h-3 text-slate-400" />
                                                                            {teacher.phone}
                                                                        </p>
                                                                    )}
                                                                    <p className="text-[11px] text-slate-400">
                                                                        {teacher.examsCreatedCount} exams • {teacher.scoreSubmissionsCount} score sheets
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        <td className="py-4 px-4 max-w-[300px]">
                                                            <div className="space-y-1.5">
                                                                {teacher.classRoles.length > 0 && (
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {teacher.classRoles.map((cr) => (
                                                                            <span
                                                                                key={cr.id}
                                                                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200"
                                                                            >
                                                                                Class Teacher: {cr.label}
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                )}

                                                                {teacher.subjects.length > 0 ? (
                                                                    <SubjectAllocationsCell
                                                                        teacherName={teacher.name}
                                                                        teacherEmail={teacher.email}
                                                                        assignments={teacher.subjects}
                                                                        emptyLabel=""
                                                                        compact
                                                                    />
                                                                ) : (
                                                                    !teacher.isClassTeacher && (
                                                                        <span className="text-xs italic text-slate-400">
                                                                            No class or subject assigned yet
                                                                        </span>
                                                                    )
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="py-4 px-4">
                                                            <StaffCredentialControls
                                                                userId={teacher.userId}
                                                                staffName={teacher.name}
                                                                staffRoleLabel={
                                                                    teacher.isClassTeacher
                                                                        ? "Class Teacher"
                                                                        : "Subject Teacher"
                                                                }
                                                                campusName={teacher.campusName}
                                                                email={teacher.email}
                                                                initialPassword={teacher.password}
                                                                initialIsLegacy={teacher.isLegacyPassword}
                                                                mustChangePassword={teacher.mustChangePassword}
                                                                onPasswordUpdated={handlePasswordUpdated}
                                                            />
                                                        </td>

                                                        <td className="py-4 px-6 text-right space-x-1.5 whitespace-nowrap">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => setSelectedTeacher(teacher)}
                                                                className="rounded-xl text-xs font-bold h-8"
                                                            >
                                                                <Eye className="w-3.5 h-3.5 mr-1.5" />
                                                                Profile
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    setAccessTarget({
                                                                        userId: teacher.userId,
                                                                        name: teacher.name,
                                                                        email: teacher.email,
                                                                        role: "TEACHER",
                                                                        accessStatus: teacher.accessStatus,
                                                                        revokedReason: teacher.revokedReason,
                                                                        suspendedUntil: teacher.suspendedUntil,
                                                                    })
                                                                }
                                                                className="rounded-xl text-xs font-bold h-8 border-rose-200 text-rose-700 hover:bg-rose-50"
                                                            >
                                                                {teacher.accessStatus === "TERMINATED" ||
                                                                teacher.accessStatus === "SUSPENDED"
                                                                    ? "Reinstate"
                                                                    : "Access"}
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Full Teacher / Class Teacher Profile Modal */}
            <Dialog
                open={Boolean(selectedTeacher)}
                onOpenChange={(open) => !open && setSelectedTeacher(null)}
            >
                <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto rounded-2xl">
                    {selectedTeacher && (
                        <>
                            <DialogHeader>
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 font-black text-base flex items-center justify-center">
                                        {selectedTeacher.name.slice(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                        <DialogTitle className="text-xl font-extrabold text-slate-900">
                                            {selectedTeacher.name}
                                        </DialogTitle>
                                        <DialogDescription className="text-xs font-medium">
                                            {selectedTeacher.isClassTeacher && selectedTeacher.isSubjectTeacher
                                                ? "Class Teacher & Subject Educator"
                                                : selectedTeacher.isClassTeacher
                                                ? "Class Teacher (Form Master)"
                                                : selectedTeacher.isSubjectTeacher
                                                ? "Subject Educator"
                                                : "Faculty Staff"}{" "}
                                            • {selectedTeacher.campusName}
                                        </DialogDescription>
                                    </div>
                                </div>
                            </DialogHeader>

                            <div className="space-y-4 py-2 text-xs">
                                {/* Personal & Campus Info */}
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        <span className="text-slate-400 font-semibold block">Campus</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedTeacher.campusName}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        <span className="text-slate-400 font-semibold block">Phone Number</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedTeacher.phone || "Not Provided"}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        <span className="text-slate-400 font-semibold block">Gender</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedTeacher.gender || "Not Specified"}
                                        </span>
                                    </div>
                                </div>

                                {selectedTeacher.address && (
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2">
                                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="text-slate-400 font-semibold block">Residential Address</span>
                                            <span className="font-semibold text-slate-800">
                                                {selectedTeacher.address}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Login Credentials */}
                                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                        Portal Login Credentials
                                    </p>
                                    <StaffCredentialControls
                                        userId={selectedTeacher.userId}
                                        staffName={selectedTeacher.name}
                                        staffRoleLabel={
                                            selectedTeacher.isClassTeacher
                                                ? "Class Teacher"
                                                : "Subject Teacher"
                                        }
                                        campusName={selectedTeacher.campusName}
                                        email={selectedTeacher.email}
                                        initialPassword={selectedTeacher.password}
                                        initialIsLegacy={selectedTeacher.isLegacyPassword}
                                        mustChangePassword={selectedTeacher.mustChangePassword}
                                        onPasswordUpdated={handlePasswordUpdated}
                                    />
                                </div>

                                {/* Class Teacher Roles */}
                                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
                                        Class Teacher Responsibilities ({selectedTeacher.classRoles.length})
                                    </p>
                                    {selectedTeacher.classRoles.length === 0 ? (
                                        <p className="text-slate-400 italic">Not assigned as a Class Teacher.</p>
                                    ) : (
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedTeacher.classRoles.map((cr) => (
                                                <span
                                                    key={cr.id}
                                                    className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold"
                                                >
                                                    {cr.label}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Subject Teaching Assignments */}
                                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600">
                                        Subject Teaching Assignments ({selectedTeacher.subjects.length})
                                    </p>
                                    {selectedTeacher.subjects.length === 0 ? (
                                        <p className="text-slate-400 italic">No subjects assigned.</p>
                                    ) : (
                                        <SubjectAllocationsMatrix
                                            allocations={buildStructuredSubjectAllocations(
                                                selectedTeacher.subjects
                                            )}
                                        />
                                    )}
                                </div>

                                {/* Activity Summary */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                                        <Laptop className="w-4 h-4 text-primary mx-auto mb-1" />
                                        <span className="font-black text-base text-slate-900 block">
                                            {selectedTeacher.examsCreatedCount}
                                        </span>
                                        <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                            Exams Created
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                                        <BookOpen className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                                        <span className="font-black text-base text-slate-900 block">
                                            {selectedTeacher.scoreSubmissionsCount}
                                        </span>
                                        <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                            Score Sheets
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                                        <Calendar className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                                        <span className="font-bold text-xs text-slate-900 block mt-0.5">
                                            {new Date(selectedTeacher.createdAt).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </span>
                                        <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                            Joined
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <PersonnelAccessModal
                target={accessTarget}
                onClose={() => setAccessTarget(null)}
                onCompleted={({ mode, accessStatus }) => {
                    if (!accessTarget) return;
                    if (mode === "HARD_DELETE") {
                        setTeachers((prev) => prev.filter((t) => t.userId !== accessTarget.userId));
                    } else {
                        setTeachers((prev) =>
                            prev.map((t) =>
                                t.userId === accessTarget.userId
                                    ? {
                                          ...t,
                                          accessStatus,
                                          ...(mode === "TERMINATE"
                                              ? { classRoles: [], subjects: [], isClassTeacher: false, isSubjectTeacher: false }
                                              : {}),
                                      }
                                    : t
                            )
                        );
                    }
                }}
            />
        </div>
    );
}

