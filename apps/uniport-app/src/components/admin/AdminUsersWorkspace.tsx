import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { executeAdminMutationWithOffline } from "../../lib/adminOfflineSync";
import { resolvePortalAssetUrl } from "../../lib/config";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import { portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    formatStudentFullName,
    formatStudentListName,
    studentStatusBadgeClass,
} from "../../lib/studentUtils";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";
import { AdminAdminsSection } from "./personnel/AdminAdminsSection";
import { AdminParentsSection } from "./personnel/AdminParentsSection";
import { AdminTeachersSection } from "./personnel/AdminTeachersSection";
import {
    AdminBulkRemoveModal,
    AdminBulkUploadModal,
    AdminRemoveStudentDialog,
} from "./students/AdminStudentBulkModals";
import { AdminStudentEnrollView } from "./students/AdminStudentEnrollView";
import { AdminStudentProfileView } from "./students/AdminStudentProfileView";

const PAGE_SIZE = 30;

interface AdminUsersWorkspaceProps {
    section: "students" | "teachers" | "parents" | "administrators";
    session: PortalSessionState;
    data: any;
    campusId?: string;
    onReloadBootstrap: () => void;
    onNavigateSection?: (tabId: string) => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

export function AdminUsersWorkspace({
    section,
    session,
    data,
    campusId,
    onReloadBootstrap,
    onNavigateSection,
    onOpenDocument,
    onToast,
}: AdminUsersWorkspaceProps) {
    // Students Directory state (full Web parity)
    const [studentSubView, setStudentSubView] = useState<
        { mode: "list" } | { mode: "new" } | { mode: "profile"; studentId: string }
    >({ mode: "list" });
    const [searchInput, setSearchInput] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [studentClassFilter, setStudentClassFilter] = useState("ALL");
    const [studentArmFilter, setStudentArmFilter] = useState("ALL");
    const [studentGenderFilter, setStudentGenderFilter] = useState("ALL");
    const [studentStatusFilter, setStudentStatusFilter] = useState("ALL");
    const [studentPage, setStudentPage] = useState(1);
    const [showBulkUpload, setShowBulkUpload] = useState(false);
    const [showBulkRemove, setShowBulkRemove] = useState(false);
    const [removeTargetStudent, setRemoveTargetStudent] = useState<any | null>(null);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [studentOverrides, setStudentOverrides] = useState<Record<string, any>>({});

    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchInput.trim() !== debouncedQuery) {
                setDebouncedQuery(searchInput.trim());
                setStudentPage(1);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [debouncedQuery, searchInput]);

    useEffect(() => {
        setStudentSubView({ mode: "list" });
    }, [campusId]);

    const postAdmin = (payload: Record<string, any>) =>
        executeAdminMutationWithOffline({
            session,
            campusId,
            payload,
        });

    const classes: any[] = data?.classes || [];
    const schoolDisplayName =
        data?.school?.name || session.school?.schoolName || "your school";

    const allStudents: any[] = useMemo(() => {
        const base: any[] = data?.students || [];
        return base.map((st) => (studentOverrides[st.id] ? { ...st, ...studentOverrides[st.id] } : st));
    }, [data?.students, studentOverrides]);

    const directoryStats = useMemo(() => {
        let active = 0;
        let inactive = 0;
        let graduated = 0;
        for (const s of allStudents) {
            if (s.status === "ACTIVE") active += 1;
            else if (s.status === "INACTIVE") inactive += 1;
            else if (s.status === "GRADUATED") graduated += 1;
        }
        return {
            total: allStudents.length,
            active,
            inactive,
            graduated,
        };
    }, [allStudents]);

    const selectedClassObj = classes.find((c) => c.id === studentClassFilter);
    const availableFilterArms: any[] = selectedClassObj?.arms || [];

