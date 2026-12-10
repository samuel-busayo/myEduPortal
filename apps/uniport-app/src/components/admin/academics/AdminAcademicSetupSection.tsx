import { useMemo, useState } from "react";
import {
    BookOpen,
    CheckCircle2,
    Layers,
    Loader2,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Settings2,
    Trash2,
    X,
} from "lucide-react";
import {
    buildSubjectTargetsFromInstances,
    flattenSubjectTargetPlacements,
    groupCurriculumSubjects,
    TERM_CYCLE_OPTIONS,
    type SubjectClassPlacementTarget,
} from "../../../lib/academicsUtils";
import { formatDateDdMmmYyyy } from "../../../lib/staffUtils";
import { AdminConfirmRemoveModal } from "../personnel/AdminTeacherBulkModal";

interface AdminAcademicSetupSectionProps {
    data: any;
    schoolDisplayName: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onReloadBootstrap: () => void;
    onToast: (msg: string) => void;
}

function ClassArmTargetPicker({
    classes,
    selectedTargets,
    onChange,
}: {
    classes: any[];
    selectedTargets: Record<string, SubjectClassPlacementTarget>;
    onChange: (next: Record<string, SubjectClassPlacementTarget>) => void;
}) {
    const toggleClass = (classId: string, checked: boolean) => {
        const next = { ...selectedTargets };
        if (checked) {
            next[classId] = { allArms: true, specificArms: [] };
        } else {
            delete next[classId];
        }
        onChange(next);
    };

    const toggleAllArms = (classId: string, allArms: boolean) => {
        onChange({
            ...selectedTargets,
            [classId]: { allArms, specificArms: [] },
        });
    };

    const toggleSpecificArm = (classId: string, armId: string, checked: boolean) => {
        const cur = selectedTargets[classId] || { allArms: false, specificArms: [] };
        const specificArms = checked
            ? Array.from(new Set([...cur.specificArms, armId]))
            : cur.specificArms.filter((id) => id !== armId);
        onChange({
            ...selectedTargets,
            [classId]: { allArms: false, specificArms },
        });
    };

    return (
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {classes.map((cls) => {
                const target = selectedTargets[cls.id];
                const isSelected = Boolean(target);
                const arms: any[] = cls.arms || [];

                return (
                    <div
                        key={cls.id}
                        className={`rounded-xl border p-3 transition-colors ${
                            isSelected
                                ? "border-primary/40 bg-primary/[0.04]"
                                : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
                        }`}
                    >
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                                <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) => toggleClass(cls.id, e.target.checked)}
                                    className="accent-primary rounded"
                                />
                                {cls.name}
                            </span>
                            {arms.length > 0 && (
                                <span className="text-[11px] text-slate-500">
                                    {arms.length} arm{arms.length === 1 ? "" : "s"}
                                </span>
                            )}
                        </label>

                        {isSelected && arms.length > 0 && (
                            <div className="mt-2.5 pl-6 flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => toggleAllArms(cls.id, true)}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                        target?.allArms
                                            ? "bg-primary text-primary-foreground border-primary"
                                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                    }`}
                                >
                                    All Arms
                                </button>
                                {arms.map((arm) => {
                                    const checked =
                                        !target?.allArms &&
                                        Boolean(target?.specificArms.includes(arm.id));
                                    return (
                                        <button
                                            key={arm.id}
                                            type="button"
                                            onClick={() =>
                                                toggleSpecificArm(cls.id, arm.id, !checked)
                                            }
                                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                                checked
                                                    ? "bg-primary text-primary-foreground border-primary"
                                                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                            }`}
                                        >
                                            {arm.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export function AdminAcademicSetupSection({
    data,
    schoolDisplayName,
    postAdmin,
    onReloadBootstrap,
    onToast,
}: AdminAcademicSetupSectionProps) {
    const [activeTab, setActiveTab] = useState<
        "sessions" | "classes" | "subjects" | "promotions"
    >("sessions");

    const sessions: any[] = data?.sessions || [];
    const classes: any[] = data?.classes || [];
    const allSubjects: any[] = data?.allSubjects || [];
    const gradingSystems: any[] = data?.gradingSystems || [];
    const students: any[] = data?.students || [];

    const activeSession = sessions.find((s) => s.isActive) || data?.activeSession || null;
    const activeTerm =
        sessions.flatMap((s) => s.terms || []).find((t: any) => t.isActive) ||
        data?.activeTerm ||
        null;

    // KPI counts matching Web `academics/page.tsx`
    const activeClassesCount = classes.filter(
        (c) => !c.status || c.status === "ACTIVE"
    ).length;
    const totalArmsCount = classes.reduce((sum, c) => sum + (c.arms?.length || 0), 0);
    const groupedSubjects = useMemo(
        () => groupCurriculumSubjects(allSubjects),
        [allSubjects]
    );
    const totalMocksCount = useMemo(() => {
        const nestedCount = sessions.reduce(
            (sum, s) =>
                sum +
                (s.terms || []).reduce(
                    (tSum: number, t: any) => tSum + (t.mockExams?.length || 0),
                    0
                ),
            0
        );
        return nestedCount || (data?.mockExams?.length ?? 0);
    }, [data?.mockExams, sessions]);

    // Session Modals State
    const [showNewSession, setShowNewSession] = useState(false);
    const [sesForm, setSesForm] = useState({
        name: "",
        startDate: "",
        endDate: "",
        isActive: false,
    });
    const [savingSession, setSavingSession] = useState(false);

    const [editSessionTarget, setEditSessionTarget] = useState<any | null>(null);
    const [editSessionForm, setEditSessionForm] = useState({
        name: "",
        startDate: "",
        endDate: "",
    });

    const [addTermSession, setAddTermSession] = useState<any | null>(null);
    const [termCycleForm, setTermCycleForm] = useState<{
        termKey: string;
        subType: "MID" | "MAIN" | "BOTH";
        startDate: string;
        endDate: string;
        isActive: boolean;
    }>({
        termKey: "",
        subType: "MAIN",
        startDate: "",
        endDate: "",
        isActive: false,
    });
    const [savingTerm, setSavingTerm] = useState(false);

    // Classes & Arms State
    const [classSearch, setClassSearch] = useState("");
    const [classStatusFilter, setClassStatusFilter] = useState<"ALL" | "ACTIVE" | "DISABLED">(
        "ALL"
    );
    const [showAddClassModal, setShowAddClassModal] = useState(false);
    const [newClassName, setNewClassName] = useState("");
    const [newClassArmsCount, setNewClassArmsCount] = useState<number | "">("");
    const [newClassArmNames, setNewClassArmNames] = useState<string[]>([]);
    const [savingClass, setSavingClass] = useState(false);

    const [manageClassTarget, setManageClassTarget] = useState<any | null>(null);
    const [editClassNameInput, setEditClassNameInput] = useState("");
    const [armDraftName, setArmDraftName] = useState("");
    const [editingArmId, setEditingArmId] = useState<string | null>(null);
    const [editingArmName, setEditingArmName] = useState("");

    // Subjects State
    const [subjectSearch, setSubjectSearch] = useState("");
    const [subjectClassFilter, setSubjectClassFilter] = useState("ALL");
    const [subjectStatusFilter, setSubjectStatusFilter] = useState<
        "ALL" | "ACTIVE" | "DISABLED"
    >("ALL");
    const [showAddSubjectsModal, setShowAddSubjectsModal] = useState(false);
    const [numNewSubjects, setNumNewSubjects] = useState<number | "">(1);
    const [newSubjectNames, setNewSubjectNames] = useState<string[]>([""]);
    const [newSubjectTargets, setNewSubjectTargets] = useState<
        Record<string, SubjectClassPlacementTarget>
    >({});
    const [savingSubjects, setSavingSubjects] = useState(false);

    const [editSubjectGroupTarget, setEditSubjectGroupTarget] = useState<any | null>(null);
    const [editSubjectGroupName, setEditSubjectGroupName] = useState("");
    const [editSubjectGroupTargets, setEditSubjectGroupTargets] = useState<
        Record<string, SubjectClassPlacementTarget>
    >({});

    // Delete Confirmation State
    const [deleteConfirm, setDeleteConfirm] = useState<{
        title: string;
        description: string;
        confirmLabel: string;
        onExecute: () => Promise<void>;
    } | null>(null);
    const [deletingItem, setDeletingItem] = useState(false);

    // Promotions Tab State
    const [promoFromClassId, setPromoFromClassId] = useState(classes[0]?.id || "");
    const [promoToClassId, setPromoToClassId] = useState(
        classes[1]?.id || classes[0]?.id || ""
    );
    const [promoDecisions, setPromoDecisions] = useState<
        Record<string, { action: "PROMOTED" | "REPEATED" | "GRADUATED"; toClassId?: string }>
    >({});
    const [executingPromos, setExecutingPromos] = useState(false);

    const filteredClasses = useMemo(() => {
        const q = classSearch.trim().toLowerCase();
        return classes.filter((cls) => {
            const st = (cls.status || "ACTIVE").toUpperCase();
            if (classStatusFilter !== "ALL" && st !== classStatusFilter) return false;
            if (q) {
                const matchName = String(cls.name || "").toLowerCase().includes(q);
                const matchArm = (cls.arms || []).some((a: any) =>
                    String(a.name || "").toLowerCase().includes(q)
                );
                if (!matchName && !matchArm) return false;
            }
            return true;
        });
    }, [classSearch, classStatusFilter, classes]);

    const filteredSubjectGroups = useMemo(() => {
        const q = subjectSearch.trim().toLowerCase();
        return groupedSubjects.filter((g) => {
            if (subjectStatusFilter !== "ALL" && g.status.toUpperCase() !== subjectStatusFilter) {
                return false;
            }
            if (q && !g.name.toLowerCase().includes(q)) return false;
            if (subjectClassFilter !== "ALL") {
                if (!g.instances.some((inst) => inst.classId === subjectClassFilter)) {
                    return false;
                }
            }
            return true;
        });
    }, [groupedSubjects, subjectClassFilter, subjectSearch, subjectStatusFilter]);

    const runAction = async (
        payload: Record<string, any>,
        successMessage: string,
        onDone?: () => void
    ) => {
        try {
            await postAdmin(payload);
            onToast(successMessage);
            onReloadBootstrap();
            onDone?.();
        } catch (err: any) {
            onToast(err?.message || "Operation failed.");
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteConfirm) return;
        setDeletingItem(true);
        try {
            await deleteConfirm.onExecute();
            setDeleteConfirm(null);
        } catch (err: any) {
            onToast(err?.message || "Delete failed.");
        } finally {
            setDeletingItem(false);
        }
    };

    const handleNewArmsCountChange = (val: string) => {
        const count = parseInt(val, 10);
        if (Number.isNaN(count) || count < 0) {
            setNewClassArmsCount("");
            setNewClassArmNames([]);
            return;
        }
        const safeCount = Math.min(20, count);
        setNewClassArmsCount(safeCount);
        setNewClassArmNames((prev) => {
            const next = [...prev];
            while (next.length < safeCount) next.push("");
            next.length = safeCount;
            return next;
        });
    };

    const handleNewSubjectsCountChange = (val: string) => {
        const count = parseInt(val, 10);
        if (Number.isNaN(count) || count < 1) {
            setNumNewSubjects("");
            setNewSubjectNames([]);
            return;
        }
        const safeCount = Math.min(20, count);
        setNumNewSubjects(safeCount);
        setNewSubjectNames((prev) => {
            const next = [...prev];
            while (next.length < safeCount) next.push("");
            next.length = safeCount;
            return next;
        });
    };

    const promoStudents = students.filter(
        (s) => s.classId === promoFromClassId && s.status === "ACTIVE"
    );

    const tabs = [
        { id: "sessions" as const, label: "Sessions & Terms", count: sessions.length },
        { id: "classes" as const, label: "Classes & Arms", count: classes.length },
        { id: "subjects" as const, label: "Subjects", count: groupedSubjects.length },
        {
            id: "promotions" as const,
            label: "Promotions & Rollover",
            count: promoStudents.length,
        },
    ];

    return (
        <div className="space-y-6">
            {/* Hero Banner matching Web /admin/academics */}
            <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 dark:ring-offset-slate-950 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent">
                        Academics
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                        Academic Setup &amp; Curriculum
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Configure academic sessions, term calendars, class structures, and subject allocations for{" "}
                        <span className="font-bold text-primary dark:text-primary-accent">
                            {schoolDisplayName}
                        </span>
                        .
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
                    <span
                        className={`px-3 py-1.5 rounded-xl border font-bold ${
                            activeSession
                                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                                : "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
                        }`}
                    >
                        Session: {activeSession ? activeSession.name : "None Active"}
                    </span>
                    <span
                        className={`px-3 py-1.5 rounded-xl border font-bold ${
                            activeTerm
                                ? "bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200"
                                : "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
                        }`}
                    >
                        Term: {activeTerm ? activeTerm.name : "None Active"}
                    </span>
                </div>
            </div>

            {/* 4-Card KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Academic Sessions
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-primary dark:text-primary-accent mt-2 tabular-nums">
                        {sessions.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {activeSession ? `Active: ${activeSession.name}` : "No active session"}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Classes &amp; Arms
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300 mt-2 tabular-nums">
                        {classes.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {activeClassesCount} active • {totalArmsCount} arm
                        {totalArmsCount === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Curriculum Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-violet-700 dark:text-violet-300 mt-2 tabular-nums">
                        {groupedSubjects.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {allSubjects.length} class/arm allocation
                        {allSubjects.length === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Mock Exam Windows
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-300 mt-2 tabular-nums">
                        {totalMocksCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Across configured academic terms
                    </p>
                </div>
            </div>

            {/* Segmented Section Tabs */}
            <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 gap-1 text-xs">
                {tabs.map((t) => {
                    const active = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 ${
                                active
                                    ? "bg-primary text-primary-foreground shadow-sm"
                                    : "text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800"
                            }`}
                        >
                            <span>{t.label}</span>
                            <span
                                className={`px-1.5 py-0.5 rounded text-[11px] font-bold tabular-nums ${
                                    active
                                        ? "bg-white/20 text-white"
                                        : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                }`}
                            >
                                {t.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* ═══ TAB 1: SESSIONS & TERMS (+ Mocks nested inside Terms) ═══ */}
            {activeTab === "sessions" && (
                <div className="space-y-4 text-xs">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Academic Sessions &amp; Terms
                            </h2>
                            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                                Manage institutional school years, active academic terms (Mid/Main), and up to 4 mock examination windows per term.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowNewSession(true)}
                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" /> New Session
                        </button>
                    </div>

                    {sessions.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
                            <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                                No academic sessions configured
                            </p>
                            <p className="text-slate-500 mt-1">
                                Create your first academic session (e.g. 2026/2027) to begin mapping terms.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {sessions.map((ses) => (
                                <div
                                    key={ses.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
                                >
                                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                                                    {ses.name}
                                                </h3>
                                                {ses.isActive && (
                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                                                        Active Session
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                {formatDateDdMmmYyyy(ses.startDate)} –{" "}
                                                {formatDateDdMmmYyyy(ses.endDate)} ·{" "}
                                                {ses.terms?.length || 0} term(s)
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAddTermSession(ses);
                                                    setTermCycleForm({
                                                        termKey: "",
                                                        subType: "MAIN",
                                                        startDate: "",
                                                        endDate: "",
                                                        isActive: false,
                                                    });
                                                }}
                                                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center gap-1"
                                            >
                                                <Plus className="w-3.5 h-3.5" /> Add Term
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditSessionTarget(ses);
                                                    setEditSessionForm({
                                                        name: ses.name || "",
                                                        startDate: ses.startDate
                                                            ? new Date(ses.startDate)
                                                                  .toISOString()
                                                                  .split("T")[0] || ""
                                                            : "",
                                                        endDate: ses.endDate
                                                            ? new Date(ses.endDate)
                                                                  .toISOString()
                                                                  .split("T")[0] || ""
                                                            : "",
                                                    });
                                                }}
                                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                            >
                                                <Pencil className="w-3 h-3" /> Edit
                                            </button>

                                            {!ses.isActive && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void runAction(
                                                            {
                                                                action: "SET_ACTIVE_SESSION",
                                                                sessionId: ses.id,
                                                            },
                                                            `${ses.name} activated.`
                                                        )
                                                    }
                                                    className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-200 font-bold"
                                                >
                                                    Set Active
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDeleteConfirm({
                                                        title: `Delete Session "${ses.name}"?`,
                                                        description:
                                                            "All terms and calendars under this session will be removed permanently (blocked if scores exist).",
                                                        confirmLabel: "Delete Session",
                                                        onExecute: () =>
                                                            runAction(
                                                                {
                                                                    action: "DELETE_SESSION",
                                                                    sessionId: ses.id,
                                                                },
                                                                `Deleted session "${ses.name}".`
                                                            ),
                                                    })
                                                }
                                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                                        {(ses.terms || []).length === 0 ? (
                                            <p className="col-span-full text-center text-slate-400 py-4">
                                                No terms created in this session yet. Tap &quot;Add Term&quot; above.
                                            </p>
                                        ) : (
                                            (ses.terms || []).map((t: any) => {
                                                const mocks: any[] = t.mockExams || [];
                                                return (
                                                    <div
                                                        key={t.id}
                                                        className={`rounded-xl border p-4 space-y-3 ${
                                                            t.isActive
                                                                ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20"
                                                                : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40"
                                                        }`}
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div>
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                                                        {t.name}
                                                                    </h4>
                                                                    {t.isActive && (
                                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">
                                                                            Active
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                                    {formatDateDdMmmYyyy(t.startDate)} –{" "}
                                                                    {formatDateDdMmmYyyy(t.endDate)}
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-1">
                                                                {!t.isActive && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            void runAction(
                                                                                {
                                                                                    action: "SET_ACTIVE_TERM",
                                                                                    termId: t.id,
                                                                                },
                                                                                `${t.name} activated.`
                                                                            )
                                                                        }
                                                                        className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-bold text-[11px]"
                                                                    >
                                                                        Activate
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setDeleteConfirm({
                                                                            title: `Delete "${t.name}"?`,
                                                                            description:
                                                                                "Permanently delete this term if no academic scores are attached.",
                                                                            confirmLabel: "Delete Term",
                                                                            onExecute: () =>
                                                                                runAction(
                                                                                    {
                                                                                        action: "DELETE_TERM",
                                                                                        termId: t.id,
                                                                                    },
                                                                                    `Deleted ${t.name}.`
                                                                                ),
                                                                        })
                                                                    }
                                                                    className="p-1 text-rose-600"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Nested Mock Exams up to 4 per term */}
                                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                                    Mock Windows ({mocks.length}/4)
                                                                </span>
                                                                {mocks.length < 4 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            void runAction(
                                                                                {
                                                                                    action: "CREATE_MOCK",
                                                                                    termId: t.id,
                                                                                    sessionId: ses.id,
                                                                                },
                                                                                `Added Mock slot to ${t.name}.`
                                                                            )
                                                                        }
                                                                        className="text-[11px] font-bold text-primary dark:text-primary-accent hover:underline"
                                                                    >
                                                                        + Add Mock
                                                                    </button>
                                                                )}
                                                            </div>

                                                            {mocks.map((m: any) => (
                                                                <div
                                                                    key={m.id}
                                                                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                                                >
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="font-bold">
                                                                            {m.name}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                void runAction(
                                                                                    {
                                                                                        action: "TOGGLE_MOCK",
                                                                                        mockId: m.id,
                                                                                        isActive: !m.isActive,
                                                                                    },
                                                                                    `${m.name} ${
                                                                                        !m.isActive
                                                                                            ? "activated"
                                                                                            : "paused"
                                                                                    }.`
                                                                                )
                                                                            }
                                                                            className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                                                                m.isActive
                                                                                    ? "bg-emerald-100 text-emerald-700"
                                                                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                                                            }`}
                                                                        >
                                                                            {m.isActive ? "Active" : "Paused"}
                                                                        </button>
                                                                    </div>

                                                                    <div className="flex items-center gap-1.5">
                                                                        <select
                                                                            value={m.gradingSystemId || "__default__"}
                                                                            onChange={(e) => {
                                                                                const gsId =
                                                                                    e.target.value === "__default__"
                                                                                        ? null
                                                                                        : e.target.value;
                                                                                void runAction(
                                                                                    {
                                                                                        action: "UPDATE_MOCK_GRADING",
                                                                                        mockId: m.id,
                                                                                        gradingSystemId: gsId,
                                                                                    },
                                                                                    `Updated grading scale for ${m.name}.`
                                                                                );
                                                                            }}
                                                                            className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[10px] font-semibold max-w-[110px]"
                                                                        >
                                                                            <option value="__default__">
                                                                                Default Scale
                                                                            </option>
                                                                            {gradingSystems.map((gs) => (
                                                                                <option key={gs.id} value={gs.id}>
                                                                                    {gs.name}
                                                                                </option>
                                                                            ))}
                                                                        </select>

                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setDeleteConfirm({
                                                                                    title: `Delete ${m.name}?`,
                                                                                    description: `Remove ${m.name} from ${t.name}?`,
                                                                                    confirmLabel: "Delete Mock",
                                                                                    onExecute: () =>
                                                                                        runAction(
                                                                                            {
                                                                                                action: "DELETE_MOCK",
                                                                                                mockId: m.id,
                                                                                            },
                                                                                            `Removed ${m.name}.`
                                                                                        ),
                                                                                })
                                                                            }
                                                                            className="text-rose-600 p-0.5"
                                                                        >
                                                                            <Trash2 className="w-3 h-3" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ═══ TAB 2: CLASSES & ARMS ═══ */}
            {activeTab === "classes" && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden text-xs">
                    <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                <Layers className="w-4 h-4 text-primary dark:text-primary-accent" />
                                Classes &amp; Arms
                            </h2>
                            <p className="text-slate-500 mt-0.5">
                                Configure grade levels and class arm subdivisions across your school.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setNewClassName("");
                                setNewClassArmsCount("");
                                setNewClassArmNames([]);
                                setShowAddClassModal(true);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" /> Add Class
                        </button>
                    </div>

                    <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="relative flex-1 min-w-[200px] max-w-xs">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={classSearch}
                                onChange={(e) => setClassSearch(e.target.value)}
                                placeholder="Search classes or arms..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                        </div>

                        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                            {(["ALL", "ACTIVE", "DISABLED"] as const).map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setClassStatusFilter(st)}
                                    className={`px-3 py-1 rounded-lg font-bold ${
                                        classStatusFilter === st
                                            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                                            : "text-slate-600 dark:text-slate-400"
                                    }`}
                                >
                                    {st === "ALL" ? "All" : st === "ACTIVE" ? "Active" : "Disabled"}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                    <th className="p-3.5">Class Level</th>
                                    <th className="p-3.5">Configured Arms</th>
                                    <th className="p-3.5">Students</th>
                                    <th className="p-3.5">Status</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredClasses.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="p-10 text-center text-slate-400">
                                            {classes.length === 0
                                                ? "No classes configured yet."
                                                : "No classes match your filter."}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredClasses.map((cls) => {
                                        const isActiveCls =
                                            !cls.status || cls.status.toUpperCase() === "ACTIVE";
                                        const studentCount = cls._count?.students ?? 0;

                                        return (
                                            <tr
                                                key={cls.id}
                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                                            >
                                                <td className="p-3.5 font-black text-slate-900 dark:text-slate-100">
                                                    {cls.name}
                                                </td>
                                                <td className="p-3.5">
                                                    {(cls.arms || []).length === 0 ? (
                                                        <span className="text-slate-400 italic">
                                                            Single Stream (No Arms)
                                                        </span>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {(cls.arms || []).map((a: any) => (
                                                                <span
                                                                    key={a.id}
                                                                    className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-[11px]"
                                                                >
                                                                    {a.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-3.5 font-bold tabular-nums text-slate-700 dark:text-slate-300">
                                                    {studentCount}
                                                </td>
                                                <td className="p-3.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void runAction(
                                                                {
                                                                    action: "TOGGLE_CLASS_STATUS",
                                                                    classId: cls.id,
                                                                    status: isActiveCls
                                                                        ? "DISABLED"
                                                                        : "ACTIVE",
                                                                },
                                                                `${cls.name} marked ${
                                                                    isActiveCls
                                                                        ? "Disabled"
                                                                        : "Active"
                                                                }.`
                                                            )
                                                        }
                                                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                                                            isActiveCls
                                                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                                                        }`}
                                                    >
                                                        {isActiveCls ? "Active" : "Disabled"}
                                                    </button>
                                                </td>
                                                <td className="p-3.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setManageClassTarget(cls);
                                                                setEditClassNameInput(cls.name);
                                                                setArmDraftName("");
                                                                setEditingArmId(null);
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Settings2 className="w-3.5 h-3.5" />{" "}
                                                            Manage Arms
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDeleteConfirm({
                                                                    title: `Delete "${cls.name}"?`,
                                                                    description:
                                                                        "Permanently delete this class level (blocked while students remain assigned).",
                                                                    confirmLabel: "Delete Class",
                                                                    onExecute: () =>
                                                                        runAction(
                                                                            {
                                                                                action: "DELETE_CLASS",
                                                                                classId: cls.id,
                                                                            },
                                                                            `Deleted class "${cls.name}".`
                                                                        ),
                                                                })
                                                            }
                                                            className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" /> Remove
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
                </div>
            )}

            {/* ═══ TAB 3: CURRICULUM SUBJECTS (Grouped & Synced) ═══ */}
            {activeTab === "subjects" && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden text-xs">
                    <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                <BookOpen className="w-4 h-4 text-primary dark:text-primary-accent" />
                                Curriculum Subjects
                            </h2>
                            <p className="text-slate-500 mt-0.5">
                                Manage subjects and synchronize which classes and arms offer each subject.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setNumNewSubjects(1);
                                setNewSubjectNames([""]);
                                setNewSubjectTargets({});
                                setShowAddSubjectsModal(true);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" /> Add Subjects
                        </button>
                    </div>

                    <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                            <div className="relative flex-1 min-w-[190px] max-w-xs">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={subjectSearch}
                                    onChange={(e) => setSubjectSearch(e.target.value)}
                                    placeholder="Search subjects by name..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                            </div>
                            <select
                                value={subjectClassFilter}
                                onChange={(e) => setSubjectClassFilter(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                            >
                                <option value="ALL">All Classes</option>
                                {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                            {(subjectSearch ||
                                subjectClassFilter !== "ALL" ||
                                subjectStatusFilter !== "ALL") && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSubjectSearch("");
                                        setSubjectClassFilter("ALL");
                                        setSubjectStatusFilter("ALL");
                                    }}
                                    className="text-rose-600 font-bold inline-flex items-center gap-1"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                                </button>
                            )}
                        </div>

                        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                            {(["ALL", "ACTIVE", "DISABLED"] as const).map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setSubjectStatusFilter(st)}
                                    className={`px-3 py-1 rounded-lg font-bold ${
                                        subjectStatusFilter === st
                                            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                                            : "text-slate-600 dark:text-slate-400"
                                    }`}
                                >
                                    {st === "ALL" ? "All" : st === "ACTIVE" ? "Active" : "Disabled"}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                    <th className="p-3.5">Subject</th>
                                    <th className="p-3.5">Class &amp; Arm Allocations</th>
                                    <th className="p-3.5">Status</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredSubjectGroups.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="p-10 text-center text-slate-400">
                                            No subjects match your filters.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredSubjectGroups.map((group) => {
                                        const isActiveGrp =
                                            group.status.toUpperCase() === "ACTIVE";
                                        return (
                                            <tr
                                                key={group.key}
                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                                            >
                                                <td className="p-3.5">
                                                    <span className="font-black text-slate-900 dark:text-slate-100 block">
                                                        {group.name}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {group.classSummary.length} class
                                                        {group.classSummary.length === 1
                                                            ? ""
                                                            : "es"}
                                                    </span>
                                                </td>

                                                <td className="p-3.5">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {group.classSummary.map((cs) => (
                                                            <span
                                                                key={cs.classId}
                                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                                                            >
                                                                <strong className="text-slate-800 dark:text-slate-200">
                                                                    {cs.className}
                                                                </strong>
                                                                <span className="text-slate-400">
                                                                    •
                                                                </span>
                                                                <span className="text-slate-500 dark:text-slate-300">
                                                                    {cs.allArms
                                                                        ? "All Arms"
                                                                        : cs.armNames.join(", ")}
                                                                </span>
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>

                                                <td className="p-3.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void runAction(
                                                                {
                                                                    action: "TOGGLE_SUBJECT_GROUP_STATUS",
                                                                    name: group.name,
                                                                    status: isActiveGrp
                                                                        ? "DISABLED"
                                                                        : "ACTIVE",
                                                                },
                                                                `${group.name} marked ${
                                                                    isActiveGrp
                                                                        ? "Disabled"
                                                                        : "Active"
                                                                }.`
                                                            )
                                                        }
                                                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                                                            isActiveGrp
                                                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                                                        }`}
                                                    >
                                                        {isActiveGrp ? "Active" : "Disabled"}
                                                    </button>
                                                </td>

                                                <td className="p-3.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditSubjectGroupTarget(group);
                                                                setEditSubjectGroupName(group.name);
                                                                setEditSubjectGroupTargets(
                                                                    buildSubjectTargetsFromInstances(
                                                                        group.instances
                                                                    )
                                                                );
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                                        >
                                                            Edit Allocations
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDeleteConfirm({
                                                                    title: `Delete "${group.name}"?`,
                                                                    description: `Delete "${group.name}" across all assigned classes and arms?`,
                                                                    confirmLabel: "Delete Group",
                                                                    onExecute: () =>
                                                                        runAction(
                                                                            {
                                                                                action: "DELETE_SUBJECT_GROUP",
                                                                                name: group.name,
                                                                            },
                                                                            `Deleted ${group.name}.`
                                                                        ),
                                                                })
                                                            }
                                                            className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold"
                                                        >
                                                            Delete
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
                </div>
            )}

            {/* ═══ TAB 4: PROMOTIONS & ROLLOVER ═══ */}
            {activeTab === "promotions" && (
                <div className="space-y-4 text-xs">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end justify-between gap-3">
                        <div className="flex gap-3 flex-wrap">
                            <label className="space-y-1">
                                <span className="font-bold">From Class</span>
                                <select
                                    value={promoFromClassId}
                                    onChange={(e) => setPromoFromClassId(e.target.value)}
                                    className="block px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="space-y-1">
                                <span className="font-bold">Default Promotion Target</span>
                                <select
                                    value={promoToClassId}
                                    onChange={(e) => setPromoToClassId(e.target.value)}
                                    className="block px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <button
                            type="button"
                            disabled={executingPromos || promoStudents.length === 0}
                            onClick={async () => {
                                setExecutingPromos(true);
                                try {
                                    const decisions = promoStudents.map((s) => {
                                        const dec = promoDecisions[s.id] || {
                                            action: "PROMOTED",
                                            toClassId: promoToClassId,
                                        };
                                        return {
                                            studentId: s.id,
                                            action: dec.action,
                                            toClassId:
                                                dec.action === "PROMOTED"
                                                    ? dec.toClassId || promoToClassId
                                                    : null,
                                        };
                                    });
                                    const r = await postAdmin({
                                        action: "EXECUTE_PROMOTIONS",
                                        sessionId: data?.selectedSessionId,
                                        decisions,
                                    });
                                    onToast(
                                        `Promotions executed: ${r.promotedCount} promoted, ${r.repeatedCount} repeated, ${r.graduatedCount} graduated.`
                                    );
                                    onReloadBootstrap();
                                } catch (err: any) {
                                    onToast(err?.message || "Failed to execute promotions.");
                                } finally {
                                    setExecutingPromos(false);
                                }
                            }}
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {executingPromos ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            Execute Class Promotions ({promoStudents.length})
                        </button>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                        {promoStudents.length === 0 ? (
                            <div className="p-10 text-center text-slate-400">
                                No active students found in the selected class.
                            </div>
                        ) : (
                            promoStudents.map((st) => {
                                const cur = promoDecisions[st.id]?.action || "PROMOTED";
                                return (
                                    <div
                                        key={st.id}
                                        className="p-3.5 flex flex-wrap items-center justify-between gap-2"
                                    >
                                        <div>
                                            <span className="font-bold text-slate-900 dark:text-slate-100">
                                                {st.lastName}, {st.firstName}
                                            </span>
                                            <span className="ml-2 font-mono text-[11px] text-slate-500">
                                                {st.admissionNumber}
                                            </span>
                                        </div>
                                        <div className="flex gap-1.5">
                                            {(["PROMOTED", "REPEATED", "GRADUATED"] as const).map(
                                                (act) => (
                                                    <button
                                                        key={act}
                                                        type="button"
                                                        onClick={() =>
                                                            setPromoDecisions((prev) => ({
                                                                ...prev,
                                                                [st.id]: {
                                                                    action: act,
                                                                    toClassId: promoToClassId,
                                                                },
                                                            }))
                                                        }
                                                        className={`px-2.5 py-1 rounded-lg font-bold ${
                                                            cur === act
                                                                ? "bg-primary text-primary-foreground"
                                                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                                        }`}
                                                    >
                                                        {act}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* ═══ MODAL: CREATE SESSION ═══ */}
            {showNewSession && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            setSavingSession(true);
                            await runAction(
                                { action: "CREATE_SESSION", ...sesForm },
                                "Academic session created.",
                                () => {
                                    setSesForm({
                                        name: "",
                                        startDate: "",
                                        endDate: "",
                                        isActive: false,
                                    });
                                    setShowNewSession(false);
                                }
                            );
                            setSavingSession(false);
                        }}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Create Academic Session</h3>
                            <button type="button" onClick={() => setShowNewSession(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1 block">
                            <span className="font-bold">Session Name *</span>
                            <input
                                required
                                placeholder="e.g. 2026/2027"
                                value={sesForm.name}
                                onChange={(e) => setSesForm({ ...sesForm, name: e.target.value })}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="space-y-1 block">
                                <span className="font-bold">Start Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={sesForm.startDate}
                                    onChange={(e) =>
                                        setSesForm({ ...sesForm, startDate: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="space-y-1 block">
                                <span className="font-bold">End Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={sesForm.endDate}
                                    onChange={(e) =>
                                        setSesForm({ ...sesForm, endDate: e.target.value })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>

                        <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
                            <div>
                                <p className="font-bold">Set as Active Session</p>
                                <p className="text-[11px] text-slate-500">
                                    Automatically deactivates previous session
                                </p>
                            </div>
                            <input
                                type="checkbox"
                                checked={sesForm.isActive}
                                onChange={(e) =>
                                    setSesForm({ ...sesForm, isActive: e.target.checked })
                                }
                                className="accent-primary"
                            />
                        </label>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowNewSession(false)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingSession}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {savingSession && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Create Session
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ═══ MODAL: EDIT SESSION ═══ */}
            {editSessionTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            setSavingSession(true);
                            await runAction(
                                {
                                    action: "UPDATE_SESSION",
                                    sessionId: editSessionTarget.id,
                                    ...editSessionForm,
                                },
                                "Session updated.",
                                () => setEditSessionTarget(null)
                            );
                            setSavingSession(false);
                        }}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Edit Session</h3>
                            <button type="button" onClick={() => setEditSessionTarget(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <label className="space-y-1 block">
                            <span className="font-bold">Session Name *</span>
                            <input
                                required
                                value={editSessionForm.name}
                                onChange={(e) =>
                                    setEditSessionForm({ ...editSessionForm, name: e.target.value })
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="space-y-1 block">
                                <span className="font-bold">Start Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={editSessionForm.startDate}
                                    onChange={(e) =>
                                        setEditSessionForm({
                                            ...editSessionForm,
                                            startDate: e.target.value,
                                        })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="space-y-1 block">
                                <span className="font-bold">End Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={editSessionForm.endDate}
                                    onChange={(e) =>
                                        setEditSessionForm({
                                            ...editSessionForm,
                                            endDate: e.target.value,
                                        })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEditSessionTarget(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingSession}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
                            >
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ═══ MODAL: ADD TERM (MID / MAIN / BOTH Cycle) ═══ */}
            {addTermSession && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            if (!termCycleForm.termKey) return;
                            setSavingTerm(true);
                            const labelObj = TERM_CYCLE_OPTIONS.find(
                                (o) => o.key === termCycleForm.termKey
                            );
                            await runAction(
                                {
                                    action: "CREATE_TERM",
                                    sessionId: addTermSession.id,
                                    name: labelObj?.label || termCycleForm.termKey,
                                    subType: termCycleForm.subType,
                                    startDate: termCycleForm.startDate,
                                    endDate: termCycleForm.endDate,
                                    isActive: termCycleForm.isActive,
                                },
                                termCycleForm.subType === "BOTH"
                                    ? "Mid-Term and Main Term created."
                                    : "Academic term created.",
                                () => setAddTermSession(null)
                            );
                            setSavingTerm(false);
                        }}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">
                                Add Term to {addTermSession.name}
                            </h3>
                            <button type="button" onClick={() => setAddTermSession(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1 block">
                            <span className="font-bold">Academic Term *</span>
                            <select
                                required
                                value={termCycleForm.termKey}
                                onChange={(e) =>
                                    setTermCycleForm({
                                        ...termCycleForm,
                                        termKey: e.target.value,
                                    })
                                }
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                <option value="">Select term...</option>
                                {TERM_CYCLE_OPTIONS.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="space-y-1.5">
                            <span className="font-bold block">Assessment Cycle *</span>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { key: "MID" as const, label: "Mid-Term" },
                                    { key: "MAIN" as const, label: "Main Term" },
                                    { key: "BOTH" as const, label: "Create Both" },
                                ].map((c) => (
                                    <button
                                        key={c.key}
                                        type="button"
                                        onClick={() =>
                                            setTermCycleForm({
                                                ...termCycleForm,
                                                subType: c.key,
                                            })
                                        }
                                        className={`py-2 rounded-xl border font-bold ${
                                            termCycleForm.subType === c.key
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        }`}
                                    >
                                        {c.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="space-y-1 block">
                                <span className="font-bold">Start Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={termCycleForm.startDate}
                                    onChange={(e) =>
                                        setTermCycleForm({
                                            ...termCycleForm,
                                            startDate: e.target.value,
                                        })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <label className="space-y-1 block">
                                <span className="font-bold">End Date *</span>
                                <input
                                    required
                                    type="date"
                                    value={termCycleForm.endDate}
                                    onChange={(e) =>
                                        setTermCycleForm({
                                            ...termCycleForm,
                                            endDate: e.target.value,
                                        })
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setAddTermSession(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingTerm || !termCycleForm.termKey}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {savingTerm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                {termCycleForm.subType === "BOTH"
                                    ? "Create Both Terms"
                                    : "Save Term"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ═══ MODAL: ADD CLASS + ARMS ═══ */}
            {showAddClassModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            setSavingClass(true);
                            await runAction(
                                {
                                    action: "CREATE_CLASS",
                                    name: newClassName.trim(),
                                    arms: newClassArmNames.map((a) => a.trim()).filter(Boolean),
                                },
                                `Class "${newClassName.trim()}" created.`,
                                () => setShowAddClassModal(false)
                            );
                            setSavingClass(false);
                        }}
                        className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Add Class Level</h3>
                            <button type="button" onClick={() => setShowAddClassModal(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1 block">
                            <span className="font-bold">Class Name *</span>
                            <input
                                required
                                placeholder="e.g. J.S.S. 1"
                                value={newClassName}
                                onChange={(e) => setNewClassName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <label className="space-y-1 block">
                            <span className="font-bold">Number of Arms (Optional)</span>
                            <input
                                type="number"
                                min={0}
                                max={20}
                                placeholder="e.g. 3 (leave 0 for single stream)"
                                value={newClassArmsCount}
                                onChange={(e) => handleNewArmsCountChange(e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        {newClassArmNames.length > 0 && (
                            <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                                {newClassArmNames.map((armVal, idx) => (
                                    <input
                                        key={idx}
                                        placeholder={`Arm ${idx + 1} (e.g. Gold)`}
                                        value={armVal}
                                        onChange={(e) =>
                                            setNewClassArmNames((prev) =>
                                                prev.map((x, i) =>
                                                    i === idx ? e.target.value : x
                                                )
                                            )
                                        }
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                ))}
                            </div>
                        )}

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowAddClassModal(false)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingClass}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
                            >
                                Create Class
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ═══ MODAL: MANAGE ARMS & CLASS RENAME ═══ */}
            {manageClassTarget && (() => {
                const liveCls =
                    classes.find((c) => c.id === manageClassTarget.id) || manageClassTarget;
                const arms: any[] = liveCls.arms || [];
                return (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl max-h-[85vh] overflow-y-auto">
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-black">
                                    Manage {liveCls.name}
                                </h3>
                                <button type="button" onClick={() => setManageClassTarget(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    await runAction(
                                        {
                                            action: "UPDATE_CLASS",
                                            classId: liveCls.id,
                                            name: editClassNameInput,
                                        },
                                        "Class name updated."
                                    );
                                }}
                                className="flex gap-2 items-end"
                            >
                                <label className="flex-1 space-y-1">
                                    <span className="font-bold">Class Level Name</span>
                                    <input
                                        required
                                        value={editClassNameInput}
                                        onChange={(e) => setEditClassNameInput(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
                                >
                                    Rename
                                </button>
                            </form>

                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (!armDraftName.trim()) return;
                                    await runAction(
                                        {
                                            action: "CREATE_ARM",
                                            classId: liveCls.id,
                                            name: armDraftName.trim(),
                                        },
                                        `Added arm "${armDraftName.trim()}".`,
                                        () => setArmDraftName("")
                                    );
                                }}
                                className="flex gap-2 items-end pt-2 border-t border-slate-100 dark:border-slate-800"
                            >
                                <label className="flex-1 space-y-1">
                                    <span className="font-bold">Add New Arm</span>
                                    <input
                                        required
                                        placeholder="e.g. Diamond"
                                        value={armDraftName}
                                        onChange={(e) => setArmDraftName(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                                >
                                    + Add Arm
                                </button>
                            </form>

                            <div className="space-y-2">
                                <span className="font-bold block">Existing Arms</span>
                                {arms.length === 0 ? (
                                    <p className="text-slate-400">No arms configured yet.</p>
                                ) : (
                                    arms.map((arm) => (
                                        <div
                                            key={arm.id}
                                            className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                                        >
                                            {editingArmId === arm.id ? (
                                                <div className="flex items-center gap-2 flex-1">
                                                    <input
                                                        value={editingArmName}
                                                        onChange={(e) =>
                                                            setEditingArmName(e.target.value)
                                                        }
                                                        className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void runAction(
                                                                {
                                                                    action: "UPDATE_ARM",
                                                                    armId: arm.id,
                                                                    name: editingArmName,
                                                                },
                                                                "Arm renamed.",
                                                                () => setEditingArmId(null)
                                                            )
                                                        }
                                                        className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-bold"
                                                    >
                                                        Save
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="font-bold">{arm.name}</span>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingArmId(arm.id);
                                                                setEditingArmName(arm.name);
                                                            }}
                                                            className="p-1 text-slate-600 dark:text-slate-300"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                void runAction(
                                                                    {
                                                                        action: "DELETE_ARM",
                                                                        armId: arm.id,
                                                                    },
                                                                    `Removed arm "${arm.name}".`
                                                                )
                                                            }
                                                            className="p-1 text-rose-600"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ═══ MODAL: BATCH ADD SUBJECTS ═══ */}
            {showAddSubjectsModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            const validNames = newSubjectNames.map((n) => n.trim()).filter(Boolean);
                            const placements = flattenSubjectTargetPlacements(newSubjectTargets);
                            if (validNames.length === 0 || placements.length === 0) {
                                onToast("Enter subject name(s) and select at least one class.");
                                return;
                            }
                            const payload = validNames.flatMap((name) =>
                                placements.map((p) => ({
                                    name,
                                    classId: p.classId,
                                    classArmId: p.classArmId,
                                }))
                            );
                            setSavingSubjects(true);
                            await runAction(
                                { action: "CREATE_SUBJECT", subjects: payload },
                                "Subjects added to curriculum.",
                                () => setShowAddSubjectsModal(false)
                            );
                            setSavingSubjects(false);
                        }}
                        className="max-w-xl w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl max-h-[88vh] overflow-y-auto"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Add Curriculum Subjects</h3>
                            <button type="button" onClick={() => setShowAddSubjectsModal(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1 block">
                            <span className="font-bold">How many subjects?</span>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={numNewSubjects}
                                onChange={(e) => handleNewSubjectsCountChange(e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <div className="space-y-2">
                            {newSubjectNames.map((sName, idx) => (
                                <input
                                    key={idx}
                                    required
                                    placeholder={`Subject #${idx + 1} (e.g. Mathematics)`}
                                    value={sName}
                                    onChange={(e) =>
                                        setNewSubjectNames((prev) =>
                                            prev.map((x, i) => (i === idx ? e.target.value : x))
                                        )
                                    }
                                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            ))}
                        </div>

                        <div className="space-y-2">
                            <span className="font-bold block">Target Classes &amp; Arms *</span>
                            <ClassArmTargetPicker
                                classes={classes}
                                selectedTargets={newSubjectTargets}
                                onChange={setNewSubjectTargets}
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowAddSubjectsModal(false)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingSubjects}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {savingSubjects && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Save Subjects
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ═══ MODAL: EDIT / SYNC SUBJECT GROUP ALLOCATIONS ═══ */}
            {editSubjectGroupTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            const placements =
                                flattenSubjectTargetPlacements(editSubjectGroupTargets);
                            setSavingSubjects(true);
                            await runAction(
                                {
                                    action: "SYNC_SUBJECT_GROUP",
                                    oldName: editSubjectGroupTarget.name,
                                    newName: editSubjectGroupName.trim(),
                                    placements,
                                },
                                "Subject allocations synchronized.",
                                () => setEditSubjectGroupTarget(null)
                            );
                            setSavingSubjects(false);
                        }}
                        className="max-w-xl w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl max-h-[88vh] overflow-y-auto"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black">
                                    Edit Subject &amp; Class Allocations
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Rename the subject or synchronize which classes and arms take it.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditSubjectGroupTarget(null)}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1 block">
                            <span className="font-bold">Subject Name *</span>
                            <input
                                required
                                value={editSubjectGroupName}
                                onChange={(e) => setEditSubjectGroupName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <div className="space-y-2">
                            <span className="font-bold block">Classes &amp; Arms Coverage</span>
                            <ClassArmTargetPicker
                                classes={classes}
                                selectedTargets={editSubjectGroupTargets}
                                onChange={setEditSubjectGroupTargets}
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEditSubjectGroupTarget(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingSubjects}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {savingSubjects && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                {savingSubjects ? "Syncing..." : "Sync Allocations"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <AdminConfirmRemoveModal
                open={Boolean(deleteConfirm)}
                title={deleteConfirm?.title || "Confirm Deletion"}
                description={deleteConfirm?.description || ""}
                confirmLabel={deleteConfirm?.confirmLabel || "Delete"}
                loading={deletingItem}
                onCancel={() => setDeleteConfirm(null)}
                onConfirm={() => void handleConfirmDelete()}
            />
        </div>
    );
}

