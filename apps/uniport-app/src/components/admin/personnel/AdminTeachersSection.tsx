import { useEffect, useMemo, useState } from "react";
import {
    FileDown,
    Loader2,
    RotateCcw,
    Search,
    Settings2,
    ShieldAlert,
    Upload,
    UserPlus,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../../lib/auth";
import { buildCsvBlob, prepareBlobDownload } from "../../../lib/csvExport";
import { portalFetchBlob } from "../../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { getInitials } from "../../../lib/staffUtils";
import { UniPortSubjectAllocationsCell } from "../../shared/SubjectAllocationsCell";
import { PortalHeroHeader } from "../../shared/PortalHeroHeader";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../../RichFilePreviewCanvas";
import { AdminTeacherAssignmentsView } from "./AdminTeacherAssignmentsView";
import { AdminTeacherBulkModal } from "./AdminTeacherBulkModal";
import { AdminTeacherCreateView } from "./AdminTeacherCreateView";
import {
    InAppPersonnelAccessModal,
    UniPortPersonnelAccessBadge,
    type UniPortPersonnelAccessTarget,
} from "../../shared/InAppPersonnelAccessModal";

type TeacherRoleFilter = "ALL" | "CLASS" | "SUBJECT" | "UNASSIGNED";
type PersonnelAccessFilter = "ACTIVE" | "SUSPENDED" | "TERMINATED" | "ALL";

interface AdminTeachersSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    schoolDisplayName: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

export function AdminTeachersSection({
    session,
    data,
    campusId,
    schoolDisplayName,
    postAdmin,
    onReloadBootstrap,
    onOpenDocument,
    onToast,
}: AdminTeachersSectionProps) {
    const [subView, setSubView] = useState<
        { mode: "list" } | { mode: "new" } | { mode: "assignments"; teacherId: string; fallback?: any }
    >({ mode: "list" });

    const [searchQuery, setSearchQuery] = useState("");
    const [filterRole, setFilterRole] = useState<TeacherRoleFilter>("ALL");
    const [filterAccess, setFilterAccess] = useState<PersonnelAccessFilter>("ACTIVE");
    const [filterClassId, setFilterClassId] = useState("ALL");
    const [filterSubject, setFilterSubject] = useState("ALL");

    const [showBulkModal, setShowBulkModal] = useState(false);
    const [accessTarget, setAccessTarget] = useState<UniPortPersonnelAccessTarget | null>(null);
    const [exportingPdf, setExportingPdf] = useState(false);

    useEffect(() => {
        setSubView({ mode: "list" });
    }, [campusId]);

    const teachers: any[] = data?.teachers || [];
    const classes: any[] = data?.classes || [];
    const allSubjects: any[] = data?.allSubjects || [];

    const availableClasses = useMemo(() => {
        const active = classes.filter((c) => !c.status || c.status === "ACTIVE");
        const source = active.length > 0 ? active : classes;
        return [...source].sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    }, [classes]);

    const availableSubjects = useMemo(() => {
        const names = new Set<string>();
        for (const t of teachers) {
            for (const sa of t.subjectAssignments || []) {
                if (sa?.subject?.name) names.add(sa.subject.name);
            }
        }
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [teachers]);

    // 4 Overview KPI stats matching Web `/admin/teachers/page.tsx`
    const accessCounts = useMemo(() => {
        let active = 0;
        let suspended = 0;
        let terminated = 0;
        for (const t of teachers) {
            const st = String(t.user?.accessStatus || t.accessStatus || "ACTIVE").toUpperCase();
            if (st === "TERMINATED") terminated += 1;
            else if (st === "SUSPENDED") suspended += 1;
            else active += 1;
        }
        return { active, suspended, terminated, all: teachers.length };
    }, [teachers]);

    const stats = useMemo(() => {
        let activeTotal = 0;
        let classTeachers = 0;
        let subjectTeachers = 0;
        let unassigned = 0;
        for (const t of teachers) {
            const st = String(t.user?.accessStatus || t.accessStatus || "ACTIVE").toUpperCase();
            if (st === "TERMINATED") continue;
            activeTotal += 1;
            const hasClassRole = (t.classTeacherRoles || []).length > 0;
            const hasSubjects = (t.subjectAssignments || []).length > 0;
            if (hasClassRole) classTeachers += 1;
            if (hasSubjects) subjectTeachers += 1;
            if (!hasClassRole && !hasSubjects) unassigned += 1;
        }
        return {
            total: activeTotal,
            classTeachers,
            subjectTeachers,
            unassigned,
        };
    }, [teachers]);

    const filteredTeachers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return teachers.filter((t) => {
            const st = String(t.user?.accessStatus || t.accessStatus || "ACTIVE").toUpperCase();
            if (filterAccess !== "ALL" && st !== filterAccess) return false;

            const classRoles: any[] = t.classTeacherRoles || [];
            const subjects: any[] = t.subjectAssignments || [];

            if (filterRole === "CLASS" && classRoles.length === 0) return false;
            if (filterRole === "SUBJECT" && subjects.length === 0) return false;
            if (filterRole === "UNASSIGNED" && (classRoles.length > 0 || subjects.length > 0)) {
                return false;
            }

            if (filterClassId !== "ALL") {
                const matchesClass =
                    classRoles.some((r) => (r.classId || r.class?.id) === filterClassId) ||
                    subjects.some((s) => (s.classId || s.class?.id) === filterClassId);
                if (!matchesClass) return false;
            }

            if (filterSubject !== "ALL") {
                if (!subjects.some((s) => s.subject?.name === filterSubject)) return false;
            }

            if (q) {
                const subjectText = subjects
                    .map((s) => `${s.subject?.name || ""} ${s.class?.name || ""} ${s.classArm?.name || ""}`)
                    .join(" ");
                const classText = classRoles
                    .map((r) => `${r.class?.name || ""} ${r.classArm?.name || ""}`)
                    .join(" ");
                const haystack = `${t.user?.name || ""} ${t.user?.email || ""} ${t.phone || ""} ${subjectText} ${classText}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }

            return true;
        });
    }, [filterClassId, filterRole, filterSubject, searchQuery, teachers]);

    const hasActiveFilters =
        Boolean(searchQuery.trim()) ||
        filterAccess !== "ACTIVE" ||
        filterRole !== "ALL" ||
        filterClassId !== "ALL" ||
        filterSubject !== "ALL";

    const resetFilters = () => {
        setSearchQuery("");
        setFilterAccess("ACTIVE");
        setFilterRole("ALL");
        setFilterClassId("ALL");
        setFilterSubject("ALL");
    };

    const handleExportPdf = () => {
        if (filteredTeachers.length === 0) {
            onToast("No teacher data available to export.");
            return;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            const { doc, fetchFn } = prepareBlobDownload({
                blob: buildCsvBlob(
                    ["Staff Name", "Gender", "Phone", "Subjects Taught", "Class Teacher Role", "Email"],
                    filteredTeachers.map((t) => [
                        t.user?.name || `${t.firstName} ${t.lastName}`.trim(),
                        t.gender || "N/A",
                        t.phone || "N/A",
                        (t.subjectAssignments || [])
                            .map(
                                (s: any) =>
                                    `${s.subject?.name || ""} (${s.class?.name || ""}${s.classArm?.name ? ` ${s.classArm.name}` : ""
                                    })`
                            )
                            .join("; "),
                        (t.classTeacherRoles || [])
                            .map((r: any) => `${r.class?.name || ""}${r.classArm?.name ? ` ${r.classArm.name}` : ""}`)
                            .join("; "),
                        t.user?.email || "",
                    ])
                ),
                title: "Staff Directory (Offline CSV Fallback)",
                filename: "Staff_Roster.csv",
                mimeType: "text/csv",
            });
            onOpenDocument(doc, fetchFn);
            return;
        }

        setExportingPdf(true);
        const dateStr = new Date().toLocaleDateString().replace(/\//g, "-");
        const safeName = `${schoolDisplayName.replace(/[^a-zA-Z0-9._-]/g, "_")}_Staff_Roster_${dateStr}.pdf`;
        armNextPreviewAutoSave();
        onOpenDocument(
            {
                title: "Complete Staff Directory & Credentials Roster",
                subtitle: `${filteredTeachers.length} faculty account${filteredTeachers.length === 1 ? "" : "s"}`,
                filename: safeName,
                mimeType: "application/pdf",
            },
            async () => {
                try {
                    return await portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_TEACHERS_PDF(), {
                        method: "POST",
                        token: session.token,
                        campusId,
                        body: JSON.stringify({
                            campusId,
                            q: searchQuery.trim() || undefined,
                            role: filterRole,
                            classId: filterClassId,
                            subject: filterSubject,
                        }),
                    });
                } finally {
                    setExportingPdf(false);
                }
            }
        );
        setTimeout(() => setExportingPdf(false), 1200);
    };

    if (subView.mode === "new") {
        return (
            <AdminTeacherCreateView
                postAdmin={postAdmin}
                onBack={() => setSubView({ mode: "list" })}
                onAssignTeacher={(teacher) =>
                    setSubView({
                        mode: "assignments",
                        teacherId: teacher.id,
                        fallback: teacher,
                    })
                }
                onReloadBootstrap={onReloadBootstrap}
                onToast={onToast}
            />
        );
    }

    if (subView.mode === "assignments") {
        const currentTeacher =
            teachers.find((t) => t.id === subView.teacherId) || subView.fallback;
        if (!currentTeacher) {
            setSubView({ mode: "list" });
            return null;
        }
        return (
            <AdminTeacherAssignmentsView
                teacher={currentTeacher}
                classes={classes}
                allSubjects={allSubjects}
                postAdmin={postAdmin}
                onBack={() => setSubView({ mode: "list" })}
                onReloadBootstrap={onReloadBootstrap}
                onToast={onToast}
            />
        );
    }

    const roleTabs: Array<{ key: TeacherRoleFilter; label: string; count: number }> = [
        { key: "ALL", label: "All Staff", count: stats.total },
        { key: "CLASS", label: "Class Teachers", count: stats.classTeachers },
        { key: "SUBJECT", label: "Subject Teachers", count: stats.subjectTeachers },
        { key: "UNASSIGNED", label: "Unassigned", count: stats.unassigned },
    ];

    return (
        <div className="space-y-6">
            {/* Hero Banner matching Web /admin/teachers */}
            <PortalHeroHeader
                badge="School Faculty & Personnel"
                title="Teachers & Academic Staff"
                subtitle={
                    <>
                        Manage faculty accounts, class teacher appointments, and subject allocations for{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                            {schoolDisplayName}
                        </span>
                        .
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            Total Staff: {stats.total}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                            Class Teachers: {stats.classTeachers}
                        </span>
                    </>
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <button
                            type="button"
                            disabled={exportingPdf || teachers.length === 0}
                            onClick={handleExportPdf}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-primary/40 disabled:opacity-50"
                        >
                            {exportingPdf ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <FileDown className="w-4 h-4" />
                            )}
                            {exportingPdf ? "Exporting..." : "Export PDF"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowBulkModal(true)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-primary/40"
                        >
                            <Upload className="w-4 h-4" />
                            Bulk Upload
                        </button>

                        <button
                            type="button"
                            onClick={() => setSubView({ mode: "new" })}
                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5 shadow-sm hover:opacity-95"
                        >
                            <UserPlus className="w-4 h-4" />
                            Add Teacher
                        </button>
                    </div>
                }
            />

            {/* 4 Overview KPI Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                        Total Staff
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {stats.total}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Academic instructors
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        Class Teachers
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 dark:text-indigo-200 mt-2 tabular-nums">
                        {stats.classTeachers}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Managing class arms
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Subject Teachers
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 dark:text-emerald-200 mt-2 tabular-nums">
                        {stats.subjectTeachers}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Active curriculum roles
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Unassigned Staff
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-800 dark:text-amber-200 mt-2 tabular-nums">
                        {stats.unassigned}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Awaiting allocations
                    </p>
                </div>
            </div>

            {/* Filters Card + Role Segmented Tabs */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-sm text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        {(
                            [
                                { key: "ACTIVE", label: "Active Staff", count: accessCounts.active },
                                { key: "SUSPENDED", label: "Suspended", count: accessCounts.suspended },
                                { key: "TERMINATED", label: "Terminated", count: accessCounts.terminated },
                                { key: "ALL", label: "All Records", count: accessCounts.all },
                            ] as const
                        ).map((pill) => (
                            <button
                                key={pill.key}
                                type="button"
                                onClick={() => setFilterAccess(pill.key)}
                                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                                    filterAccess === pill.key
                                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm"
                                        : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800"
                                }`}
                            >
                                {pill.label} ({pill.count})
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        {roleTabs.map((tab) => {
                            const active = filterRole === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setFilterRole(tab.key)}
                                    className={`px-3 py-1.5 rounded-lg font-bold transition ${active
                                            ? "bg-primary text-primary-foreground shadow-sm"
                                            : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800"
                                        }`}
                                >
                                    {tab.label} ({tab.count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                            Showing {filteredTeachers.length} of {teachers.length} staff
                        </span>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="inline-flex items-center gap-1 text-rose-600 font-bold hover:underline"
                            >
                                <RotateCcw className="w-3.5 h-3.5" /> Reset filters
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <label className="md:col-span-6 space-y-1 block">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Search Faculty
                        </span>
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by teacher name, email, phone, subject, or class..."
                                className="w-full pl-9 pr-14 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-0.5"
                                >
                                    <X className="w-3 h-3" /> Clear
                                </button>
                            )}
                        </div>
                    </label>

                    <label className="md:col-span-3 space-y-1 block">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Class Level
                        </span>
                        <select
                            value={filterClassId}
                            onChange={(e) => setFilterClassId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        >
                            <option value="ALL">All Classes</option>
                            {availableClasses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="md:col-span-3 space-y-1 block">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Assigned Subject
                        </span>
                        <select
                            value={filterSubject}
                            onChange={(e) => setFilterSubject(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        >
                            <option value="ALL">All Subjects</option>
                            {availableSubjects.map((subName) => (
                                <option key={subName} value={subName}>
                                    {subName}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>

            {/* 5-Column Directory Table matching Web TeacherDirectoryTable */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                {teachers.length === 0 ? (
                    <div className="p-12 text-center space-y-2 text-xs">
                        <p className="text-base font-black text-slate-800 dark:text-slate-100">
                            No teachers registered yet
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Click &quot;Add Teacher&quot; above to onboard academic staff.
                        </p>
                    </div>
                ) : filteredTeachers.length === 0 ? (
                    <div className="p-12 text-center space-y-2 text-xs">
                        <p className="text-base font-black text-slate-800 dark:text-slate-100">
                            No staff members match your filters
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Try clearing or changing the active search, role, class, or subject filters.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                    <th className="p-3.5">Teacher</th>
                                    <th className="p-3.5">Class Teacher Role</th>
                                    <th className="p-3.5">Subject Allocations</th>
                                    <th className="p-3.5">Phone</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredTeachers.map((t) => {
                                    const roles: any[] = t.classTeacherRoles || [];
                                    const fullName =
                                        t.user?.name ||
                                        `${t.firstName || ""} ${t.lastName || ""}`.trim();

                                    return (
                                        <tr
                                            key={t.id}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                        >
                                            <td className="p-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center font-black shrink-0">
                                                        {getInitials(fullName, "ST")}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setSubView({
                                                                        mode: "assignments",
                                                                        teacherId: t.id,
                                                                        fallback: t,
                                                                    })
                                                                }
                                                                className="font-bold text-slate-900 dark:text-slate-100 hover:text-primary dark:hover:text-primary-accent hover:underline text-left block truncate"
                                                            >
                                                                {fullName}
                                                            </button>
                                                            <UniPortPersonnelAccessBadge
                                                                accessStatus={t.user?.accessStatus || t.accessStatus}
                                                                suspendedUntil={t.user?.suspendedUntil || t.suspendedUntil}
                                                            />
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                            {t.user?.email || "—"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="p-3.5">
                                                {roles.length === 0 ? (
                                                    <span className="text-slate-400 italic">
                                                        Not a class teacher
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {roles.map((r) => (
                                                            <span
                                                                key={r.id}
                                                                className="px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px]"
                                                            >
                                                                {r.class?.name || "Class"}
                                                                {r.classArm?.name
                                                                    ? ` (${r.classArm.name})`
                                                                    : ""}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>

                                            <td className="p-3.5">
                                                <UniPortSubjectAllocationsCell
                                                    teacherName={fullName}
                                                    teacherEmail={t.user?.email}
                                                    assignments={t.subjectAssignments || []}
                                                    onManageAssignments={() =>
                                                        setSubView({
                                                            mode: "assignments",
                                                            teacherId: t.id,
                                                            fallback: t,
                                                        })
                                                    }
                                                />
                                            </td>

                                            <td className="p-3.5 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                                                {t.phone || "—"}
                                            </td>

                                            <td className="p-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSubView({
                                                                mode: "assignments",
                                                                teacherId: t.id,
                                                                fallback: t,
                                                            })
                                                        }
                                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 hover:border-primary/50 hover:text-primary dark:hover:text-primary-accent inline-flex items-center gap-1"
                                                    >
                                                        <Settings2 className="w-3.5 h-3.5" />
                                                        Manage Assignments
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setAccessTarget({
                                                                userId: t.userId || t.user?.id || "",
                                                                name: fullName,
                                                                email: t.user?.email || "",
                                                                role: "TEACHER",
                                                                accessStatus:
                                                                    t.user?.accessStatus || t.accessStatus || "ACTIVE",
                                                                revokedReason:
                                                                    t.user?.revokedReason || t.revokedReason || null,
                                                                suspendedUntil:
                                                                    t.user?.suspendedUntil || t.suspendedUntil || null,
                                                            })
                                                        }
                                                        className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold inline-flex items-center gap-1"
                                                    >
                                                        <ShieldAlert className="w-3.5 h-3.5" />
                                                        Manage Access
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <AdminTeacherBulkModal
                open={showBulkModal}
                onClose={() => setShowBulkModal(false)}
                onSubmitTeachers={(rows) =>
                    postAdmin({ action: "BULK_IMPORT_TEACHERS", teachers: rows })
                }
                onOpenDocument={onOpenDocument}
                onSuccessRefresh={onReloadBootstrap}
                onToast={onToast}
            />

            <InAppPersonnelAccessModal
                target={accessTarget}
                portalMode="ADMIN"
                token={session.token}
                campusId={campusId}
                onClose={() => setAccessTarget(null)}
                onCompleted={() => onReloadBootstrap()}
                onToast={onToast}
            />
        </div>
    );
}

