"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
    ArrowDown,
    ArrowUp,
    BookOpen,
    Building2,
    CheckCircle2,
    CheckSquare,
    Download,
    Eye,
    FileDown,
    FileSpreadsheet,
    FileText,
    Filter,
    FolderTree,
    Plus,
    RefreshCw,
    RotateCcw,
    Send,
    Settings2,
    ShieldCheck,
    SlidersHorizontal,
    Trash2,
    X,
} from "lucide-react";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    LessonNoteDocumentPreview,
    LessonNoteItemData,
    LessonNoteSectionPreviewDef,
} from "./LessonNoteDocumentPreview";

interface CampusOption {
    id: string;
    name: string;
    campusName?: string | null;
}

interface WorkspaceResponse {
    settings: {
        approvalMode: "DIRECT_TO_ADMIN" | "HOD_THEN_ADMIN" | "HOD_FINAL";
        defaultWeeksPerTerm: number;
        preventDuplicateWeekNote: boolean;
        autoLockAfterApproval: boolean;
        useStructuredPresentationTable: boolean;
    };
    templates: Array<{
        id: string;
        name: string;
        description?: string | null;
        departmentId?: string | null;
        isDefault: boolean;
        sections: LessonNoteSectionPreviewDef[];
    }>;
    departments: Array<{
        id: string;
        name: string;
        hodTeacherId?: string | null;
        hodTeacherName?: string | null;
        subjectCount: number;
        subjectIds: string[];
    }>;
    sessions: Array<{
        id: string;
        name: string;
        terms: Array<{ id: string; name: string }>;
    }>;
    activeSessionId: string | null;
    activeTermId: string | null;
    classes: Array<{ id: string; name: string }>;
    subjects: Array<{
        id: string;
        name: string;
        classId: string;
        class: { id: string; name: string };
        departmentId?: string | null;
    }>;
    stats: {
        totalPrepared: number;
        draft: number;
        submittedHod: number;
        submittedAdmin: number;
        returned: number;
        approved: number;
        totalExpected: number;
        outstanding: number;
        hodPendingCount: number;
        adminPendingCount: number;
    };
    notes: LessonNoteItemData[];
    complianceByTeacher: Array<{
        teacherId: string;
        teacherName: string;
        email: string;
        assignedSubjectCount: number;
        expected: number;
        prepared: number;
        submitted: number;
        approved: number;
        returned: number;
        outstanding: number;
        compliancePct: number;
        weekStatuses: string[];
    }>;
}

const WEEK_COLORS: Record<string, string> = {
    APPROVED: "bg-emerald-500 text-white",
    SUBMITTED: "bg-indigo-500 text-white",
    RETURNED: "bg-amber-500 text-white",
    DRAFT: "bg-slate-400 text-white",
    MISSING: "bg-slate-100 text-slate-400 border border-slate-200",
};

