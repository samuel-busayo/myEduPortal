import { useEffect, useMemo, useState } from "react";
import {
    Award,
    Cake,
    Camera,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    FileSpreadsheet,
    Plus,
    Save,
    Search,
    Send,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { resolvePortalAssetUrl } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { getReportSheetStageFlags } from "../../lib/parityHelpers";
import { portalFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { InAppBroadsheetView } from "../shared/InAppBroadsheetView";

interface ClassTeacherWorkspaceProps {
    section: "overview" | "class_students" | "class_subjects" | "class_scores" | "broadsheet" | "reports";
    session: PortalSessionState;
    data: any;
    activeCT: any;
    classStudents: any[];
    classSubjects: any[];
    onSwitchActiveClass: (classTeacherId: string) => void;
    onNavigate: (tabId: string) => void;
    onPersistSnapshot: (updater: (prev: any) => any) => Promise<void>;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

const RATING_LABELS: Record<number, string> = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Excellent",
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ScaleTick({
    value,
    onChange,
}: {
    value: number | null;
    onChange: (n: number) => void;
}) {
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
                <button
                    key={n}
                    type="button"
                    onClick={() => onChange(n)}
                    title={RATING_LABELS[n]}
                    className={`h-8 w-8 rounded-lg text-xs font-black border-2 transition-colors tabular-nums ${value === n
                            ? "bg-primary text-white border-primary shadow-sm"
                            : "bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary/60"
                        }`}
                >
                    {n}
                </button>
            ))}
            {value !== null && value !== undefined && (
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-lg">
                    {RATING_LABELS[value]}
                </span>
            )}
        </div>
    );
}

