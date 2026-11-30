import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    Building2,
    CheckCircle2,
    ClipboardCheck,
    CreditCard,
    ExternalLink,
    FileText,
    LayoutDashboard,
    Loader2,
    Megaphone,
    Plus,
    Save,
    Search,
    Settings,
    Upload,
    Users,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { openPortalHandoffUrl } from "../../lib/inAppBrowser";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { unifiedDb } from "../../lib/unifiedDb";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";

interface AdminDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    campusOverride?: { id: string; name: string } | null;
    onExitCampusDrillDown?: () => void;
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function AdminDashboard({
    session,
    isOnline,
    campusOverride,
    onExitCampusDrillDown,
    onSchoolBrandingUpdated,
    onSwitchAccount,
    onSignOut,
}: AdminDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    const [studentSearch, setStudentSearch] = useState("");
    const [studentClassFilter, setStudentClassFilter] = useState("ALL");
    const [editStudent, setEditStudent] = useState<any | null>(null);

    // Report sheets & PDF viewer
    const [reportClassId, setReportClassId] = useState("");
    const [reportArmId, setReportArmId] = useState("");
    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    // Bills creation
    const [billForm, setBillForm] = useState<{
        title: string;
        classId: string;
        status: "DRAFT" | "PUBLISHED";
        items: Array<{ name: string; amount: string }>;
    }>({
        title: "",
        classId: "",
        status: "PUBLISHED",
        items: [{ name: "Tuition Fee", amount: "" }],
    });

    // Announcements & Branding
    const [noticeTitle, setNoticeTitle] = useState("");
    const [noticeBody, setNoticeBody] = useState("");
    const [noticeTargets, setNoticeTargets] = useState<string[]>([
        "PARENTS",
        "STUDENTS",
        "TEACHERS",
    ]);
    const [schoolNameDraft, setSchoolNameDraft] = useState("");
    const [themePrimaryDraft, setThemePrimaryDraft] = useState("#1e3a5f");
    const [themeSecondaryDraft, setThemeSecondaryDraft] = useState("#c8a84b");
    const [reportSettingsDraft, setReportSettingsDraft] = useState<any>({});

    const effectiveCampusId =
        campusOverride?.id || session.activeCampusId || session.user.schoolId || undefined;
    const scope = `admin:${session.user.id}:${effectiveCampusId || "default"}`;

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
    };

    const persistUpdatedSnapshot = async (updater: (prev: any) => any) => {
        setData((prev: any) => {
            if (!prev) return prev;
            const next = updater(prev);
            void unifiedDb.saveSnapshot(`${scope}:bootstrap`, next);
            return next;
        });
    };

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.ADMIN_BOOTSTRAP(effectiveCampusId),
                {
                    token: session.token,
                    campusId: effectiveCampusId,
                },
                (fresh) => setData(fresh)
            );
            setData(res.data);
            setReportClassId((prev) => prev || res.data?.classes?.[0]?.id || "");
            setBillForm((prev) =>
                prev.classId
                    ? prev
                    : { ...prev, classId: res.data?.classes?.[0]?.id || "" }
            );
            if (res.data?.school) {
                setSchoolNameDraft(res.data.school.name || "");
                setThemePrimaryDraft(res.data.school.themePrimary || "#1e3a5f");
                setThemeSecondaryDraft(res.data.school.themeSecondary || "#c8a84b");
            }
            if (res.data?.reportSettings) {
                setReportSettingsDraft(res.data.reportSettings);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load school administration workspace");
        } finally {
            setLoading(false);
        }
    }, [effectiveCampusId, scope, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const filteredStudents = useMemo(() => {
        const list: any[] = data?.students || [];
        return list.filter((s) => {
            if (studentClassFilter !== "ALL" && s.classId !== studentClassFilter) return false;
            if (studentSearch.trim()) {
                const q = studentSearch.toLowerCase();
                return (
                    `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
                    (s.admissionNumber || "").toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [data?.students, studentClassFilter, studentSearch]);

    const handleScoreSubmissionStatus = async (
        submissionId: string,
        status: "APPROVED" | "REJECTED"
    ) => {
        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            scoreSubmissions: (prev.scoreSubmissions || []).map((s: any) =>
                s.id === submissionId ? { ...s, status } : s
            ),
        }));
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: effectiveCampusId || null,
            action: "SCORE_SUBMISSION_STATUS",
            label: `${status} score sheet`,
            payload: { submissionId, status },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? `Score sheet ${status.toLowerCase()}.`
                : `Queued ${status.toLowerCase()} offline.`
        );
    };

    const handleTermlyReportStatus = async (
        submissionId: string,
        status: "APPROVED" | "PUBLISHED" | "DRAFT"
    ) => {
        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            termlySubmissions: (prev.termlySubmissions || []).map((t: any) =>
                t.id === submissionId ? { ...t, status } : t
            ),
        }));
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: effectiveCampusId || null,
            action: "TERMLY_REPORT_STATUS",
            label: `Set termly reports -> ${status}`,
            payload: { submissionId, status },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? `Class reports updated to ${status}.`
                : `Report status (${status}) queued offline.`
        );
    };

    const handleSaveEditedStudent = async () => {
        if (!editStudent) return;
        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            students: (prev.students || []).map((st: any) =>
                st.id === editStudent.id ? { ...st, ...editStudent } : st
            ),
        }));
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: effectiveCampusId || null,
            action: "STUDENT_ADMIN_UPDATE",
            label: `Update student: ${editStudent.firstName} ${editStudent.lastName}`,
            payload: {
                studentId: editStudent.id,
                firstName: editStudent.firstName,
                lastName: editStudent.lastName,
                middleName: editStudent.middleName,
                gender: editStudent.gender,
                status: editStudent.status,
                classId: editStudent.classId,
                classArmId: editStudent.classArmId || null,
                parentName: editStudent.parentName,
                parentPhone: editStudent.parentPhone,
                parentEmail: editStudent.parentEmail,
                address: editStudent.address,
            },
            token: session.token,
        });
        setEditStudent(null);
        showToast(
            res.syncedImmediately ? "Student updated." : "Student edit queued offline."
        );
    };

    const handleCreateBill = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!billForm.title.trim() || !billForm.classId || !data?.selectedTermId || !data?.selectedSessionId) {
            return;
        }
        const items = billForm.items
            .filter((it) => it.name.trim() && Number(it.amount) > 0)
            .map((it) => ({ name: it.name.trim(), amount: Number(it.amount) }));

        const totalAmount = items.reduce((s, it) => s + it.amount, 0);
        const clsObj = (data?.classes || []).find((c: any) => c.id === billForm.classId);

        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            bills: [
                {
                    id: `local_bill_${Date.now()}`,
                    title: billForm.title.trim(),
                    status: billForm.status,
                    class: clsObj ? { id: clsObj.id, name: clsObj.name } : null,
                    term: data?.activeTerm,
                    session: data?.activeSession,
                    items,
                    totalAmount,
                },
                ...(prev.bills || []),
            ],
        }));

        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: effectiveCampusId || null,
            action: "BILL_UPSERT",
            label: `Create bill: ${billForm.title.trim()}`,
            payload: {
                title: billForm.title.trim(),
                classId: billForm.classId,
                classArmId: null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                status: billForm.status,
                items,
            },
            token: session.token,
        });

        setBillForm({
            title: "",
            classId: billForm.classId,
            status: "PUBLISHED",
            items: [{ name: "Tuition Fee", amount: "" }],
        });
        showToast(
            res.syncedImmediately ? "School bill saved to server." : "Bill queued offline."
        );
    };

    const handlePublishBatchReportPdf = () => {
        if (!reportClassId || !data?.selectedTermId || !data?.selectedSessionId) return;
        const clsObj = (data?.classes || []).find((c: any) => c.id === reportClassId);

        setViewerFetchFn(() => async () => {
            const sheetData = await portalFetch<any>(
                ENDPOINTS.ADMIN_REPORT_SHEETS_STUDENTS(
                    reportClassId,
                    reportArmId || null,
                    data.selectedTermId,
                    data.selectedSessionId,
                    effectiveCampusId
                ),
                { token: session.token, campusId: effectiveCampusId }
            );
            const compiled = (sheetData?.students || []).map((st: any) => ({
                student: st.student,
                scores: st.scores,
                reportData: st.reportData,
                managementComments: st.managementComments,
                summary: st.summary,
                school: sheetData.school,
                term: sheetData.term,
                session: sheetData.session,
                gradingRules: sheetData.gradingRules,
                promotionThreshold: sheetData.promotionThreshold,
            }));
            if (compiled.length === 0) {
                throw new Error("No compiled student report sheets found for that class selection.");
            }
            return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    reports: compiled,
                    filename: `${clsObj?.name || "Class"}_Batch_Reports.pdf`,
                }),
            });
        });

        setViewerDoc({
            title: `Batch Class Report Cards — ${clsObj?.name || "Class"}`,
            subtitle: `${data?.activeTerm?.name || ""} • ${data?.activeSession?.name || ""}`,
            filename: `${clsObj?.name || "Class"}_Batch_Reports.pdf`,
            mimeType: "application/pdf",
        });
    };

    const handleSendAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!noticeTitle.trim() || !noticeBody.trim()) return;
        try {
            await portalFetch(ENDPOINTS.ADMIN_ANNOUNCEMENTS(), {
                method: "POST",
                token: session.token,
                campusId: effectiveCampusId,
                body: JSON.stringify({
                    campusId: effectiveCampusId,
                    title: noticeTitle.trim(),
                    content: noticeBody.trim(),
                    targets: noticeTargets,
                }),
            });
            setNoticeTitle("");
            setNoticeBody("");
            showToast("School announcement published.");
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "Failed to publish announcement (requires online).");
        }
    };

    const handleSaveBranding = async (logoFile?: File | null) => {
        try {
            let payload: any = {
                campusId: effectiveCampusId,
                name: schoolNameDraft,
                themePrimary: themePrimaryDraft,
                themeSecondary: themeSecondaryDraft,
            };
            if (logoFile) {
                const dataUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () =>
                        typeof reader.result === "string"
                            ? resolve(reader.result)
                            : reject(new Error("Read failed"));
                    reader.onerror = () => reject(new Error("Read failed"));
                    reader.readAsDataURL(logoFile);
                });
                payload.logoBase64 = dataUrl;
                payload.logoMimeType = logoFile.type || "image/png";
                payload.logoFileName = logoFile.name;
            }

            const res = await portalFetch<any>(ENDPOINTS.ADMIN_SCHOOL(), {
                method: "PATCH",
                token: session.token,
                campusId: effectiveCampusId,
                body: JSON.stringify(payload),
            });
            if (res?.school) {
                onSchoolBrandingUpdated?.(res.school);
                showToast("School branding & logo updated.");
            }
        } catch (err: any) {
            showToast(err?.message || "Failed to update branding.");
        }
    };

    const handleSaveReportSettings = async () => {
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: effectiveCampusId || null,
            action: "GRADING_SETTINGS_SAVE",
            label: "Save Report Sheet & Grading Settings",
            payload: {
                showRanking: Boolean(reportSettingsDraft.showRanking),
                autoPublish: Boolean(reportSettingsDraft.autoPublish),
                principalComments: Boolean(reportSettingsDraft.principalComments),
                reportSchoolName: reportSettingsDraft.reportSchoolName || null,
                address: reportSettingsDraft.address || null,
                telephone: reportSettingsDraft.telephone || null,
                slogan: reportSettingsDraft.slogan || null,
                nextTermDate: reportSettingsDraft.nextTermDate || null,
                promotionThreshold: Number(reportSettingsDraft.promotionThreshold ?? 40),
            },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? "Report settings saved."
                : "Report settings queued offline."
        );
    };

    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Overview", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "students",
            label: "Students",
            icon: <Users className="w-4 h-4" />,
            badge: data?.stats?.activeStudentsCount,
        },
        {
            id: "approvals",
            label: "Approvals",
            icon: <ClipboardCheck className="w-4 h-4" />,
            badge: data?.stats?.pendingScoreApprovals || 0,
        },
        {
            id: "reports",
            label: "Reports & PDF",
            icon: <Award className="w-4 h-4" />,
            badge: data?.stats?.pendingReportPublishing || 0,
        },
        { id: "bills", label: "School Bills", icon: <CreditCard className="w-4 h-4" /> },
        { id: "notices", label: "Broadcasts", icon: <Megaphone className="w-4 h-4" /> },
        { id: "settings", label: "School & Brand", icon: <Settings className="w-4 h-4" /> },
    ];

    const selectedClassArms =
        (data?.classes || []).find((c: any) => c.id === reportClassId)?.arms || [];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onExitCampusDrillDown={onExitCampusDrillDown}
            campusDrillDownName={campusOverride?.name || data?.school?.campusName}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading School Administration...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (
                        <div className="space-y-5">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Active Students</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.stats?.activeStudentsCount ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Teachers</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.stats?.teachersCount ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Pending Approvals</p>
                                    <p className="text-2xl font-bold mt-1 text-amber-600">
                                        {data?.stats?.pendingScoreApprovals ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">CBT Assessments</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.stats?.examsCount ?? 0}
                                    </p>
                                </div>
                            </div>

                            {session.user.role === "ADMIN" && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {(
                                        [
                                            ["/admin/students", "Bulk Import / Enroll Students"],
                                            ["/admin/rollover", "Annual Session Rollover & Promotions"],
                                            ["/admin/teachers", "Manage Teachers & Class Arms"],
                                        ] as const
                                    ).map(([path, label]) => (
                                        <button
                                            key={path}
                                            type="button"
                                            onClick={() =>
                                                void openPortalHandoffUrl({
                                                    path,
                                                    token: session.token,
                                                    campusId: effectiveCampusId,
                                                    title: label,
                                                })
                                            }
                                            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <Building2 className="w-4 h-4 text-indigo-500" />
                                                <span className="text-xs font-bold">{label}</span>
                                            </div>
                                            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "students" && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row gap-3">
                                <div className="relative flex-1">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={studentSearch}
                                        onChange={(e) => setStudentSearch(e.target.value)}
                                        placeholder="Search student name or admission number..."
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                    />
                                </div>
                                <select
                                    value={studentClassFilter}
                                    onChange={(e) => setStudentClassFilter(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                >
                                    <option value="ALL">All Classes</option>
                                    {(data?.classes || []).map((c: any) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {editStudent && (
                                <div className="rounded-2xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-sm font-bold">
                                            Edit Student — {editStudent.admissionNumber}
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() => setEditStudent(null)}
                                            className="text-xs text-slate-500"
                                        >
                                            Close
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                                        <input
                                            value={editStudent.firstName || ""}
                                            onChange={(e) =>
                                                setEditStudent({
                                                    ...editStudent,
                                                    firstName: e.target.value,
                                                })
                                            }
                                            placeholder="First Name"
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        />
                                        <input
                                            value={editStudent.lastName || ""}
                                            onChange={(e) =>
                                                setEditStudent({
                                                    ...editStudent,
                                                    lastName: e.target.value,
                                                })
                                            }
                                            placeholder="Last Name"
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        />
                                        <select
                                            value={editStudent.classId}
                                            onChange={(e) =>
                                                setEditStudent({
                                                    ...editStudent,
                                                    classId: e.target.value,
                                                })
                                            }
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        >
                                            {(data?.classes || []).map((c: any) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                        <select
                                            value={editStudent.status || "ACTIVE"}
                                            onChange={(e) =>
                                                setEditStudent({
                                                    ...editStudent,
                                                    status: e.target.value,
                                                })
                                            }
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        >
                                            <option value="ACTIVE">ACTIVE</option>
                                            <option value="GRADUATED">GRADUATED</option>
                                            <option value="SUSPENDED">SUSPENDED</option>
                                            <option value="EXPELLED">EXPELLED</option>
                                        </select>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveEditedStudent()}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                                    >
                                        Save Student Changes
                                    </button>
                                </div>
                            )}

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                        <tr>
                                            <th className="p-3">Student</th>
                                            <th className="p-3">Admission No</th>
                                            <th className="p-3">Class</th>
                                            <th className="p-3">Status</th>
                                            <th className="p-3 text-right">Edit</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filteredStudents.slice(0, 120).map((s) => (
                                            <tr key={s.id}>
                                                <td className="p-3 font-semibold">
                                                    {s.lastName}, {s.firstName}
                                                </td>
                                                <td className="p-3 font-mono">{s.admissionNumber}</td>
                                                <td className="p-3">
                                                    {s.class?.name} {s.classArm?.name || ""}
                                                </td>
                                                <td className="p-3">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                                                        {s.status}
                                                    </span>
                                                </td>
                                                <td className="p-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditStudent({ ...s })}
                                                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold"
                                                    >
                                                        Edit
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "approvals" && (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                    <tr>
                                        <th className="p-3">Subject</th>
                                        <th className="p-3">Class / Arm</th>
                                        <th className="p-3">Teacher</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3 text-right">Decision</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {(data?.scoreSubmissions || []).map((sub: any) => (
                                        <tr key={sub.id}>
                                            <td className="p-3 font-bold">{sub.subject?.name}</td>
                                            <td className="p-3">
                                                {sub.class?.name} {sub.classArm?.name || "(All Arms)"}
                                            </td>
                                            <td className="p-3">{sub.teacher?.user?.name || "-"}</td>
                                            <td className="p-3 font-bold">{sub.status}</td>
                                            <td className="p-3 text-right space-x-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleScoreSubmissionStatus(
                                                            sub.id,
                                                            "APPROVED"
                                                        )
                                                    }
                                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                                                >
                                                    <CheckCircle2 className="w-3 h-3" /> Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleScoreSubmissionStatus(
                                                            sub.id,
                                                            "REJECTED"
                                                        )
                                                    }
                                                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold inline-flex items-center gap-1"
                                                >
                                                    <XCircle className="w-3 h-3" /> Reject
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {activeTab === "reports" && (
                        <div className="space-y-5">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        value={reportClassId}
                                        onChange={(e) => {
                                            setReportClassId(e.target.value);
                                            setReportArmId("");
                                        }}
                                        className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                                    >
                                        {(data?.classes || []).map((c: any) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                    {selectedClassArms.length > 0 && (
                                        <select
                                            value={reportArmId}
                                            onChange={(e) => setReportArmId(e.target.value)}
                                            className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950 text-xs"
                                        >
                                            <option value="">All Arms</option>
                                            {selectedClassArms.map((a: any) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.name}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={handlePublishBatchReportPdf}
                                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                    <FileText className="w-3.5 h-3.5" />
                                    Compile & View Class Report PDFs
                                </button>
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                        <tr>
                                            <th className="p-3">Class / Arm</th>
                                            <th className="p-3">Term / Session</th>
                                            <th className="p-3">Status</th>
                                            <th className="p-3 text-right">Publish Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {(data?.termlySubmissions || []).map((t: any) => (
                                            <tr key={t.id}>
                                                <td className="p-3 font-bold">
                                                    {t.class?.name}{" "}
                                                    {t.classArm?.name || "(All Arms)"}
                                                </td>
                                                <td className="p-3">
                                                    {t.term?.name} • {t.session?.name}
                                                </td>
                                                <td className="p-3 font-bold">{t.status}</td>
                                                <td className="p-3 text-right space-x-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void handleTermlyReportStatus(
                                                                t.id,
                                                                "PUBLISHED"
                                                            )
                                                        }
                                                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                                                    >
                                                        Publish All
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void handleTermlyReportStatus(
                                                                t.id,
                                                                "DRAFT"
                                                            )
                                                        }
                                                        className="px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold"
                                                    >
                                                        Unpublish
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "bills" && (
                        <div className="space-y-5">
                            <form
                                onSubmit={handleCreateBill}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 text-xs"
                            >
                                <h4 className="text-sm font-bold">Create Class Fee Bill</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <input
                                        required
                                        value={billForm.title}
                                        onChange={(e) =>
                                            setBillForm({ ...billForm, title: e.target.value })
                                        }
                                        placeholder="Bill Title (e.g. First Term School Fees)"
                                        className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    />
                                    <select
                                        value={billForm.classId}
                                        onChange={(e) =>
                                            setBillForm({ ...billForm, classId: e.target.value })
                                        }
                                        className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    >
                                        {(data?.classes || []).map((c: any) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={billForm.status}
                                        onChange={(e) =>
                                            setBillForm({
                                                ...billForm,
                                                status: e.target.value as "DRAFT" | "PUBLISHED",
                                            })
                                        }
                                        className="px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    >
                                        <option value="PUBLISHED">Publish Immediately</option>
                                        <option value="DRAFT">Save as Draft</option>
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    {billForm.items.map((it, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input
                                                value={it.name}
                                                onChange={(e) => {
                                                    const items = [...billForm.items];
                                                    items[idx] = { ...it, name: e.target.value };
                                                    setBillForm({ ...billForm, items });
                                                }}
                                                placeholder="Line Item Name"
                                                className="flex-1 px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                            />
                                            <input
                                                type="number"
                                                value={it.amount}
                                                onChange={(e) => {
                                                    const items = [...billForm.items];
                                                    items[idx] = { ...it, amount: e.target.value };
                                                    setBillForm({ ...billForm, items });
                                                }}
                                                placeholder="Amount (NGN)"
                                                className="w-36 px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                            />
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBillForm({
                                                ...billForm,
                                                items: [
                                                    ...billForm.items,
                                                    { name: "", amount: "" },
                                                ],
                                            })
                                        }
                                        className="inline-flex items-center gap-1 text-indigo-600 font-semibold"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Add Fee Line
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                                >
                                    Save Bill
                                </button>
                            </form>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(data?.bills || []).map((b: any) => (
                                    <div
                                        key={b.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5"
                                    >
                                        <div className="flex justify-between">
                                            <h5 className="text-sm font-bold">{b.title}</h5>
                                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                                                {b.status}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            {b.class?.name} • ₦{Number(b.totalAmount || 0).toLocaleString()}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === "notices" && (
                        <div className="space-y-5">
                            <form
                                onSubmit={handleSendAnnouncement}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
                            >
                                <h4 className="text-sm font-bold">Send School Broadcast</h4>
                                <input
                                    required
                                    value={noticeTitle}
                                    onChange={(e) => setNoticeTitle(e.target.value)}
                                    placeholder="Announcement Subject"
                                    className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <textarea
                                    required
                                    rows={3}
                                    value={noticeBody}
                                    onChange={(e) => setNoticeBody(e.target.value)}
                                    placeholder="Announcement message body..."
                                    className="w-full p-3 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                />
                                <div className="flex flex-wrap gap-2">
                                    {["PARENTS", "STUDENTS", "TEACHERS", "CLASS_TEACHERS"].map(
                                        (t) => {
                                            const checked = noticeTargets.includes(t);
                                            return (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() =>
                                                        setNoticeTargets((prev) =>
                                                            checked
                                                                ? prev.filter((x) => x !== t)
                                                                : [...prev, t]
                                                        )
                                                    }
                                                    className={`px-2.5 py-1 rounded-lg border font-semibold ${checked
                                                            ? "bg-indigo-600 text-white border-indigo-600"
                                                            : "bg-slate-50 dark:bg-slate-950"
                                                        }`}
                                                >
                                                    {t}
                                                </button>
                                            );
                                        }
                                    )}
                                </div>
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"
                                >
                                    Publish Announcement
                                </button>
                            </form>
                        </div>
                    )}

                    {activeTab === "settings" && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                                <h4 className="text-sm font-bold">School Branding & Logo</h4>
                                <label className="space-y-1 block">
                                    <span>School Display Name</span>
                                    <input
                                        value={schoolNameDraft}
                                        onChange={(e) => setSchoolNameDraft(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="space-y-1 block">
                                        <span>Primary Color</span>
                                        <input
                                            type="color"
                                            value={themePrimaryDraft}
                                            onChange={(e) => setThemePrimaryDraft(e.target.value)}
                                            className="w-full h-10 rounded-xl border p-1"
                                        />
                                    </label>
                                    <label className="space-y-1 block">
                                        <span>Secondary Color</span>
                                        <input
                                            type="color"
                                            value={themeSecondaryDraft}
                                            onChange={(e) => setThemeSecondaryDraft(e.target.value)}
                                            className="w-full h-10 rounded-xl border p-1"
                                        />
                                    </label>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveBranding(null)}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Save className="w-3.5 h-3.5" /> Save Name & Colors
                                    </button>
                                    <label className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold inline-flex items-center gap-1.5 cursor-pointer">
                                        <Upload className="w-3.5 h-3.5" />
                                        Upload New Logo
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) void handleSaveBranding(f);
                                            }}
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                                <h4 className="text-sm font-bold">
                                    Report Sheet Preferences (Offline-Capable)
                                </h4>
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(reportSettingsDraft.showRanking)}
                                        onChange={(e) =>
                                            setReportSettingsDraft({
                                                ...reportSettingsDraft,
                                                showRanking: e.target.checked,
                                            })
                                        }
                                    />
                                    Show Class Position Ranking on Reports
                                </label>
                                <label className="space-y-1 block">
                                    <span>Next Term Resumption Date</span>
                                    <input
                                        value={reportSettingsDraft.nextTermDate || ""}
                                        onChange={(e) =>
                                            setReportSettingsDraft({
                                                ...reportSettingsDraft,
                                                nextTermDate: e.target.value,
                                            })
                                        }
                                        placeholder="e.g. January 12, 2027"
                                        className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <label className="space-y-1 block">
                                    <span>Promotion Threshold (%)</span>
                                    <input
                                        type="number"
                                        value={reportSettingsDraft.promotionThreshold ?? 40}
                                        onChange={(e) =>
                                            setReportSettingsDraft({
                                                ...reportSettingsDraft,
                                                promotionThreshold: Number(e.target.value),
                                            })
                                        }
                                        className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                    />
                                </label>
                                <button
                                    type="button"
                                    onClick={() => void handleSaveReportSettings()}
                                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                                >
                                    Save Report Settings
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <InAppDocumentViewer
                document={viewerDoc}
                onFetchBlob={viewerFetchFn}
                onClose={() => {
                    setViewerDoc(null);
                    setViewerFetchFn(undefined);
                }}
            />
        </UnifiedShellLayout>
    );
}