    const filteredStudents = useMemo(() => {
        const q = debouncedQuery.toLowerCase();
        return allStudents.filter((s) => {
            if (studentClassFilter !== "ALL" && s.classId !== studentClassFilter) return false;
            if (studentArmFilter !== "ALL" && s.classArmId !== studentArmFilter) return false;
            if (studentGenderFilter !== "ALL" && s.gender !== studentGenderFilter) return false;
            if (studentStatusFilter !== "ALL" && s.status !== studentStatusFilter) return false;
            if (q) {
                const haystack = `${s.firstName || ""} ${s.lastName || ""} ${s.middleName || ""} ${s.admissionNumber || ""
                    } ${s.parentName || ""}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [
        allStudents,
        debouncedQuery,
        studentArmFilter,
        studentClassFilter,
        studentGenderFilter,
        studentStatusFilter,
    ]);

    const totalCount = filteredStudents.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const safePage = Math.min(studentPage, totalPages);
    const pagedStudents = useMemo(
        () => filteredStudents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
        [filteredStudents, safePage]
    );

    const hasActiveFilters =
        Boolean(searchInput.trim()) ||
        studentClassFilter !== "ALL" ||
        studentArmFilter !== "ALL" ||
        studentGenderFilter !== "ALL" ||
        studentStatusFilter !== "ALL";

    const resetAllFilters = () => {
        setSearchInput("");
        setDebouncedQuery("");
        setStudentClassFilter("ALL");
        setStudentArmFilter("ALL");
        setStudentGenderFilter("ALL");
        setStudentStatusFilter("ALL");
        setStudentPage(1);
    };

    const handleExportStudentsPdf = () => {
        if (totalCount === 0) {
            onToast("No student data available to export with current filters.");
            return;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            const { doc, fetchFn } = prepareBlobDownload({
                blob: buildCsvBlob(
                    ["Adm No.", "Full Name", "Class", "Arm", "Gender", "Status", "Parent Name", "Parent Phone"],
                    filteredStudents.map((s) => [
                        s.admissionNumber,
                        formatStudentFullName(s.lastName, s.firstName, s.middleName),
                        s.class?.name || "",
                        s.classArm?.name || "",
                        s.gender,
                        s.status,
                        s.parentName,
                        s.parentPhone,
                    ])
                ),
                title: "Student Roster (Offline CSV Fallback)",
                filename: "Students_Roster.csv",
                mimeType: "text/csv",
            });
            onOpenDocument(doc, fetchFn);
            return;
        }
        setExportingPdf(true);
        const dateStr = new Date().toLocaleDateString().replace(/\//g, "-");
        const safeName = `${schoolDisplayName.replace(/[^a-zA-Z0-9._-]/g, "_")}_Full_Roster_${dateStr}.pdf`;
        armNextPreviewAutoSave();
        onOpenDocument(
            {
                title: "Complete Student Master Directory & Credentials",
                subtitle: `${totalCount} matching student records`,
                filename: safeName,
                mimeType: "application/pdf",
            },
            async () => {
                try {
                    return await portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_STUDENTS_PDF(), {
                        method: "POST",
                        token: session.token,
                        campusId,
                        body: JSON.stringify({
                            campusId,
                            q: debouncedQuery || undefined,
                            classId: studentClassFilter,
                            classArmId: studentArmFilter,
                            gender: studentGenderFilter,
                            status: studentStatusFilter,
                        }),
                    });
                } finally {
                    setExportingPdf(false);
                }
            }
        );
        setTimeout(() => setExportingPdf(false), 1200);
    };

    if (section === "students") {
        if (studentSubView.mode === "new") {
            return (
                <AdminStudentEnrollView
                    classes={classes}
                    schoolName={schoolDisplayName}
                    postAdmin={postAdmin}
                    onBack={() => setStudentSubView({ mode: "list" })}
                    onViewProfile={(sid) => setStudentSubView({ mode: "profile", studentId: sid })}
                    onReloadBootstrap={onReloadBootstrap}
                    onToast={onToast}
                />
            );
        }

        if (studentSubView.mode === "profile") {
            const profileTarget = allStudents.find((s) => s.id === studentSubView.studentId);
            if (!profileTarget) {
                return (
                    <div className="space-y-4">
                        <button
                            type="button"
                            onClick={() => setStudentSubView({ mode: "list" })}
                            className="text-sm font-bold text-primary dark:text-primary-accent hover:underline"
                        >
                            &larr; Back to Student Directory
                        </button>
                        <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] text-center text-sm font-semibold text-slate-500">
                            Student profile record was not found or may have been removed.
                        </div>
                    </div>
                );
            }
            return (
                <AdminStudentProfileView
                    key={profileTarget.id}
                    student={profileTarget}
                    classes={classes}
                    schoolName={schoolDisplayName}
                    session={session}
                    campusId={campusId}
                    postAdmin={postAdmin}
                    onBack={() => setStudentSubView({ mode: "list" })}
                    onStudentUpdated={(updated) =>
                        setStudentOverrides((prev) => ({ ...prev, [updated.id]: updated }))
                    }
                    onReloadBootstrap={onReloadBootstrap}
                    onToast={onToast}
                />
            );
        }

        const startItem = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
        const endItem = Math.min(safePage * PAGE_SIZE, totalCount);
        const pageNumbers: number[] = [];
        const pStart = Math.max(1, safePage - 2);
        const pEnd = Math.min(totalPages, pStart + 4);
        const adjStart = Math.max(1, pEnd - 4);
        for (let p = adjStart; p <= pEnd; p++) pageNumbers.push(p);

        return (
            <div className="space-y-6 pb-8">
                {/* Hero Banner matching Web /admin/students */}
                <PortalHeroHeader
                    badge="School Personnel"
                    title="Student Directory"
                    subtitle={
                        <>
                            Manage enrolled student records, academic placements, and guardian links for{" "}
                            <span className="font-bold text-primary dark:text-primary-accent">
                                {schoolDisplayName}
                            </span>
                            .
                        </>
                    }
                    metaPills={
                        <>
                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                Total Students: {directoryStats.total.toLocaleString()}
                            </span>
                            <span className="px-3 py-1 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                                Active: {directoryStats.active.toLocaleString()}
                            </span>
                        </>
                    }
                    actions={
                        <>
                            <button
                                type="button"
                                onClick={handleExportStudentsPdf}
                                disabled={exportingPdf || totalCount === 0}
                                className="bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 font-bold text-xs px-4 h-10 rounded-xl disabled:opacity-50 inline-flex items-center gap-2"
                            >
                                {exportingPdf ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin text-primary" /> Exporting...
                                    </>
                                ) : (
                                    "Export PDF"
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowBulkRemove(true)}
                                className="h-10 px-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 hover:border-rose-400 text-xs font-bold"
                            >
                                Bulk Remove
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowBulkUpload(true)}
                                className="bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 font-bold text-xs px-4 h-10 rounded-xl"
                            >
                                Bulk Enroll
                            </button>
                            <button
                                type="button"
                                onClick={() => setStudentSubView({ mode: "new" })}
                                className="bg-primary hover:bg-primary/90 text-white font-bold text-xs px-4 h-10 rounded-xl shadow-sm inline-flex items-center"
                            >
                                Enroll Student
                            </button>
                        </>
                    }
                />

                {/* Enrollment KPI Stat Cards matching Web /admin/students */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4">
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Total Registered
                        </p>
                        <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary dark:text-primary-accent mt-1 tabular-nums">
                            {directoryStats.total.toLocaleString()}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            Cumulative student roster
                        </p>
                    </div>

                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4">
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            Active Enrollment
                        </p>
                        <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                            {directoryStats.active.toLocaleString()}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            Currently attending classes
                        </p>
                    </div>

                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4">
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            Inactive / Deferred
                        </p>
                        <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
                            {directoryStats.inactive.toLocaleString()}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            Paused or deferred status
                        </p>
                    </div>

                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 shadow-sm p-4">
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                            Graduated Alumni
                        </p>
                        <p className="text-2xl sm:text-3xl font-black tracking-tight text-violet-700 dark:text-violet-300 mt-1 tabular-nums">
                            {directoryStats.graduated.toLocaleString()}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                            Completed final class level
                        </p>
                    </div>
                </div>

                {/* Search & Filters matching Web directory-filters.tsx */}
                <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-primary/15 shadow-sm p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                        <div className="lg:col-span-4 space-y-1.5">
                            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                                Search Student
                            </label>
                            <div className="relative">
                                <input
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    placeholder="Name, admission number, or guardian..."
                                    className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 pr-16 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                />
                                {searchInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchInput("");
                                            setDebouncedQuery("");
                                            setStudentPage(1);
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-primary dark:text-primary-accent hover:bg-primary/10 px-2 py-1 rounded-lg transition-colors"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-2 space-y-1.5">
                            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                                Class
                            </label>
                            <select
                                value={studentClassFilter}
                                onChange={(e) => {
                                    setStudentClassFilter(e.target.value);
                                    setStudentArmFilter("ALL");
                                    setStudentPage(1);
                                }}
                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            >
                                <option value="ALL">All Classes</option>
                                {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lg:col-span-2 space-y-1.5">
                            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                                Arm
                            </label>
                            <select
                                value={studentArmFilter}
                                disabled={
                                    studentClassFilter === "ALL" || availableFilterArms.length === 0
                                }
                                onChange={(e) => {
                                    setStudentArmFilter(e.target.value);
                                    setStudentPage(1);
                                }}
                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-100/80 dark:disabled:bg-slate-900 disabled:text-slate-600 disabled:cursor-not-allowed"
                            >
                                <option value="ALL">All Arms</option>
                                {availableFilterArms.map((a: any) => (
                                    <option key={a.id} value={a.id}>
                                        {a.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lg:col-span-2 space-y-1.5">
                            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                                Gender
                            </label>
                            <select
                                value={studentGenderFilter}
                                onChange={(e) => {
                                    setStudentGenderFilter(e.target.value);
                                    setStudentPage(1);
                                }}
                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            >
                                <option value="ALL">All Genders</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                            </select>
                        </div>

                        <div className="lg:col-span-2 space-y-1.5">
                            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                                Status
                            </label>
                            <select
                                value={studentStatusFilter}
                                onChange={(e) => {
                                    setStudentStatusFilter(e.target.value);
                                    setStudentPage(1);
                                }}
                                className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="ACTIVE">Active</option>
                                <option value="INACTIVE">Inactive</option>
                                <option value="GRADUATED">Graduated</option>
                                <option value="EXPELLED">Expelled</option>
                            </select>
                        </div>
                    </div>

                    {hasActiveFilters && (
                        <div className="flex items-center justify-between pt-3 border-t border-primary/10 text-sm">
                            <span className="text-slate-700 dark:text-slate-300 font-semibold">
                                Filtered view active
                            </span>
                            <button
                                type="button"
                                onClick={resetAllFilters}
                                className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 rounded-xl"
                            >
                                Reset all filters
                            </button>
                        </div>
                    )}
                </div>

                {/* Enrolled Students Section matching Web /admin/students */}
                <div className="bg-white dark:bg-[#090f24] border border-primary/15 rounded-2xl shadow-sm overflow-hidden">
                    {/* Section Header + Quick Status Segmented Tabs */}
                    <div className="px-6 py-5 border-b border-primary/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                                Enrolled Students
                            </h2>
                            <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                                {totalCount === 0
                                    ? "0 matching records"
                                    : `Showing ${startItem}–${endItem} of ${totalCount.toLocaleString()} student${totalCount === 1 ? "" : "s"
                                    }`}
                            </p>
                        </div>

                        <div className="inline-flex flex-wrap items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl gap-1 self-start md:self-auto">
                            {[
                                { key: "ALL", label: "All" },
                                { key: "ACTIVE", label: "Active" },
                                { key: "INACTIVE", label: "Inactive" },
                                { key: "GRADUATED", label: "Graduated" },
                            ].map((tab) => {
                                const isCurrent = studentStatusFilter === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => {
                                            setStudentStatusFilter(tab.key);
                                            setStudentPage(1);
                                        }}
                                        className={`h-9 px-3.5 inline-flex items-center rounded-lg text-sm transition-colors ${isCurrent
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 dark:text-slate-300 hover:text-primary hover:bg-white/80 dark:hover:bg-slate-800 font-semibold"
                                            }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Enrolled Students Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-primary/[0.05] border-b border-primary/15">
                                    <th className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Student Name
                                    </th>
                                    <th className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Admission No.
                                    </th>
                                    <th className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Class &amp; Arm
                                    </th>
                                    <th className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Gender
                                    </th>
                                    <th className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Guardian Contact
                                    </th>
                                    <th className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                        Status
                                    </th>
                                    <th className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 bg-white dark:bg-[#090f24]">
                                {pagedStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-16 text-center px-4">
                                            <p className="text-base font-bold text-slate-900 dark:text-white">
                                                No student records found
                                            </p>
                                            <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mt-1">
                                                {hasActiveFilters
                                                    ? "Try adjusting or resetting your search filters above."
                                                    : "Get started by enrolling an individual student or uploading an Excel/CSV roster."}
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    pagedStudents.map((st) => {
                                        const listName = formatStudentListName(
                                            st.lastName,
                                            st.firstName,
                                            st.middleName
                                        );
                                        const fullName = formatStudentFullName(
                                            st.lastName,
                                            st.firstName,
                                            st.middleName
                                        );
                                        const initials = `${st.firstName?.[0] || ""}${st.lastName?.[0] || ""
                                            }`.toUpperCase();
                                        const photoSrc = resolvePortalAssetUrl(st.passportPhoto);

                                        return (
                                            <tr
                                                key={st.id}
                                                className="hover:bg-primary/[0.03] transition-colors"
                                            >
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        {photoSrc ? (
                                                            <div className="h-10 w-10 overflow-hidden rounded-full border border-primary/20 shrink-0 bg-primary/5">
                                                                <img
                                                                    src={photoSrc}
                                                                    alt={fullName}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className="h-10 w-10 rounded-full bg-primary/10 border border-primary/20 text-primary dark:text-primary-accent flex items-center justify-center font-bold text-sm shrink-0">
                                                                {initials}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <button
                                                                type="button"
                                                                title={fullName}
                                                                onClick={() =>
                                                                    setStudentSubView({
                                                                        mode: "profile",
                                                                        studentId: st.id,
                                                                    })
                                                                }
                                                                className="text-left text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white hover:text-primary dark:hover:text-primary-accent transition-colors block truncate"
                                                            >
                                                                {listName}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4">
                                                    <span className="inline-block bg-violet-50/80 dark:bg-violet-950/50 text-violet-900 dark:text-violet-200 border border-violet-200 dark:border-violet-800 font-mono text-xs font-bold px-2.5 py-1 rounded-lg">
                                                        {st.admissionNumber}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-4">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="inline-flex items-center bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-xs font-bold px-2.5 py-1 rounded-lg">
                                                            {st.class?.name || "Unassigned"}
                                                        </span>
                                                        {st.classArm?.name && (
                                                            <span className="inline-flex items-center bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 text-xs font-bold px-2.5 py-1 rounded-lg">
                                                                {st.classArm.name}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                                                    {st.gender || "—"}
                                                </td>

                                                <td className="px-4 py-4">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[170px]">
                                                                {st.parentName || "—"}
                                                            </span>
                                                            {st.parentId && (
                                                                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-lg">
                                                                    Linked
                                                                </span>
                                                            )}
                                                        </div>
                                                        {st.parentPhone && (
                                                            <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 block mt-0.5">
                                                                {st.parentPhone}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4">
                                                    <span
                                                        className={`inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg border ${studentStatusBadgeClass(
                                                            st.status
                                                        )}`}
                                                    >
                                                        {st.status}
                                                    </span>
                                                </td>

                                                <td className="px-6 py-4 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setStudentSubView({
                                                                    mode: "profile",
                                                                    studentId: st.id,
                                                                })
                                                            }
                                                            className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 rounded-xl transition-colors"
                                                        >
                                                            View Record
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setRemoveTargetStudent(st)}
                                                            className="h-9 px-3.5 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 border border-rose-200 dark:border-rose-800 rounded-xl transition-colors"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer matching Web /admin/students */}
                    {totalPages > 1 && (
                        <div className="border-t border-primary/15 bg-primary/[0.03] px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                Page{" "}
                                <span className="font-black text-slate-900 dark:text-white">
                                    {safePage}
                                </span>{" "}
                                of{" "}
                                <span className="font-black text-slate-900 dark:text-white">
                                    {totalPages}
                                </span>{" "}
                                ({totalCount.toLocaleString()} total records)
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 rounded-xl disabled:opacity-50"
                                >
                                    Previous
                                </button>

                                {pageNumbers.map((p) => (
                                    <button
                                        key={p}
                                        type="button"
                                        onClick={() => setStudentPage(p)}
                                        className={`h-9 min-w-[36px] px-3 text-xs sm:text-sm font-bold rounded-xl ${p === safePage
                                            ? "bg-primary hover:bg-primary/90 text-white shadow-sm"
                                            : "bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50"
                                            }`}
                                    >
                                        {p}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() =>
                                        setStudentPage((p) => Math.min(totalPages, p + 1))
                                    }
                                    className="h-9 px-3.5 text-xs sm:text-sm font-bold bg-white dark:bg-slate-900 hover:bg-primary/5 text-primary dark:text-primary-accent border border-primary/25 hover:border-primary/50 rounded-xl disabled:opacity-50"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Web-Parity Modals */}
                <AdminBulkUploadModal
                    open={showBulkUpload}
                    onClose={() => setShowBulkUpload(false)}
                    postAdmin={postAdmin}
                    onOpenDocument={onOpenDocument}
                    onReloadBootstrap={onReloadBootstrap}
                />

                <AdminBulkRemoveModal
                    open={showBulkRemove}
                    onClose={() => setShowBulkRemove(false)}
                    classes={classes}
                    postAdmin={postAdmin}
                    onReloadBootstrap={onReloadBootstrap}
                />

                <AdminRemoveStudentDialog
                    student={removeTargetStudent}
                    onClose={() => setRemoveTargetStudent(null)}
                    postAdmin={postAdmin}
                    onRemoved={(name) => {
                        onToast(`${name} removed from student directory.`);
                        onReloadBootstrap();
                    }}
                />
            </div>
        );
    }

    if (section === "teachers") {
        return (
            <AdminTeachersSection
                session={session}
                data={data}
                campusId={campusId}
                schoolDisplayName={schoolDisplayName}
                postAdmin={postAdmin}
                onReloadBootstrap={onReloadBootstrap}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (section === "parents") {
        return (
            <AdminParentsSection
                session={session}
                data={data}
                campusId={campusId}
                schoolDisplayName={schoolDisplayName}
                postAdmin={postAdmin}
                onReloadBootstrap={onReloadBootstrap}
                onNavigateSection={onNavigateSection}
                onToast={onToast}
            />
        );
    }

    // section === "administrators"
    return (
        <AdminAdminsSection
            session={session}
            campusId={campusId}
            schoolDisplayName={schoolDisplayName}
            campusName={data?.school?.campusName}
            postAdmin={postAdmin}
            onToast={onToast}
        />
    );
}