export function ClassTeacherWorkspace({
    section,
    session,
    data,
    activeCT,
    classStudents,
    classSubjects,
    onSwitchActiveClass,
    onNavigate,
    onReloadBootstrap,
    onPersistSnapshot,
    onOpenDocument,
    onToast,
}: ClassTeacherWorkspaceProps) {
    const [studentSearch, setStudentSearch] = useState("");
    const [genderFilter, setGenderFilter] = useState<"ALL" | "MALE" | "FEMALE">("ALL");
    const [subjectSearch, setSubjectSearch] = useState("");
    const [scoresSearch, setScoresSearch] = useState("");
    const [scoreProgressFilter, setScoreProgressFilter] = useState<"ALL" | "COMPLETE" | "IN_PROGRESS">("ALL");
    const [classScoresTab, setClassScoresTab] = useState<"scores" | "broadsheet">("scores");
    const [biodataDraft, setBiodataDraft] = useState<any | null>(null);
    const [savingBiodata, setSavingBiodata] = useState(false);

    // Report Sheet 6-stage wizard & completion summary state
    const [selectedStudentId, setSelectedStudentId] = useState(classStudents[0]?.id || "");
    const [reportFilterStatus, setReportFilterStatus] = useState<"ALL" | "COMPLETE" | "IN_PROGRESS" | "NOT_STARTED">("ALL");
    const [reportStage, setReportStage] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
    const [showCompletionMatrix, setShowCompletionMatrix] = useState(false);
    const [reportSummary, setReportSummary] = useState<any>(null);
    const [selectedCommentCategory, setSelectedCommentCategory] = useState("");
    const [daysOpenedDraft, setDaysOpenedDraft] = useState<string>(() => {
        const rs = (data?.reportSheetSessions || []).find(
            (x: any) => x.classId === activeCT?.classId && (x.classArmId || null) === (activeCT?.classArmId || null)
        );
        return String(rs?.daysOpened ?? 60);
    });
    const [customLookupText, setCustomLookupText] = useState("");
    const [reportDraftsByStudent, setReportDraftsByStudent] = useState<Record<string, any>>({});

    useEffect(() => {
        if (section !== "reports") return;
        let cancelled = false;
        void portalFetch<any>(PORTAL_ENDPOINTS.TEACHER_REPORTS_SUMMARY(), {
            token: session.token,
            activeClassId: activeCT?.id || session.activeClassId || undefined,
        })
            .then((res) => {
                if (!cancelled && res?.isClassTeacher) setReportSummary(res);
            })
            .catch(() => {
                // Keep graceful offline fallback
            });
        return () => {
            cancelled = true;
        };
    }, [activeCT?.id, section, session.activeClassId, session.token]);

    const currentStudent =
        classStudents.find((s) => s.id === selectedStudentId) || classStudents[0] || null;

    const currentDraft = useMemo(() => {
        if (!currentStudent) return {};
        if (reportDraftsByStudent[currentStudent.id]) {
            return reportDraftsByStudent[currentStudent.id];
        }
        const existing = (data?.studentReportData || []).find(
            (r: any) => r.studentId === currentStudent.id
        );
        return {
            daysPresent: existing?.daysPresent ?? "",
            psyNeatness: existing?.psyNeatness ?? 3,
            psyPoliteness: existing?.psyPoliteness ?? 3,
            psyPunctuality: existing?.psyPunctuality ?? 3,
            psyCreativity: existing?.psyCreativity ?? 3,
            psySports: existing?.psySports ?? 3,
            psyHandwriting: existing?.psyHandwriting ?? 3,
            psyVerbalFluency: existing?.psyVerbalFluency ?? 3,
            affAttentiveness: existing?.affAttentiveness ?? 3,
            affHonesty: existing?.affHonesty ?? 3,
            affCooperation: existing?.affCooperation ?? 3,
            affPerseverance: existing?.affPerseverance ?? 3,
            clubs: Array.isArray(existing?.clubs) ? existing.clubs : [],
            prefectRoles: Array.isArray(existing?.prefectRoles) ? existing.prefectRoles : [],
            classPosition: existing?.classPosition ?? "",
            teacherComment: existing?.teacherComment ?? "",
        };
    }, [currentStudent, data?.studentReportData, reportDraftsByStudent]);

    const updateCurrentDraft = (patch: Record<string, any>) => {
        if (!currentStudent) return;
        setReportDraftsByStudent((prev) => ({
            ...prev,
            [currentStudent.id]: { ...currentDraft, ...patch },
        }));
    };

    const classCompletionStats = useMemo(() => {
        const totalExpected = Math.max(1, classStudents.length * Math.max(1, classSubjects.length));
        const studentIds = new Set(classStudents.map((s) => s.id));
        const subjectIds = new Set(classSubjects.map((sub) => sub.id));
        const recorded = (data?.scores || []).filter(
            (sc: any) => studentIds.has(sc.studentId) && subjectIds.has(sc.subjectId) && sc.totalScore !== null
        ).length;
        return {
            recorded,
            totalExpected,
            pct: Math.min(100, Math.round((recorded / totalExpected) * 100)),
        };
    }, [classStudents, classSubjects, data?.scores]);

    const birthdaysStats = useMemo(() => {
        const curMonth = new Date().getMonth();
        const byMonth: any[][] = Array.from({ length: 12 }, () => []);
        for (const st of classStudents) {
            if (!st.dateOfBirth) continue;
            const d = new Date(st.dateOfBirth);
            if (!isNaN(d.getTime())) byMonth[d.getMonth()].push(st);
        }
        const thisMonth = [...byMonth[curMonth]].sort(
            (a, b) => new Date(a.dateOfBirth).getDate() - new Date(b.dateOfBirth).getDate()
        );
        return {
            curMonth,
            byMonth,
            thisMonth,
            totalRecorded: classStudents.filter((s) => Boolean(s.dateOfBirth)).length,
        };
    }, [classStudents]);

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();
        return classStudents.filter((s) => {
            const g = String(s.gender || "").toUpperCase();
            if (genderFilter === "MALE" && g !== "MALE") return false;
            if (genderFilter === "FEMALE" && g !== "FEMALE") return false;
            if (!q) return true;
            return (
                `${s.firstName} ${s.lastName} ${s.middleName || ""}`.toLowerCase().includes(q) ||
                (s.admissionNumber || "").toLowerCase().includes(q) ||
                (s.parentName || "").toLowerCase().includes(q) ||
                (s.parentPhone || "").toLowerCase().includes(q)
            );
        });
    }, [classStudents, genderFilter, studentSearch]);

    const handleSaveBiodata = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!biodataDraft) return;
        setSavingBiodata(true);
        try {
            if (biodataDraft.passportPhoto?.startsWith("data:image/")) {
                await portalFetch(PORTAL_ENDPOINTS.TEACHER_ACTIONS(), {
                    method: "POST",
                    token: session.token,
                    activeClassId: activeCT?.id || session.activeClassId || undefined,
                    body: JSON.stringify({
                        action: "UPDATE_STUDENT_BIODATA",
                        activeClassId: activeCT?.id || session.activeClassId,
                        studentId: biodataDraft.id,
                        firstName: biodataDraft.firstName,
                        lastName: biodataDraft.lastName,
                        middleName: biodataDraft.middleName,
                        gender: biodataDraft.gender,
                        dateOfBirth: biodataDraft.dateOfBirth || null,
                        parentName: biodataDraft.parentName,
                        parentPhone: biodataDraft.parentPhone,
                        parentEmail: biodataDraft.parentEmail,
                        parentAddress: biodataDraft.parentAddress,
                        address: biodataDraft.address,
                        passportPhoto: biodataDraft.passportPhoto,
                    }),
                });
                onToast("Student biodata & passport photo saved.");
                onReloadBootstrap();
            } else {
                await onPersistSnapshot((prev) => ({
                    ...prev,
                    students: (prev.students || []).map((st: any) =>
                        st.id === biodataDraft.id ? { ...st, ...biodataDraft } : st
                    ),
                }));
                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: session.activeCampusId,
                    activeClassId: activeCT?.id || session.activeClassId,
                    action: "STUDENT_BIODATA_UPDATE",
                    label: `Update biodata: ${biodataDraft.firstName} ${biodataDraft.lastName}`,
                    payload: {
                        studentId: biodataDraft.id,
                        firstName: biodataDraft.firstName,
                        lastName: biodataDraft.lastName,
                        middleName: biodataDraft.middleName,
                        gender: biodataDraft.gender,
                        dateOfBirth: biodataDraft.dateOfBirth || null,
                        parentName: biodataDraft.parentName,
                        parentPhone: biodataDraft.parentPhone,
                        parentEmail: biodataDraft.parentEmail,
                        parentAddress: biodataDraft.parentAddress,
                        address: biodataDraft.address,
                    },
                    token: session.token,
                });
                onToast(res.syncedImmediately ? "Student biodata updated." : "Biodata edit queued offline.");
            }
            setBiodataDraft(null);
        } catch (err: any) {
            onToast(err?.message || "Failed to save student biodata.");
        } finally {
            setSavingBiodata(false);
        }
    };

    const handleToggleExclusion = async (studentId: string, subjectId: string, currentlyExcluded: boolean) => {
        const excluded = !currentlyExcluded;
        await onPersistSnapshot((prev) => ({
            ...prev,
            students: (prev.students || []).map((st: any) => {
                if (st.id !== studentId) return st;
                const list: any[] = st.subjectExclusions || [];
                return {
                    ...st,
                    subjectExclusions: excluded
                        ? [...list, { subjectId }]
                        : list.filter((x) => x.subjectId !== subjectId),
                };
            }),
        }));
        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id || session.activeClassId,
            action: "SUBJECT_EXCLUSION_TOGGLE",
            label: excluded ? "Exclude student subject" : "Re-enable student subject",
            payload: { studentId, subjectId, excluded },
            token: session.token,
        });
        onToast(excluded ? "Subject excluded for student." : "Subject restored for student.");
    };

    const handleSaveDaysOpened = async () => {
        if (!activeCT || !data?.selectedTermId || !data?.selectedSessionId) return;
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT.id,
            action: "REPORT_DAYS_OPENED",
            label: "Save Term Days Opened",
            payload: {
                classId: activeCT.classId,
                classArmId: activeCT.classArmId || null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                daysOpened: Number(daysOpenedDraft || 0),
            },
            token: session.token,
        });
        onToast(res.syncedImmediately ? "Days opened saved." : "Days opened queued offline.");
    };

    const handleSaveStudentReport = async () => {
        if (!currentStudent || !data?.selectedTermId || !data?.selectedSessionId) return;
        const payloadData = {
            ...currentDraft,
            daysPresent: currentDraft.daysPresent === "" ? null : Number(currentDraft.daysPresent),
        };
        await onPersistSnapshot((prev) => {
            const others = (prev.studentReportData || []).filter((r: any) => r.studentId !== currentStudent.id);
            return {
                ...prev,
                studentReportData: [...others, { studentId: currentStudent.id, ...payloadData }],
            };
        });
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id,
            action: "STUDENT_REPORT_DATA_UPSERT",
            label: `Report Sheet: ${currentStudent.firstName} ${currentStudent.lastName}`,
            payload: {
                studentId: currentStudent.id,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                data: payloadData,
            },
            token: session.token,
        });
        onToast(res.syncedImmediately ? "Student report sheet saved." : "Report sheet queued offline.");
    };

    const handleSubmitClassReports = async () => {
        if (!activeCT || !data?.selectedTermId || !data?.selectedSessionId) return;
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT.id,
            action: "TERMLY_REPORT_SUBMIT",
            label: "Submit Class Report Sheets to Admin",
            payload: {
                classId: activeCT.classId,
                classArmId: activeCT.classArmId || null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                action: "SUBMIT",
            },
            token: session.token,
        });
        onToast(res.syncedImmediately ? "Class report sheets submitted for publishing." : "Submission queued offline.");
    };

    const handleAddCustomLookup = async (kind: "CLUB" | "PREFECT" | "CLASS_POSITION") => {
        if (!customLookupText.trim()) return;
        const clean = customLookupText.trim();
        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id,
            action: "CUSTOM_LOOKUP_ADD",
            label: `Add ${kind}: ${clean}`,
            payload: { kind, name: clean },
            token: session.token,
        });
        await onPersistSnapshot((prev) => ({
            ...prev,
            lookups: {
                ...prev.lookups,
                clubs: kind === "CLUB" ? [...(prev.lookups?.clubs || []), { id: `tmp_${Date.now()}`, name: clean }] : prev.lookups?.clubs,
                prefectPositions:
                    kind === "PREFECT"
                        ? [...(prev.lookups?.prefectPositions || []), { id: `tmp_${Date.now()}`, name: clean }]
                        : prev.lookups?.prefectPositions,
                classPositionTitles:
                    kind === "CLASS_POSITION"
                        ? [...(prev.lookups?.classPositionTitles || []), { id: `tmp_${Date.now()}`, name: clean }]
                        : prev.lookups?.classPositionTitles,
            },
        }));
        setCustomLookupText("");
        onToast(`Added "${clean}".`);
    };

    if (section === "overview") {
        const allCTRoles: any[] = data?.classTeacherAssignments || [];
        return (
            <div className="space-y-6">
                {/* Executive Hero + Multi-Class Switcher */}
                <div className="rounded-3xl border-2 border-primary/25 bg-white dark:bg-[#090f24] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-300">
                            Class Teacher Hub
                        </span>
                        <h2 className="text-xl font-black mt-1">
                            {activeCT?.class?.name} {activeCT?.classArm?.name || ""}
                        </h2>
                        <p className="text-xs text-slate-500">
                            {data?.activeTerm?.name || "Term"} • {data?.activeSession?.name || "Session"} •{" "}
                            {classStudents.length} active students
                        </p>
                    </div>

                    {allCTRoles.length > 1 && (
                        <label className="text-xs space-y-1">
                            <span className="font-bold block text-slate-500">Switch Assigned Class</span>
                            <select
                                value={activeCT?.id || ""}
                                onChange={(e) => onSwitchActiveClass(e.target.value)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                            >
                                {allCTRoles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.class?.name} {r.classArm?.name || "(All Arms)"}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <button
                        type="button"
                        onClick={() => onNavigate("class_students")}
                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                    >
                        <Users className="w-4 h-4 text-primary dark:text-cyan-400" />
                        <p className="text-xs text-slate-500 mt-2">Class Students</p>
                        <p className="text-2xl font-black">{classStudents.length}</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate("class_subjects")}
                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                    >
                        <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                        <p className="text-xs text-slate-500 mt-2">Class Subjects</p>
                        <p className="text-2xl font-black">{classSubjects.length}</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate("class_scores")}
                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                    >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <p className="text-xs text-slate-500 mt-2">Term Score Completion</p>
                        <p className="text-2xl font-black text-emerald-600">{classCompletionStats.pct}%</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigate("reports")}
                        className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                    >
                        <Award className="w-4 h-4 text-amber-600" />
                        <p className="text-xs text-slate-500 mt-2">Report Sheets</p>
                        <p className="text-base font-black mt-0.5">Open Wizard →</p>
                    </button>
                </div>

                {/* Birthdays Tracker & Monthly Aggregation */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                            <Cake className="w-5 h-5 text-pink-600" />
                            <div>
                                <h3 className="text-sm font-black">Class Birthdays Calendar</h3>
                                <p className="text-[11px] text-slate-500">
                                    {birthdaysStats.totalRecorded} of {classStudents.length} dates recorded
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 text-xs font-bold">
                            {MONTH_NAMES[birthdaysStats.curMonth]} Celebrants: {birthdaysStats.thisMonth.length}
                        </span>
                    </div>

                    {birthdaysStats.thisMonth.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {birthdaysStats.thisMonth.map((st) => (
                                <span
                                    key={st.id}
                                    className="px-3 py-1.5 rounded-xl bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-800 text-xs font-bold text-pink-800 dark:text-pink-200"
                                >
                                    {st.firstName} {st.lastName} — {MONTH_NAMES[birthdaysStats.curMonth]}{" "}
                                    {new Date(st.dateOfBirth).getDate()}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2 text-center text-xs">
                        {MONTH_NAMES.map((m, idx) => (
                            <div
                                key={m}
                                className={`p-2 rounded-xl border ${idx === birthdaysStats.curMonth
                                    ? "border-pink-300 bg-pink-50/70 dark:bg-pink-950/30 font-bold"
                                    : "border-slate-100 dark:border-slate-800"
                                    }`}
                            >
                                <p className="text-[10px] text-slate-500 uppercase">{m}</p>
                                <p className="text-sm font-black mt-0.5">{birthdaysStats.byMonth[idx].length}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (section === "class_students") {
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-black">
                            {activeCT?.class?.name} {activeCT?.classArm?.name || ""} Roster ({filteredStudents.length} / {classStudents.length})
                        </h3>
                        <p className="text-xs text-slate-500">Manage student biodata, guardian contacts, and passport photos.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            placeholder="Search name, adm no., or guardian..."
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs min-w-[220px]"
                        />
                        <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1 text-xs">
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
                                    className={`px-3 py-1 rounded-lg font-bold transition-colors ${genderFilter === tab.id
                                            ? "bg-primary text-white"
                                            : "text-slate-600 dark:text-slate-300 hover:text-primary"
                                        }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                            <tr>
                                <th className="p-3">Student</th>
                                <th className="p-3">Adm No.</th>
                                <th className="p-3">Gender</th>
                                <th className="p-3">Parent Contact</th>
                                <th className="p-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredStudents.map((st) => (
                                <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                                    <td className="p-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black text-[11px] overflow-hidden shrink-0">
                                                {st.passportPhoto ? (
                                                    <img
                                                        src={resolvePortalAssetUrl(st.passportPhoto) || st.passportPhoto}
                                                        alt={st.firstName}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    `${st.firstName?.[0] || ""}${st.lastName?.[0] || ""}`
                                                )}
                                            </div>
                                            <span className="font-bold">
                                                {st.lastName}, {st.firstName} {st.middleName || ""}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="p-3 font-mono text-slate-500">{st.admissionNumber}</td>
                                    <td className="p-3">{st.gender}</td>
                                    <td className="p-3">
                                        <p className="font-semibold">{st.parentName}</p>
                                        <p className="text-[11px] text-slate-500">
                                            {st.parentPhone}
                                            {st.parentEmail ? ` • ${st.parentEmail}` : ""}
                                        </p>
                                    </td>
                                    <td className="p-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setBiodataDraft({
                                                    ...st,
                                                    dateOfBirth: st.dateOfBirth
                                                        ? new Date(st.dateOfBirth).toISOString().slice(0, 10)
                                                        : "",
                                                })
                                            }
                                            className="px-3 py-1 rounded-lg bg-primary text-white font-bold"
                                        >
                                            Edit Biodata
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {biodataDraft && (
                    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                        <form
                            onSubmit={handleSaveBiodata}
                            className="max-w-xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
                        >
                            <div className="flex justify-between items-center">
                                <h4 className="text-sm font-black">
                                    Edit Biodata — {biodataDraft.admissionNumber}
                                </h4>
                                <button type="button" onClick={() => setBiodataDraft(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="space-y-1">
                                    <span className="font-bold">First Name *</span>
                                    <input
                                        required
                                        value={biodataDraft.firstName || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, firstName: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Last Name *</span>
                                    <input
                                        required
                                        value={biodataDraft.lastName || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, lastName: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Middle Name</span>
                                    <input
                                        value={biodataDraft.middleName || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, middleName: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Gender</span>
                                    <select
                                        value={biodataDraft.gender || "Male"}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, gender: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    >
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Date of Birth</span>
                                    <input
                                        type="date"
                                        value={biodataDraft.dateOfBirth || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, dateOfBirth: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Student Residential Address</span>
                                    <input
                                        value={biodataDraft.address || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, address: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Parent / Guardian Name *</span>
                                    <input
                                        required
                                        value={biodataDraft.parentName || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, parentName: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Parent Phone *</span>
                                    <input
                                        required
                                        value={biodataDraft.parentPhone || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, parentPhone: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Parent Email</span>
                                    <input
                                        type="email"
                                        value={biodataDraft.parentEmail || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, parentEmail: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Parent Address</span>
                                    <input
                                        value={biodataDraft.parentAddress || ""}
                                        onChange={(e) => setBiodataDraft({ ...biodataDraft, parentAddress: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                            </div>

                            <label className="block space-y-1">
                                <span className="font-bold flex items-center gap-1.5">
                                    <Camera className="w-3.5 h-3.5" /> Update Passport Photo (Optional PNG/JPG, auto-compressed, max 2MB)
                                </span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        if (file.size > 2 * 1024 * 1024) {
                                            onToast("Passport photo exceeds 2 MB limit.");
                                            return;
                                        }
                                        const img = new window.Image();
                                        const objUrl = URL.createObjectURL(file);
                                        img.onload = () => {
                                            const MAX = 800;
                                            let { width, height } = img;
                                            if (width > MAX || height > MAX) {
                                                if (width > height) {
                                                    height = Math.round((height * MAX) / width);
                                                    width = MAX;
                                                } else {
                                                    width = Math.round((width * MAX) / height);
                                                    height = MAX;
                                                }
                                            }
                                            const canvas = document.createElement("canvas");
                                            canvas.width = width;
                                            canvas.height = height;
                                            canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
                                            const compressed = canvas.toDataURL("image/jpeg", 0.75);
                                            URL.revokeObjectURL(objUrl);
                                            setBiodataDraft((p: any) => ({ ...p, passportPhoto: compressed }));
                                        };
                                        img.onerror = () => {
                                            URL.revokeObjectURL(objUrl);
                                            onToast("Failed to process image file.");
                                        };
                                        img.src = objUrl;
                                    }}
                                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>

                            <button
                                type="submit"
                                disabled={savingBiodata}
                                className="w-full py-2.5 rounded-xl bg-primary text-white font-bold"
                            >
                                {savingBiodata ? "Saving..." : "Save Student Biodata"}
                            </button>
                        </form>
                    </div>
                )}
            </div>
        );
    }

    if (section === "class_subjects") {
        const subQ = subjectSearch.trim().toLowerCase();
        const visibleStudents = subQ
            ? classStudents.filter(
                (st) =>
                    `${st.lastName} ${st.firstName} ${st.middleName || ""}`.toLowerCase().includes(subQ) ||
                    (st.admissionNumber || "").toLowerCase().includes(subQ)
            )
            : classStudents;

        return (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-black">Subject Enrollment &amp; Student Opt-Out Matrix</h3>
                        <p className="text-xs text-slate-500">
                            Toggle switches to exempt or re-enroll a student in elective subjects ({visibleStudents.length} of {classStudents.length}).
                        </p>
                    </div>
                    <div className="relative min-w-[210px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={subjectSearch}
                            onChange={(e) => setSubjectSearch(e.target.value)}
                            placeholder="Search student..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                        />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                            <tr>
                                <th className="p-3 sticky left-0 bg-slate-50 dark:bg-slate-800">Student</th>
                                <th className="p-3 text-center">Offering</th>
                                {classSubjects.map((sub) => (
                                    <th key={sub.id} className="p-3 text-center whitespace-nowrap">
                                        {sub.name}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {visibleStudents.map((st) => {
                                const exclSet = new Set((st.subjectExclusions || []).map((e: any) => e.subjectId));
                                const activeCount = classSubjects.filter((sub) => !exclSet.has(sub.id)).length;
                                return (
                                    <tr key={st.id}>
                                        <td className="p-3 font-bold sticky left-0 bg-white dark:bg-[#090f24] whitespace-nowrap">
                                            {st.lastName}, {st.firstName}
                                            <span className="block text-[10px] font-mono text-slate-400">
                                                {st.admissionNumber}
                                            </span>
                                        </td>
                                        <td className="p-3 text-center font-bold text-primary">
                                            {activeCount}/{classSubjects.length}
                                        </td>
                                        {classSubjects.map((sub) => {
                                            const isExcluded = exclSet.has(sub.id);
                                            return (
                                                <td key={sub.id} className="p-2 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleToggleExclusion(st.id, sub.id, isExcluded)}
                                                        title={isExcluded ? "Click to Re-enroll" : "Click to Exempt"}
                                                        className={`px-2.5 py-1 rounded-full font-bold text-[11px] transition-colors ${isExcluded
                                                                ? "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                                                : "bg-primary text-white shadow-xs"
                                                            }`}
                                                    >
                                                        {isExcluded ? "Exempt" : "Active"}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    if (section === "class_scores") {
        const scores: any[] = data?.scores || [];
        const scoreMap = new Map(scores.map((s) => [`${s.studentId}:${s.subjectId}`, s]));
        const scQ = scoresSearch.trim().toLowerCase();
        const studentScoreRows = classStudents
            .map((st) => {
                const exclSet = new Set((st.subjectExclusions || []).map((e: any) => e.subjectId));
                const applicableSubs = classSubjects.filter((s) => !exclSet.has(s.id));
                const uploadedCount = applicableSubs.filter((s) => {
                    const rec = scoreMap.get(`${st.id}:${s.id}`);
                    return rec?.totalScore !== null && rec?.totalScore !== undefined;
                }).length;
                return {
                    st,
                    exclSet,
                    applicableCount: applicableSubs.length,
                    uploadedCount,
                };
            })
            .filter((row) => {
                if (
                    scoreProgressFilter === "COMPLETE" &&
                    !(row.applicableCount > 0 && row.uploadedCount === row.applicableCount)
                ) {
                    return false;
                }
                if (
                    scoreProgressFilter === "IN_PROGRESS" &&
                    row.applicableCount > 0 &&
                    row.uploadedCount === row.applicableCount
                ) {
                    return false;
                }
                if (!scQ) return true;
                return (
                    `${row.st.lastName} ${row.st.firstName} ${row.st.middleName || ""}`
                        .toLowerCase()
                        .includes(scQ) ||
                    (row.st.admissionNumber || "").toLowerCase().includes(scQ)
                );
            });

        return (
            <div className="space-y-4">
                <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl gap-1">
                    <button
                        type="button"
                        onClick={() => setClassScoresTab("scores")}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${classScoresTab === "scores"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:text-primary"
                            }`}
                    >
                        Student Scores
                    </button>
                    <button
                        type="button"
                        onClick={() => setClassScoresTab("broadsheet")}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${classScoresTab === "broadsheet"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:text-primary"
                            }`}
                    >
                        Class Broadsheet
                    </button>
                </div>

                {classScoresTab === "broadsheet" ? (
                    <InAppBroadsheetView
                        session={session}
                        classes={data?.classes || []}
                        sessions={data?.sessions || []}
                        campusId={session.activeCampusId || undefined}
                        lockedClassId={activeCT?.classId}
                        lockedArmId={activeCT?.classArmId || null}
                        onOpenDocument={onOpenDocument}
                    />
                ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black">Class Termly Score Ledger</h3>
                                <p className="text-xs text-slate-500">
                                    {classCompletionStats.pct}% recorded ({classCompletionStats.recorded}/{classCompletionStats.totalExpected})
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <input
                                    value={scoresSearch}
                                    onChange={(e) => setScoresSearch(e.target.value)}
                                    placeholder="Search student..."
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                                <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1">
                                    {(
                                        [
                                            { id: "ALL", label: "All" },
                                            { id: "COMPLETE", label: "All Uploaded" },
                                            { id: "IN_PROGRESS", label: "In Progress" },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setScoreProgressFilter(tab.id)}
                                            className={`px-2.5 py-1 rounded-lg font-bold ${scoreProgressFilter === tab.id
                                                    ? "bg-primary text-white"
                                                    : "text-slate-600 dark:text-slate-300"
                                                }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                                    <tr>
                                        <th className="p-3 sticky left-0 bg-slate-50 dark:bg-slate-800">Student</th>
                                        <th className="p-3 text-center">Progress</th>
                                        {classSubjects.map((sub) => (
                                            <th key={sub.id} className="p-3 text-center whitespace-nowrap">
                                                {sub.name}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {studentScoreRows.map(({ st, exclSet, applicableCount, uploadedCount }) => (
                                        <tr key={st.id}>
                                            <td className="p-3 font-bold sticky left-0 bg-white dark:bg-[#090f24] whitespace-nowrap">
                                                {st.lastName}, {st.firstName}
                                            </td>
                                            <td className="p-3 text-center font-bold text-primary">
                                                {uploadedCount}/{applicableCount}
                                            </td>
                                            {classSubjects.map((sub) => {
                                                if (exclSet.has(sub.id)) {
                                                    return (
                                                        <td key={sub.id} className="p-3 text-center text-slate-400">
                                                            N/A
                                                        </td>
                                                    );
                                                }
                                                const rec = scoreMap.get(`${st.id}:${sub.id}`);
                                                const val =
                                                    rec?.totalScore !== null && rec?.totalScore !== undefined
                                                        ? Math.round(rec.totalScore)
                                                        : null;
                                                return (
                                                    <td
                                                        key={sub.id}
                                                        className={`p-3 text-center font-bold ${val === null
                                                                ? "text-slate-400"
                                                                : val < 40
                                                                    ? "text-rose-600"
                                                                    : val >= 75
                                                                        ? "text-emerald-700 dark:text-emerald-400"
                                                                        : ""
                                                            }`}
                                                    >
                                                        {val !== null ? val : "-"}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (section === "broadsheet") {
        return (
            <InAppBroadsheetView
                session={session}
                classes={data?.classes || []}
                sessions={data?.sessions || []}
                campusId={session.activeCampusId || undefined}
                lockedClassId={activeCT?.classId}
                lockedArmId={activeCT?.classArmId || null}
                onOpenDocument={onOpenDocument}
            />
        );
    }

    // section === "reports" (Subject Completion Matrix + 6-Stage Assessment Wizard)
    const reportMap = new Map<string, any>(
        (data?.studentReportData || []).map((r: any) => [r.studentId, r])
    );
    const reportStatusRows = classStudents.map((st) => {
        const merged = reportDraftsByStudent[st.id] || reportMap.get(st.id);
        const stageFlags = getReportSheetStageFlags(merged);
        const stagesComplete = stageFlags.filter(Boolean).length;
        return { student: st, stageFlags, stagesComplete };
    });
    const completedReportsCount = reportStatusRows.filter((r) => r.stagesComplete === 6).length;
    const inProgressReportsCount = reportStatusRows.filter(
        (r) => r.stagesComplete > 0 && r.stagesComplete < 6
    ).length;
    const notStartedReportsCount = reportStatusRows.filter((r) => r.stagesComplete === 0).length;
    const filteredReportRows = reportStatusRows.filter((r) => {
        if (reportFilterStatus === "COMPLETE") return r.stagesComplete === 6;
        if (reportFilterStatus === "IN_PROGRESS")
            return r.stagesComplete > 0 && r.stagesComplete < 6;
        if (reportFilterStatus === "NOT_STARTED") return r.stagesComplete === 0;
        return true;
    });
    const currentIndex = classStudents.findIndex((s) => s.id === currentStudent?.id);
    const prevStudent = currentIndex > 0 ? classStudents[currentIndex - 1] : null;
    const nextStudent =
        currentIndex >= 0 && currentIndex < classStudents.length - 1
            ? classStudents[currentIndex + 1]
            : null;
    const commentCategories: any[] = data?.commentCategories || [];
    const activeCatTemplates: any[] =
        commentCategories.find((c) => c.id === selectedCommentCategory)?.templates ||
        commentCategories[0]?.templates ||
        [];

    return (
        <div className="space-y-4">
            {/* Top Controls + Batch Status + Completion Matrix Toggle */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-end justify-between gap-3 text-xs">
                <div className="flex items-end gap-2">
                    <label className="space-y-1">
                        <span className="font-bold">Total Term Days Opened</span>
                        <input
                            type="number"
                            value={daysOpenedDraft}
                            onChange={(e) => setDaysOpenedDraft(e.target.value)}
                            className="block w-28 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => void handleSaveDaysOpened()}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                    >
                        Save Days
                    </button>
                    {reportSummary?.termlyStatus && (
                        <span className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold uppercase text-[10px]">
                            Batch: {reportSummary.termlyStatus}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={() => setShowCompletionMatrix((prev) => !prev)}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                    >
                        {showCompletionMatrix ? "Hide Score Matrix" : "Subject Score Matrix"}
                        {reportSummary?.stats
                            ? ` (${reportSummary.stats.submitted}/${reportSummary.stats.total})`
                            : ""}
                    </button>
                    <button
                        type="button"
                        onClick={() => void handleSubmitClassReports()}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Send className="w-3.5 h-3.5" /> Submit All Class Reports
                    </button>
                </div>
            </div>

            {/* Subject Score Completion Matrix (Web /teacher/reports parity) */}
            {showCompletionMatrix && reportSummary?.matrix && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-[10px] uppercase font-bold text-slate-500">Total Subjects</p>
                            <p className="text-lg font-black">{reportSummary.stats?.total ?? 0}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                            <p className="text-[10px] uppercase font-bold text-indigo-700">Submitted</p>
                            <p className="text-lg font-black text-indigo-900 dark:text-indigo-200">
                                {reportSummary.stats?.submitted ?? 0}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                            <p className="text-[10px] uppercase font-bold text-emerald-700">Approved</p>
                            <p className="text-lg font-black text-emerald-900 dark:text-emerald-200">
                                {reportSummary.stats?.approved ?? 0}
                            </p>
                        </div>
                    </div>
                    <div className="overflow-x-auto border rounded-xl border-slate-200 dark:border-slate-800">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] text-slate-500">
                                <tr>
                                    <th className="p-2.5">Subject</th>
                                    <th className="p-2.5">Teacher</th>
                                    <th className="p-2.5 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {reportSummary.matrix.map((row: any) => (
                                    <tr key={row.subjectId}>
                                        <td className="p-2.5 font-bold">{row.subjectName}</td>
                                        <td className="p-2.5 text-slate-500">{row.teacherName}</td>
                                        <td className="p-2.5 text-center">
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${row.status === "APPROVED"
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : row.status === "PENDING"
                                                            ? "bg-indigo-50 text-indigo-700"
                                                            : "bg-slate-100 text-slate-600"
                                                    }`}
                                            >
                                                {row.status === "NOT_SUBMITTED" ? "Not Submitted" : row.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 6-Stage Completion Register Filter Strip */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1">
                        {(
                            [
                                { id: "ALL", label: `All (${classStudents.length})` },
                                { id: "COMPLETE", label: `Completed (${completedReportsCount})` },
                                { id: "IN_PROGRESS", label: `In Progress (${inProgressReportsCount})` },
                                { id: "NOT_STARTED", label: `Not Started (${notStartedReportsCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setReportFilterStatus(tab.id)}
                                className={`px-2.5 py-1 rounded-lg font-bold ${reportFilterStatus === tab.id
                                        ? "bg-primary text-white"
                                        : "text-slate-600 dark:text-slate-300"
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={!prevStudent}
                            onClick={() => prevStudent && setSelectedStudentId(prevStudent.id)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 disabled:opacity-40"
                        >
                            <ChevronLeft className="w-3.5 h-3.5" /> Prev
                        </button>
                        <select
                            value={selectedStudentId}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold max-w-[240px]"
                        >
                            {filteredReportRows.map(({ student: st, stagesComplete }) => (
                                <option key={st.id} value={st.id}>
                                    {st.lastName}, {st.firstName} ({stagesComplete}/6)
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            disabled={!nextStudent}
                            onClick={() => nextStudent && setSelectedStudentId(nextStudent.id)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 disabled:opacity-40"
                        >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {currentStudent && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                            {(
                                [
                                    [1, "1. Attendance"],
                                    [2, "2. Psychomotor"],
                                    [3, "3. Affective"],
                                    [4, "4. Clubs"],
                                    [5, "5. Positions"],
                                    [6, "6. Comment"],
                                ] as const
                            ).map(([num, label]) => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => setReportStage(num)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${reportStage === num
                                            ? "bg-primary text-white"
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                        }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <span className="text-[11px] font-bold text-slate-500">
                            Student {Math.max(1, currentIndex + 1)} of {classStudents.length}
                        </span>
                    </div>

                    {reportStage === 1 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <label className="space-y-1 block">
                                <span className="font-semibold">Days Present (out of {daysOpenedDraft})</span>
                                <input
                                    type="number"
                                    min={0}
                                    max={Number(daysOpenedDraft || 200)}
                                    value={currentDraft.daysPresent ?? ""}
                                    onChange={(e) => updateCurrentDraft({ daysPresent: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </label>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
                                <span>Days Absent:</span>
                                <strong className="text-base">
                                    {Math.max(0, Number(daysOpenedDraft || 0) - Number(currentDraft.daysPresent || 0))}
                                </strong>
                            </div>
                        </div>
                    )}

                    {reportStage === 2 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            {(
                                [
                                    ["psyNeatness", "Neatness"],
                                    ["psyPoliteness", "Politeness"],
                                    ["psyPunctuality", "Punctuality"],
                                    ["psyCreativity", "Creativity"],
                                    ["psySports", "Sports & Games"],
                                    ["psyHandwriting", "Handwriting"],
                                    ["psyVerbalFluency", "Verbal Fluency"],
                                ] as const
                            ).map(([k, lbl]) => (
                                <div
                                    key={k}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 dark:border-slate-800"
                                >
                                    <span className="font-bold">{lbl}</span>
                                    <ScaleTick
                                        value={currentDraft[k] ?? null}
                                        onChange={(v) => updateCurrentDraft({ [k]: v })}
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {reportStage === 3 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            {(
                                [
                                    ["affAttentiveness", "Attentiveness"],
                                    ["affHonesty", "Honesty"],
                                    ["affCooperation", "Cooperation"],
                                    ["affPerseverance", "Perseverance"],
                                ] as const
                            ).map(([k, lbl]) => (
                                <div
                                    key={k}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 dark:border-slate-800"
                                >
                                    <span className="font-bold">{lbl}</span>
                                    <ScaleTick
                                        value={currentDraft[k] ?? null}
                                        onChange={(v) => updateCurrentDraft({ [k]: v })}
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {reportStage === 4 && (
                        <div className="space-y-3 text-xs">
                            <div className="flex flex-wrap gap-2">
                                {(data?.lookups?.clubs || []).map((club: any) => {
                                    const selected = (currentDraft.clubs || []).includes(club.name);
                                    return (
                                        <button
                                            key={club.id}
                                            type="button"
                                            onClick={() => {
                                                const cur: string[] = currentDraft.clubs || [];
                                                updateCurrentDraft({
                                                    clubs: selected ? cur.filter((x) => x !== club.name) : [...cur, club.name],
                                                });
                                            }}
                                            className={`px-3 py-1.5 rounded-xl border font-semibold ${selected ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"
                                                }`}
                                        >
                                            {club.name}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="flex gap-2">
                                <input
                                    value={customLookupText}
                                    onChange={(e) => setCustomLookupText(e.target.value)}
                                    placeholder="Add custom club..."
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={() => void handleAddCustomLookup("CLUB")}
                                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-semibold inline-flex items-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add
                                </button>
                            </div>
                        </div>
                    )}

                    {reportStage === 5 && (
                        <div className="space-y-4 text-xs">
                            <div className="flex flex-wrap gap-2">
                                {(data?.lookups?.prefectPositions || []).map((pos: any) => {
                                    const selected = (currentDraft.prefectRoles || []).includes(pos.name);
                                    return (
                                        <button
                                            key={pos.id}
                                            type="button"
                                            onClick={() => {
                                                const cur: string[] = currentDraft.prefectRoles || [];
                                                updateCurrentDraft({
                                                    prefectRoles: selected
                                                        ? cur.filter((x) => x !== pos.name)
                                                        : [...cur, pos.name],
                                                });
                                            }}
                                            className={`px-3 py-1.5 rounded-xl border font-semibold ${selected ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"
                                                }`}
                                        >
                                            {pos.name}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="flex gap-2">
                                <input
                                    value={customLookupText}
                                    onChange={(e) => setCustomLookupText(e.target.value)}
                                    placeholder="Add custom prefect or class position..."
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={() => void handleAddCustomLookup("PREFECT")}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                                >
                                    + Prefect
                                </button>
                                <button
                                    type="button"
                                    onClick={() => void handleAddCustomLookup("CLASS_POSITION")}
                                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold"
                                >
                                    + Class Title
                                </button>
                            </div>
                            <label className="block space-y-1">
                                <span className="font-bold">Class Leadership Title</span>
                                <select
                                    value={currentDraft.classPosition || ""}
                                    onChange={(e) => updateCurrentDraft({ classPosition: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                >
                                    <option value="">None</option>
                                    {(data?.lookups?.classPositionTitles || []).map((t: any) => (
                                        <option key={t.id} value={t.name}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    )}

                    {reportStage === 6 && (
                        <div className="space-y-3 text-xs">
                            {commentCategories.length > 0 && (
                                <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-slate-700 dark:text-slate-300">
                                            Comment Bank Templates Quick-Pick
                                        </span>
                                        <select
                                            value={selectedCommentCategory || commentCategories[0]?.id || ""}
                                            onChange={(e) => setSelectedCommentCategory(e.target.value)}
                                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                                        >
                                            {commentCategories.map((c: any) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {activeCatTemplates.map((tpl: any) => (
                                            <button
                                                key={tpl.id}
                                                type="button"
                                                onClick={() =>
                                                    updateCurrentDraft({
                                                        teacherComment: tpl.comment || tpl.text || "",
                                                    })
                                                }
                                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-primary text-left"
                                            >
                                                {tpl.comment || tpl.text}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <textarea
                                rows={4}
                                value={currentDraft.teacherComment || ""}
                                onChange={(e) => updateCurrentDraft({ teacherComment: e.target.value })}
                                placeholder="Enter Class Teacher remark for this student..."
                                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                            />
                        </div>
                    )}

                    <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => void handleSaveStudentReport()}
                            className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-2"
                        >
                            <Save className="w-4 h-4" /> Save {currentStudent.firstName}&apos;s Report Sheet
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