export function LessonNoteOversightWorkspace({
    roleLabel,
    campuses,
    initialCampusId,
}: {
    roleLabel: "Admin" | "Director";
    campuses: CampusOption[];
    initialCampusId: string;
}) {
    const [campusId, setCampusId] = useState(initialCampusId);
    const [tab, setTab] = useState<"queue" | "compliance" | "departments" | "templates">("queue");
    const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Filters
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [classFilter, setClassFilter] = useState("");
    const [departmentFilter, setDepartmentFilter] = useState("");
    const [searchQuery, setSearchQuery] = useState("");

    // Selection & review modal
    const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
    const [activeNote, setActiveNote] = useState<LessonNoteItemData | null>(null);
    const [reviewComment, setReviewComment] = useState("");

    // Department drawer state
    const [deptModalOpen, setDeptModalOpen] = useState(false);
    const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
    const [deptName, setDeptName] = useState("");
    const [deptHodTeacherId, setDeptHodTeacherId] = useState("");
    const [deptSubjectIds, setDeptSubjectIds] = useState<string[]>([]);

    // Template editor state
    const [editingTplId, setEditingTplId] = useState<string>("");
    const [tplName, setTplName] = useState("");
    const [tplDescription, setTplDescription] = useState("");
    const [tplDepartmentId, setTplDepartmentId] = useState("");
    const [tplIsDefault, setTplIsDefault] = useState(false);
    const [tplSections, setTplSections] = useState<LessonNoteSectionPreviewDef[]>([]);

    // Settings draft
    const [settingsDraft, setSettingsDraft] = useState<WorkspaceResponse["settings"] | null>(null);

    const activeCampusName = useMemo(() => {
        const match = campuses.find((c) => c.id === campusId);
        return match ? match.campusName || match.name : "Campus Workspace";
    }, [campuses, campusId]);

    const loadWorkspace = useCallback(async () => {
        if (!campusId) return;
        try {
            setLoading(true);
            const params = new URLSearchParams({ campusId, scope: "all" });
            if (sessionId) params.set("sessionId", sessionId);
            if (termId) params.set("termId", termId);
            if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
            if (classFilter) params.set("classId", classFilter);
            if (departmentFilter) params.set("departmentId", departmentFilter);
            if (searchQuery.trim()) params.set("search", searchQuery.trim());

            const res = await fetch(`/api/portal/lesson-notes?${params.toString()}`, {
                cache: "no-store",
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Failed to load Lesson Note oversight workspace");
            }
            setWorkspace(data);
            setSettingsDraft(data.settings);

            if (!sessionId && data.activeSessionId) setSessionId(data.activeSessionId);
            if (!termId && data.activeTermId) setTermId(data.activeTermId);

            if (Array.isArray(data.templates) && data.templates.length > 0) {
                const chosen =
                    data.templates.find((t: any) => t.id === editingTplId) ||
                    data.templates.find((t: any) => t.isDefault) ||
                    data.templates[0];
                if (chosen) {
                    setEditingTplId(chosen.id);
                    setTplName(chosen.name);
                    setTplDescription(chosen.description || "");
                    setTplDepartmentId(chosen.departmentId || "");
                    setTplIsDefault(Boolean(chosen.isDefault));
                    setTplSections(chosen.sections || []);
                }
            }
        } catch (err: any) {
            toast.error(err?.message || "Failed to load Lesson Notes");
        } finally {
            setLoading(false);
        }
    }, [
        campusId,
        sessionId,
        termId,
        statusFilter,
        classFilter,
        departmentFilter,
        searchQuery,
        editingTplId,
    ]);

    useEffect(() => {
        void loadWorkspace();
    }, [loadWorkspace]);

    async function postAction(payload: Record<string, any>) {
        setSaving(true);
        try {
            const res = await fetch("/api/portal/lesson-notes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ campusId, ...payload }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Operation failed");
            }
            return data;
        } finally {
            setSaving(false);
        }
    }

    async function handleReviewDecision(
        noteId: string,
        decision: "APPROVE" | "RETURN" | "REOPEN"
    ) {
        if (decision === "RETURN" && !reviewComment.trim()) {
            toast.error("Please add feedback before returning a lesson note.");
            return;
        }
        try {
            await postAction({
                action: "REVIEW_NOTE",
                noteId,
                decision,
                comment: reviewComment.trim() || undefined,
            });
            toast.success(
                decision === "APPROVE"
                    ? "Lesson note approved."
                    : decision === "REOPEN"
                      ? "Lesson note reopened for teacher revision."
                      : "Lesson note returned to teacher."
            );
            setActiveNote(null);
            setReviewComment("");
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Review failed");
        }
    }

    async function handleBatchApprove() {
        if (selectedNoteIds.length === 0) return;
        try {
            const data = await postAction({
                action: "BATCH_APPROVE",
                noteIds: selectedNoteIds,
            });
            toast.success(`Approved ${data.approvedCount} lesson note(s).`);
            setSelectedNoteIds([]);
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Batch approve failed");
        }
    }

    async function handlePushToENotes(noteId: string) {
        try {
            await postAction({ action: "PUSH_TO_ENOTES", noteId });
            toast.success("Lesson note published cleanly to Student E-Notes (.docx handout)!");
        } catch (err: any) {
            toast.error(err?.message || "Failed to publish to E-Notes");
        }
    }

    async function handleSaveDepartment(e: React.FormEvent) {
        e.preventDefault();
        try {
            await postAction({
                action: "SAVE_DEPARTMENT",
                id: editingDeptId || undefined,
                name: deptName,
                hodTeacherId: deptHodTeacherId || null,
                subjectIds: deptSubjectIds,
            });
            toast.success("Academic department saved.");
            setDeptModalOpen(false);
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Failed to save department");
        }
    }

    async function handleDeleteDepartment(deptId: string) {
        try {
            await postAction({ action: "DELETE_DEPARTMENT", departmentId: deptId });
            toast.success("Department removed.");
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Failed to delete department");
        }
    }

    async function handleSaveSettings() {
        if (!settingsDraft) return;
        try {
            await postAction({ action: "SAVE_SETTINGS", ...settingsDraft });
            toast.success("Lesson Note governance policy updated.");
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Failed to update settings");
        }
    }

    async function handleSaveTemplate() {
        try {
            await postAction({
                action: "SAVE_TEMPLATE",
                id: editingTplId || undefined,
                name: tplName,
                description: tplDescription,
                departmentId: tplDepartmentId || null,
                isDefault: tplIsDefault,
                sections: tplSections.map((s, idx) => ({ ...s, order: idx + 1 })),
            });
            toast.success("Template saved cleanly.");
            await loadWorkspace();
        } catch (err: any) {
            toast.error(err?.message || "Failed to save template");
        }
    }

    function moveSection(idx: number, dir: -1 | 1) {
        const nextIdx = idx + dir;
        if (nextIdx < 0 || nextIdx >= tplSections.length) return;
        const copy = [...tplSections];
        const [item] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, item!);
        setTplSections(copy.map((s, i) => ({ ...s, order: i + 1 })));
    }

    const defaultSectionsForPreview = useMemo(() => {
        const tpl =
            workspace?.templates.find((t) => t.isDefault) || workspace?.templates[0];
        return tpl?.sections || [];
    }, [workspace]);

    const selectedTermOptions = useMemo(() => {
        const sess = workspace?.sessions.find((s) => s.id === sessionId);
        return sess?.terms || [];
    }, [workspace, sessionId]);

    const complianceDownloadUrl = useMemo(() => {
        const params = new URLSearchParams({ campusId });
        if (sessionId) params.set("sessionId", sessionId);
        if (termId) params.set("termId", termId);
        if (departmentFilter) params.set("departmentId", departmentFilter);
        return `/api/export/lesson-note-compliance?${params.toString()}`;
    }, [campusId, sessionId, termId, departmentFilter]);

    const batchIdsQuery =
        selectedNoteIds.length > 0
            ? `&noteIds=${encodeURIComponent(selectedNoteIds.join(","))}`
            : `${sessionId ? `&sessionId=${encodeURIComponent(sessionId)}` : ""}${
                  termId ? `&termId=${encodeURIComponent(termId)}` : ""
              }${statusFilter !== "ALL" ? `&status=${encodeURIComponent(statusFilter)}` : ""}`;

    return (
        <div className="space-y-6 pb-14">
            <PortalHeroHeader
                badge={`${roleLabel} Academic Supervision`}
                badgeIcon={<BookOpen className="h-3.5 w-3.5" />}
                title="Lesson Note Oversight & Supervision"
                subtitle={
                    <>
                        Inspect teacher submissions, organize HOD departments, customize the Nigerian 5-column
                        lesson note structure, and audit weekly compliance for{" "}
                        <span className="font-bold text-primary">{activeCampusName}</span>
                    </>
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {campuses.length > 1 && (
                            <select
                                value={campusId}
                                onChange={(e) => {
                                    setCampusId(e.target.value);
                                    setSessionId("");
                                    setTermId("");
                                    setSelectedNoteIds([]);
                                }}
                                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                            >
                                {campuses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName || c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        <a
                            href={`/api/export/lesson-note-pdf?campusId=${encodeURIComponent(campusId)}${batchIdsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <FileDown className="h-3.5 w-3.5" />
                            Batch PDF
                        </a>
                        <a
                            href={`/api/export/lesson-note-docx?campusId=${encodeURIComponent(campusId)}${batchIdsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <FileText className="h-3.5 w-3.5" />
                            Batch Word
                        </a>
                        <button
                            type="button"
                            onClick={() => void loadWorkspace()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </button>
                    </div>
                }
            />

            {/* KPI Cards */}
            {workspace && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-[11px] font-bold uppercase text-slate-500">Prepared</p>
                        <p className="text-2xl font-black text-slate-900 mt-1">
                            {workspace.stats.totalPrepared}
                        </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                        <p className="text-[11px] font-bold uppercase text-amber-800">With HOD</p>
                        <p className="text-2xl font-black text-amber-900 mt-1">
                            {workspace.stats.hodPendingCount}
                        </p>
                    </div>
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                        <p className="text-[11px] font-bold uppercase text-indigo-800">
                            With Principal
                        </p>
                        <p className="text-2xl font-black text-indigo-900 mt-1">
                            {workspace.stats.adminPendingCount}
                        </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                        <p className="text-[11px] font-bold uppercase text-emerald-800">Approved</p>
                        <p className="text-2xl font-black text-emerald-900 mt-1">
                            {workspace.stats.approved}
                        </p>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                        <p className="text-[11px] font-bold uppercase text-rose-800">Returned</p>
                        <p className="text-2xl font-black text-rose-900 mt-1">
                            {workspace.stats.returned}
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-[11px] font-bold uppercase text-slate-500">Outstanding</p>
                        <p className="text-2xl font-black text-slate-900 mt-1">
                            {workspace.stats.outstanding}
                        </p>
                    </div>
                </div>
            )}

            {/* Sub-Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
                {[
                    { id: "queue", label: "Review & Notes Queue", icon: CheckSquare },
                    { id: "compliance", label: "Weekly Compliance Matrix", icon: FileSpreadsheet },
                    { id: "departments", label: "Departments & HODs", icon: FolderTree },
                    { id: "templates", label: "Templates & Policy", icon: Settings2 },
                ].map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id as typeof tab)}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                                active
                                    ? "bg-primary text-white shadow-xs"
                                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                            }`}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {item.label}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: REVIEW & NOTES QUEUE */}
            {tab === "queue" && workspace && (
                <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
                        <Filter className="h-4 w-4 text-slate-400" />
                        <select
                            value={sessionId}
                            onChange={(e) => setSessionId(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        >
                            {workspace.sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={termId}
                            onChange={(e) => setTermId(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        >
                            {selectedTermOptions.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="SUBMITTED_ADMIN">Awaiting Principal / Admin</option>
                            <option value="SUBMITTED_HOD">Awaiting HOD</option>
                            <option value="RETURNED">Returned</option>
                            <option value="APPROVED">Approved</option>
                            <option value="DRAFT">Draft</option>
                        </select>
                        <select
                            value={classFilter}
                            onChange={(e) => setClassFilter(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        >
                            <option value="">All Classes</option>
                            {workspace.classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={departmentFilter}
                            onChange={(e) => setDepartmentFilter(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        >
                            <option value="">All Departments</option>
                            {workspace.departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search topic..."
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs min-w-[180px]"
                        />

                        {selectedNoteIds.length > 0 && (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleBatchApprove()}
                                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve Selected ({selectedNoteIds.length})
                            </button>
                        )}
                    </div>

                    {workspace.notes.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                            No lesson notes match the active filters. Teachers author &amp; submit lesson
                            notes via SchMgt UniPort.
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-bold uppercase text-slate-500">
                                    <tr>
                                        <th className="p-3 w-10">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    selectedNoteIds.length > 0 &&
                                                    selectedNoteIds.length === workspace.notes.length
                                                }
                                                onChange={(e) =>
                                                    setSelectedNoteIds(
                                                        e.target.checked
                                                            ? workspace.notes.map((n) => n.id)
                                                            : []
                                                    )
                                                }
                                            />
                                        </th>
                                        <th className="p-3">Week</th>
                                        <th className="p-3">Teacher</th>
                                        <th className="p-3">Subject &amp; Class</th>
                                        <th className="p-3">Topic</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {workspace.notes.map((n) => (
                                        <tr key={n.id} className="hover:bg-slate-50/70">
                                            <td className="p-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedNoteIds.includes(n.id)}
                                                    onChange={(e) =>
                                                        setSelectedNoteIds((prev) =>
                                                            e.target.checked
                                                                ? [...prev, n.id]
                                                                : prev.filter((id) => id !== n.id)
                                                        )
                                                    }
                                                />
                                            </td>
                                            <td className="p-3 font-bold text-slate-800 whitespace-nowrap">
                                                Wk {n.weekNumber}
                                            </td>
                                            <td className="p-3 font-medium text-slate-800">{n.teacherName}</td>
                                            <td className="p-3 text-slate-700">
                                                <div className="font-semibold text-slate-900">{n.subjectName}</div>
                                                <div className="text-xs text-slate-500">
                                                    {n.className}
                                                    {n.departmentName ? ` • ${n.departmentName}` : ""}
                                                </div>
                                            </td>
                                            <td className="p-3 max-w-xs">
                                                <div className="font-semibold text-slate-900 truncate">{n.topic}</div>
                                                {n.subtopic && (
                                                    <div className="text-xs text-slate-500 truncate">
                                                        {n.subtopic}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-3 whitespace-nowrap">
                                                <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-800">
                                                    {n.status.replace(/_/g, " ")}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveNote(n);
                                                        setReviewComment("");
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                                >
                                                    <Eye className="h-3.5 w-3.5" />
                                                    Inspect
                                                </button>
                                                {n.status === "APPROVED" && (
                                                    <button
                                                        type="button"
                                                        disabled={saving}
                                                        onClick={() => void handlePushToENotes(n.id)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                                                    >
                                                        <Send className="h-3.5 w-3.5" />
                                                        To E-Notes
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: WEEKLY COMPLIANCE MATRIX */}
            {tab === "compliance" && workspace && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-black text-slate-900">
                                Teacher Weekly Preparation &amp; Approval Compliance Matrix
                            </h3>
                            <p className="text-xs text-slate-500">
                                Track preparation progress against the {workspace.settings.defaultWeeksPerTerm}-week term schedule.
                            </p>
                        </div>
                        <a
                            href={complianceDownloadUrl}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Export Matrix Excel (.xlsx)
                        </a>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-left font-bold uppercase text-slate-500">
                                <tr>
                                    <th className="p-2.5">Teacher</th>
                                    <th className="p-2.5">Prepared / Expected</th>
                                    <th className="p-2.5">Approved %</th>
                                    {Array.from(
                                        { length: workspace.settings.defaultWeeksPerTerm },
                                        (_, i) => (
                                            <th key={i} className="p-2 text-center">
                                                W{i + 1}
                                            </th>
                                        )
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {workspace.complianceByTeacher.map((row) => (
                                    <tr key={row.teacherId} className="hover:bg-slate-50/70">
                                        <td className="p-2.5">
                                            <div className="font-bold text-slate-900">{row.teacherName}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {row.assignedSubjectCount} subject(s)
                                            </div>
                                        </td>
                                        <td className="p-2.5 font-semibold text-slate-700">
                                            {row.prepared} / {row.expected}
                                        </td>
                                        <td className="p-2.5 font-black text-primary">{row.compliancePct}%</td>
                                        {row.weekStatuses.map((st, idx) => (
                                            <td key={idx} className="p-1.5 text-center">
                                                <span
                                                    title={`Week ${idx + 1}: ${st}`}
                                                    className={`inline-block w-6 h-6 leading-6 rounded-md text-[10px] font-bold ${
                                                        WEEK_COLORS[st] || WEEK_COLORS.MISSING
                                                    }`}
                                                >
                                                    {st[0]}
                                                </span>
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 3: DEPARTMENTS & HOD ASSIGNMENT */}
            {tab === "departments" && workspace && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-black text-slate-900">
                                Academic Departments &amp; Heads of Department (HODs)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Designate existing Teachers as Departmental HODs to unlock review queues inside their UniPort &amp; portal accounts.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingDeptId(null);
                                setDeptName("");
                                setDeptHodTeacherId("");
                                setDeptSubjectIds([]);
                                setDeptModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            New Department
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {workspace.departments.map((dept) => (
                            <div
                                key={dept.id}
                                className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h4 className="font-bold text-slate-900">{dept.name}</h4>
                                        <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1">
                                            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                                            HOD: {dept.hodTeacherName || "Unassigned"}
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                                        {dept.subjectCount} Subjects
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingDeptId(dept.id);
                                            setDeptName(dept.name);
                                            setDeptHodTeacherId(dept.hodTeacherId || "");
                                            setDeptSubjectIds(dept.subjectIds || []);
                                            setDeptModalOpen(true);
                                        }}
                                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                    >
                                        Configure HOD &amp; Subjects
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleDeleteDepartment(dept.id)}
                                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 ml-auto"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TAB 4: TEMPLATES & WORKFLOW POLICY */}
            {tab === "templates" && workspace && settingsDraft && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* School Policy Card */}
                    <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <SlidersHorizontal className="h-4 w-4 text-primary" />
                            Approval Workflow Policy
                        </h3>
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">
                                    Approval Routing Mode
                                </label>
                                <select
                                    value={settingsDraft.approvalMode}
                                    onChange={(e) =>
                                        setSettingsDraft({
                                            ...settingsDraft,
                                            approvalMode: e.target.value as any,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                                >
                                    <option value="HOD_THEN_ADMIN">HOD Review → Principal/Admin Final Approval</option>
                                    <option value="HOD_FINAL">HOD Final Departmental Approval</option>
                                    <option value="DIRECT_TO_ADMIN">Direct to Principal / Admin</option>
                                </select>
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">
                                    Default Academic Weeks Per Term
                                </label>
                                <input
                                    type="number"
                                    min={4}
                                    max={20}
                                    value={settingsDraft.defaultWeeksPerTerm}
                                    onChange={(e) =>
                                        setSettingsDraft({
                                            ...settingsDraft,
                                            defaultWeeksPerTerm: Number(e.target.value) || 12,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                                />
                            </div>
                            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={settingsDraft.useStructuredPresentationTable}
                                    onChange={(e) =>
                                        setSettingsDraft({
                                            ...settingsDraft,
                                            useStructuredPresentationTable: e.target.checked,
                                        })
                                    }
                                />
                                <span className="font-semibold text-slate-800">
                                    Default to Nigerian 5-Column Presentation Table
                                </span>
                            </label>
                            <label className="flex items-center gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={settingsDraft.autoLockAfterApproval}
                                    onChange={(e) =>
                                        setSettingsDraft({
                                            ...settingsDraft,
                                            autoLockAfterApproval: e.target.checked,
                                        })
                                    }
                                />
                                <span className="font-semibold text-slate-800">
                                    Lock Approved Notes from Uncontrolled Edits
                                </span>
                            </label>
                            <label className="flex items-center gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={settingsDraft.preventDuplicateWeekNote}
                                    onChange={(e) =>
                                        setSettingsDraft({
                                            ...settingsDraft,
                                            preventDuplicateWeekNote: e.target.checked,
                                        })
                                    }
                                />
                                <span className="font-semibold text-slate-800">
                                    Block Duplicate Notes for Same Subject/Class/Week
                                </span>
                            </label>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleSaveSettings()}
                                className="w-full rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
                            >
                                Save Workflow Settings
                            </button>
                        </div>
                    </div>

                    {/* Template Section Builder */}
                    <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-base font-black text-slate-900">
                                Template Section Structure
                            </h3>
                            <select
                                value={editingTplId}
                                onChange={(e) => {
                                    const tpl = workspace.templates.find((t) => t.id === e.target.value);
                                    if (!tpl) return;
                                    setEditingTplId(tpl.id);
                                    setTplName(tpl.name);
                                    setTplDescription(tpl.description || "");
                                    setTplDepartmentId(tpl.departmentId || "");
                                    setTplIsDefault(tpl.isDefault);
                                    setTplSections(tpl.sections);
                                }}
                                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
                            >
                                {workspace.templates.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} {t.isDefault ? "(Default)" : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <input
                                value={tplName}
                                onChange={(e) => setTplName(e.target.value)}
                                placeholder="Template name"
                                className="rounded-xl border border-slate-300 px-3 py-2 font-semibold"
                            />
                            <select
                                value={tplDepartmentId}
                                onChange={(e) => setTplDepartmentId(e.target.value)}
                                className="rounded-xl border border-slate-300 px-3 py-2 font-semibold"
                            >
                                <option value="">School-Wide Template</option>
                                {workspace.departments.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        Dept: {d.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                            {tplSections.map((sec, idx) => (
                                <div
                                    key={sec.key}
                                    className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                                >
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => moveSection(idx, -1)}
                                            className="p-1 text-slate-500 hover:text-slate-900"
                                        >
                                            <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => moveSection(idx, 1)}
                                            className="p-1 text-slate-500 hover:text-slate-900"
                                        >
                                            <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                    <input
                                        value={sec.label}
                                        onChange={(e) =>
                                            setTplSections((prev) =>
                                                prev.map((s) =>
                                                    s.key === sec.key ? { ...s, label: e.target.value } : s
                                                )
                                            )
                                        }
                                        className="flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold"
                                    />
                                    <label className="flex items-center gap-1 font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={sec.enabled}
                                            onChange={(e) =>
                                                setTplSections((prev) =>
                                                    prev.map((s) =>
                                                        s.key === sec.key
                                                            ? { ...s, enabled: e.target.checked }
                                                            : s
                                                    )
                                                )
                                            }
                                        />
                                        Enabled
                                    </label>
                                    <label className="flex items-center gap-1 font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={sec.required}
                                            onChange={(e) =>
                                                setTplSections((prev) =>
                                                    prev.map((s) =>
                                                        s.key === sec.key
                                                            ? { ...s, required: e.target.checked }
                                                            : s
                                                    )
                                                )
                                            }
                                        />
                                        Required
                                    </label>
                                </div>
                            ))}
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={tplIsDefault}
                                    onChange={(e) => setTplIsDefault(e.target.checked)}
                                />
                                Set as Default Template
                            </label>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleSaveTemplate()}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:opacity-95"
                            >
                                Save Template Layout
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Review Note Modal */}
            {activeNote && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-100 p-5 sm:p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h3 className="text-base font-black text-slate-900">
                                    {activeNote.subjectName} ({activeNote.className}) — Week{" "}
                                    {activeNote.weekNumber}
                                </h3>
                                <p className="text-xs text-slate-600">
                                    Teacher: {activeNote.teacherName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveNote(null)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <LessonNoteDocumentPreview
                            note={activeNote}
                            sections={defaultSectionsForPreview}
                            schoolName={activeCampusName}
                            campusId={campusId}
                        />

                        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 print:hidden">
                            <label className="block text-xs font-bold uppercase text-slate-600">
                                Principal / Administrative Review Notes
                            </label>
                            <textarea
                                rows={3}
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder="Add commendations, alignment feedback, or required corrections..."
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                            />
                            <div className="flex flex-wrap justify-end gap-2">
                                {activeNote.status === "APPROVED" ? (
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleReviewDecision(activeNote.id, "REOPEN")}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Reopen Approved Note for Revision
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => handleReviewDecision(activeNote.id, "RETURN")}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Return to Teacher
                                        </button>
                                        <button
                                            type="button"
                                            disabled={saving}
                                            onClick={() => handleReviewDecision(activeNote.id, "APPROVE")}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                                        >
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            Grant Final Approval
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Department Configure Modal */}
            {deptModalOpen && workspace && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <form
                        onSubmit={handleSaveDepartment}
                        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">
                                {editingDeptId ? "Edit Department" : "Create Academic Department"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setDeptModalOpen(false)}
                                className="p-1 text-slate-500"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">
                                    Department Name
                                </label>
                                <input
                                    required
                                    value={deptName}
                                    onChange={(e) => setDeptName(e.target.value)}
                                    placeholder="e.g., Science & Technology"
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">
                                    Head of Department (Teacher)
                                </label>
                                <select
                                    value={deptHodTeacherId}
                                    onChange={(e) => setDeptHodTeacherId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                >
                                    <option value="">No HOD Assigned</option>
                                    {workspace.complianceByTeacher.map((t) => (
                                        <option key={t.teacherId} value={t.teacherId}>
                                            {t.teacherName} ({t.email})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">
                                    Department Subjects ({deptSubjectIds.length} selected)
                                </label>
                                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-2.5 space-y-1.5">
                                    {workspace.subjects.map((sub) => {
                                        const checked = deptSubjectIds.includes(sub.id);
                                        return (
                                            <label
                                                key={sub.id}
                                                className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) =>
                                                        setDeptSubjectIds((prev) =>
                                                            e.target.checked
                                                                ? [...prev, sub.id]
                                                                : prev.filter((id) => id !== sub.id)
                                                        )
                                                    }
                                                />
                                                <span className="font-semibold">{sub.name}</span>
                                                <span className="text-slate-400">({sub.class.name})</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeptModalOpen(false)}
                                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                            >
                                Save Department
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

