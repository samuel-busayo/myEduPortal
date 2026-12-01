import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    Download,
    Loader2,
    Plus,
    RefreshCw,
    RotateCcw,
    Save,
    Trash2,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

interface AdminAcademicsWorkspaceProps {
    section: "academics" | "submissions" | "report_sheets" | "reports_grading" | "comments";
    session: PortalSessionState;
    data: any;
    campusId?: string;
    onReloadBootstrap: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

export function AdminAcademicsWorkspace({
    section,
    session,
    data,
    campusId,
    onReloadBootstrap,
    onOpenDocument,
    onToast,
}: AdminAcademicsWorkspaceProps) {
    const [acadTab, setAcadTab] = useState<"SESSIONS" | "TERMS" | "MOCKS" | "CLASSES" | "SUBJECTS" | "PROMOTIONS">("SESSIONS");

    // Academic forms
    const [sesForm, setSesForm] = useState({ name: "", startDate: "", endDate: "", isActive: true });
    const [termForm, setTermForm] = useState({ name: "First Term", sessionId: data?.selectedSessionId || "", startDate: "", endDate: "", isActive: true });
    const [classNameInput, setClassNameInput] = useState("");
    const [armClassId, setArmClassId] = useState(data?.classes?.[0]?.id || "");
    const [armNameInput, setArmNameInput] = useState("");
    const [subNameInput, setSubNameInput] = useState("");
    const [subClassIds, setSubClassIds] = useState<string[]>([]);

    // Promotions state
    const [promoFromClassId, setPromoFromClassId] = useState(data?.classes?.[0]?.id || "");
    const [promoToClassId, setPromoToClassId] = useState(data?.classes?.[1]?.id || data?.classes?.[0]?.id || "");
    const [promoDecisions, setPromoDecisions] = useState<Record<string, { action: "PROMOTED" | "REPEATED" | "GRADUATED"; toClassId?: string }>>({});

    // Score submissions state
    const [subsData, setSubsData] = useState<{ pending: any[]; approved: any[] } | null>(null);
    const [subsTab, setSubsTab] = useState<"PENDING" | "APPROVED">("PENDING");
    const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
    const [subsLoading, setSubsLoading] = useState(false);

    // Report sheets publishing state
    const [rsClassId, setRsClassId] = useState(data?.classes?.[0]?.id || "");
    const [rsArmId, setRsArmId] = useState("ALL");
    const [rsData, setRsData] = useState<any | null>(null);
    const [rsLoading, setRsLoading] = useState(false);

    // Grading systems & settings state
    const [newGsName, setNewGsName] = useState("");
    const [newGsType, setNewGsType] = useState<"WAEC" | "NIGERIAN_STANDARD">("NIGERIAN_STANDARD");
    const [settingsDraft, setSettingsDraft] = useState<any>(data?.reportSettings || {});

    // Comments & Signatures state
    const [comments, setComments] = useState<any[]>([]);
    const [catName, setCatName] = useState("");
    const [commenterName, setCommenterName] = useState("");
    const [tplDrafts, setTplDrafts] = useState<Record<string, string>>({});

    const postAdmin = async (payload: Record<string, any>) => {
        return portalFetch<any>(PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId }), {
            method: "POST",
            token: session.token,
            campusId,
            body: JSON.stringify({ campusId, ...payload }),
        });
    };

    const loadSubmissions = useCallback(async () => {
        if (section !== "submissions") return;
        setSubsLoading(true);
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "submissions", campusId }),
                { token: session.token, campusId }
            );
            setSubsData(res);
        } catch (err: any) {
            onToast(err?.message || "Failed to load score approvals.");
        } finally {
            setSubsLoading(false);
        }
    }, [campusId, onToast, section, session.token]);

    const loadReportSheets = useCallback(async () => {
        if (section !== "report_sheets" || !rsClassId || !data?.selectedTermId || !data?.selectedSessionId) return;
        setRsLoading(true);
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({
                    view: "report_sheets",
                    campusId,
                    classId: rsClassId,
                    armId: rsArmId,
                    sessionId: data.selectedSessionId,
                    termId: data.selectedTermId,
                }),
                { token: session.token, campusId }
            );
            setRsData(res);
        } catch (err: any) {
            onToast(err?.message || "Failed to load class report sheets.");
        } finally {
            setRsLoading(false);
        }
    }, [campusId, data?.selectedSessionId, data?.selectedTermId, onToast, rsArmId, rsClassId, section, session.token]);

    const loadComments = useCallback(async () => {
        if (section !== "comments") return;
        try {
            const res = await portalFetch<{ categories: any[] }>(
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "comments", campusId }),
                { token: session.token, campusId }
            );
            setComments(res?.categories || []);
        } catch (err: any) {
            onToast(err?.message || "Failed to load management comments.");
        }
    }, [campusId, onToast, section, session.token]);

    useEffect(() => {
        void loadSubmissions();
        void loadReportSheets();
        void loadComments();
    }, [loadComments, loadReportSheets, loadSubmissions]);

    useEffect(() => {
        if (data?.reportSettings) setSettingsDraft(data.reportSettings);
    }, [data?.reportSettings]);

    const classes: any[] = data?.classes || [];
    const sessions: any[] = data?.sessions || [];

    if (section === "academics") {
        const promoStudents = (data?.students || []).filter(
            (s: any) => s.classId === promoFromClassId && s.status === "ACTIVE"
        );
        return (
            <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                    {(["SESSIONS", "TERMS", "MOCKS", "CLASSES", "SUBJECTS", "PROMOTIONS"] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setAcadTab(t)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                                acadTab === t
                                    ? "bg-primary text-white"
                                    : "bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-800"
                            }`}
                        >
                            {t === "PROMOTIONS" ? "Promotions & Rollover" : t}
                        </button>
                    ))}
                </div>

                {acadTab === "SESSIONS" && (
                    <div className="space-y-4 text-xs">
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                await postAdmin({ action: "CREATE_SESSION", ...sesForm });
                                setSesForm({ name: "", startDate: "", endDate: "", isActive: true });
                                onToast("Academic session created.");
                                onReloadBootstrap();
                            }}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                        >
                            <label className="space-y-1">
                                <span className="font-bold">Session Name</span>
                                <input required placeholder="2026/2027" value={sesForm.name} onChange={(e) => setSesForm({ ...sesForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            </label>
                            <label className="space-y-1">
                                <span className="font-bold">Start Date</span>
                                <input required type="date" value={sesForm.startDate} onChange={(e) => setSesForm({ ...sesForm, startDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            </label>
                            <label className="space-y-1">
                                <span className="font-bold">End Date</span>
                                <input required type="date" value={sesForm.endDate} onChange={(e) => setSesForm({ ...sesForm, endDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            </label>
                            <button type="submit" className="py-2.5 px-4 rounded-xl bg-primary text-white font-bold">+ Create Session</button>
                        </form>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {sessions.map((s) => (
                                <div key={s.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between">
                                    <div>
                                        <p className="font-black text-sm">{s.name}</p>
                                        <p className="text-slate-500">{s.terms?.length || 0} terms</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            disabled={s.isActive}
                                            onClick={async () => {
                                                await postAdmin({ action: "SET_ACTIVE_SESSION", sessionId: s.id });
                                                onToast(`${s.name} set active.`);
                                                onReloadBootstrap();
                                            }}
                                            className={`px-3 py-1.5 rounded-lg font-bold ${s.isActive ? "bg-emerald-100 text-emerald-700" : "bg-primary text-white"}`}
                                        >
                                            {s.isActive ? "Active" : "Set Active"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "DELETE_SESSION", sessionId: s.id });
                                                onToast("Session deleted.");
                                                onReloadBootstrap();
                                            }}
                                            className="p-1.5 text-rose-600"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {acadTab === "TERMS" && (
                    <div className="space-y-4 text-xs">
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                await postAdmin({ action: "CREATE_TERM", ...termForm });
                                onToast("Term created.");
                                onReloadBootstrap();
                            }}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                        >
                            <select value={termForm.sessionId} onChange={(e) => setTermForm({ ...termForm, sessionId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                            <input required value={termForm.name} onChange={(e) => setTermForm({ ...termForm, name: e.target.value })} placeholder="First Term" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input required type="date" value={termForm.startDate} onChange={(e) => setTermForm({ ...termForm, startDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <input required type="date" value={termForm.endDate} onChange={(e) => setTermForm({ ...termForm, endDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <button type="submit" className="py-2.5 px-4 rounded-xl bg-primary text-white font-bold">+ Add Term</button>
                        </form>

                        {sessions.map((s) => (
                            <div key={s.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2">
                                <h4 className="font-black text-sm">{s.name} Terms</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {(s.terms || []).map((t: any) => (
                                        <div key={t.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between">
                                            <span className="font-bold">{t.name}</span>
                                            <button
                                                type="button"
                                                disabled={t.isActive}
                                                onClick={async () => {
                                                    await postAdmin({ action: "SET_ACTIVE_TERM", termId: t.id });
                                                    onToast(`${t.name} activated.`);
                                                    onReloadBootstrap();
                                                }}
                                                className={`px-2.5 py-1 rounded-lg font-bold ${t.isActive ? "bg-emerald-100 text-emerald-700" : "bg-primary text-white"}`}
                                            >
                                                {t.isActive ? "Active" : "Activate"}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {acadTab === "MOCKS" && (
                    <div className="space-y-4 text-xs">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-black">Mock Examinations ({data?.activeTerm?.name || "Active Term"})</h4>
                                <p className="text-slate-500">Create up to 4 independent Mocks per term and assign grading rules.</p>
                            </div>
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        await postAdmin({
                                            action: "CREATE_MOCK",
                                            termId: data?.selectedTermId,
                                            sessionId: data?.selectedSessionId,
                                        });
                                        onToast("Mock exam created.");
                                        onReloadBootstrap();
                                    } catch (e: any) {
                                        onToast(e?.message || "Failed to create mock.");
                                    }
                                }}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold"
                            >
                                + Create Next Mock
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(data?.mockExams || []).map((m: any) => (
                                <div key={m.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-2">
                                    <div>
                                        <p className="font-black text-sm">{m.name}</p>
                                        <p className="text-slate-500">Grading: {m.gradingSystem?.name || "School Default"}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "TOGGLE_MOCK", mockId: m.id, isActive: !m.isActive });
                                                onToast(`Mock ${!m.isActive ? "activated" : "paused"}.`);
                                                onReloadBootstrap();
                                            }}
                                            className={`px-3 py-1 rounded-lg font-bold ${m.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 dark:bg-slate-800"}`}
                                        >
                                            {m.isActive ? "Active" : "Inactive"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "DELETE_MOCK", mockId: m.id });
                                                onToast("Mock removed.");
                                                onReloadBootstrap();
                                            }}
                                            className="p-1.5 text-rose-600"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {acadTab === "CLASSES" && (
                    <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    await postAdmin({ action: "CREATE_CLASS", name: classNameInput });
                                    setClassNameInput("");
                                    onToast("Class created.");
                                    onReloadBootstrap();
                                }}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex gap-2"
                            >
                                <input required placeholder="New Class Name (e.g. JSS 1)" value={classNameInput} onChange={(e) => setClassNameInput(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-white font-bold">+ Class</button>
                            </form>

                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    await postAdmin({ action: "CREATE_ARM", classId: armClassId, name: armNameInput });
                                    setArmNameInput("");
                                    onToast("Arm added.");
                                    onReloadBootstrap();
                                }}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex gap-2"
                            >
                                <select value={armClassId} onChange={(e) => setArmClassId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <input required placeholder="Arm Name (e.g. Gold)" value={armNameInput} onChange={(e) => setArmNameInput(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-white font-bold">+ Arm</button>
                            </form>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {classes.map((c) => (
                                <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="font-black text-sm">{c.name}</span>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    await postAdmin({ action: "DELETE_CLASS", classId: c.id });
                                                    onToast("Class deleted.");
                                                    onReloadBootstrap();
                                                } catch (e: any) {
                                                    onToast(e?.message || "Cannot delete class.");
                                                }
                                            }}
                                            className="p-1 text-rose-600"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(c.arms || []).map((a: any) => (
                                            <span key={a.id} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold">
                                                {a.name}{" "}
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        await postAdmin({ action: "DELETE_ARM", armId: a.id });
                                                        onReloadBootstrap();
                                                    }}
                                                    className="text-rose-600 ml-1"
                                                >
                                                    ×
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {acadTab === "SUBJECTS" && (
                    <div className="space-y-4 text-xs">
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                await postAdmin({
                                    action: "CREATE_SUBJECT",
                                    name: subNameInput,
                                    placements: subClassIds.map((cid) => ({ classId: cid })),
                                });
                                setSubNameInput("");
                                setSubClassIds([]);
                                onToast("Subject added to selected classes.");
                                onReloadBootstrap();
                            }}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3"
                        >
                            <div className="flex gap-2">
                                <input required placeholder="Subject Name (e.g. Mathematics)" value={subNameInput} onChange={(e) => setSubNameInput(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                                <button type="submit" disabled={!subNameInput.trim() || subClassIds.length === 0} className="px-4 py-2 rounded-xl bg-primary text-white font-bold disabled:opacity-50">Add Subject</button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {classes.map((c) => {
                                    const checked = subClassIds.includes(c.id);
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() =>
                                                setSubClassIds((prev) =>
                                                    checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                                )
                                            }
                                            className={`px-3 py-1 rounded-lg border font-bold ${
                                                checked ? "bg-primary text-white border-primary" : "border-slate-200 dark:border-slate-700"
                                            }`}
                                        >
                                            {c.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </form>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] divide-y divide-slate-100 dark:divide-slate-800">
                            {(data?.allSubjects || []).map((s: any) => (
                                <div key={s.id} className="p-3 flex items-center justify-between">
                                    <span>
                                        <strong>{s.name}</strong> — {s.class?.name} {s.classArm?.name || ""}
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({
                                                    action: "TOGGLE_SUBJECT_STATUS",
                                                    subjectId: s.id,
                                                    status: s.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                                                });
                                                onReloadBootstrap();
                                            }}
                                            className={`px-2.5 py-1 rounded font-bold ${s.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}
                                        >
                                            {s.status}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await postAdmin({ action: "DELETE_SUBJECT", subjectId: s.id });
                                                onReloadBootstrap();
                                            }}
                                            className="p-1 text-rose-600"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {acadTab === "PROMOTIONS" && (
                    <div className="space-y-4 text-xs">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-end justify-between gap-3">
                            <div className="flex gap-3 flex-wrap">
                                <label className="space-y-1">
                                    <span className="font-bold">From Class</span>
                                    <select value={promoFromClassId} onChange={(e) => setPromoFromClassId(e.target.value)} className="block px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="font-bold">Default Promotion Target</span>
                                    <select value={promoToClassId} onChange={(e) => setPromoToClassId(e.target.value)} className="block px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                        {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </label>
                            </div>
                            <button
                                type="button"
                                onClick={async () => {
                                    const decisions = promoStudents.map((s: any) => {
                                        const dec = promoDecisions[s.id] || { action: "PROMOTED", toClassId: promoToClassId };
                                        return {
                                            studentId: s.id,
                                            action: dec.action,
                                            toClassId: dec.action === "PROMOTED" ? dec.toClassId || promoToClassId : null,
                                        };
                                    });
                                    const r = await postAdmin({
                                        action: "EXECUTE_PROMOTIONS",
                                        sessionId: data?.selectedSessionId,
                                        decisions,
                                    });
                                    onToast(`Promotions executed: ${r.promotedCount} promoted, ${r.repeatedCount} repeated, ${r.graduatedCount} graduated.`);
                                    onReloadBootstrap();
                                }}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold"
                            >
                                Execute Class Promotions ({promoStudents.length})
                            </button>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] divide-y divide-slate-100 dark:divide-slate-800">
                            {promoStudents.map((st: any) => {
                                const cur = promoDecisions[st.id]?.action || "PROMOTED";
                                return (
                                    <div key={st.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold">{st.lastName}, {st.firstName} ({st.admissionNumber})</span>
                                        <div className="flex gap-1.5">
                                            {(["PROMOTED", "REPEATED", "GRADUATED"] as const).map((act) => (
                                                <button
                                                    key={act}
                                                    type="button"
                                                    onClick={() => setPromoDecisions((prev) => ({ ...prev, [st.id]: { action: act, toClassId: promoToClassId } }))}
                                                    className={`px-2.5 py-1 rounded-lg font-bold ${
                                                        cur === act ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"
                                                    }`}
                                                >
                                                    {act}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (section === "submissions") {
        const list = subsTab === "PENDING" ? subsData?.pending || [] : subsData?.approved || [];
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setSubsTab("PENDING")} className={`px-3.5 py-2 rounded-xl font-bold ${subsTab === "PENDING" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"}`}>
                            Pending Review ({subsData?.pending?.length || 0})
                        </button>
                        <button type="button" onClick={() => setSubsTab("APPROVED")} className={`px-3.5 py-2 rounded-xl font-bold ${subsTab === "APPROVED" ? "bg-primary text-white" : "bg-slate-100 dark:bg-slate-800"}`}>
                            Approved History ({subsData?.approved?.length || 0})
                        </button>
                    </div>
                    <div className="flex gap-2">
                        {selectedSubIds.length > 0 && subsTab === "PENDING" && (
                            <button
                                type="button"
                                onClick={async () => {
                                    const items = list.filter((i) => selectedSubIds.includes(i.id)).map((i) => ({ id: i.id, isMock: i.isMock }));
                                    await postAdmin({ action: "BULK_APPROVE_SUBMISSIONS", items });
                                    setSelectedSubIds([]);
                                    onToast(`Approved ${items.length} score sheet(s).`);
                                    void loadSubmissions();
                                }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                            >
                                Bulk Approve ({selectedSubIds.length})
                            </button>
                        )}
                        <button type="button" onClick={() => void loadSubmissions()} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                            <RefreshCw className={`w-3.5 h-3.5 ${subsLoading ? "animate-spin" : ""}`} />
                        </button>
                    </div>
                </div>

                {subsLoading && !subsData ? (
                    <div className="py-12 flex justify-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" /> Loading Score Submissions...
                    </div>
                ) : list.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                        No {subsTab.toLowerCase()} score submissions found.
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {list.map((s: any) => (
                            <div key={s.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="flex items-center gap-3">
                                    {subsTab === "PENDING" && (
                                        <input
                                            type="checkbox"
                                            checked={selectedSubIds.includes(s.id)}
                                            onChange={(e) =>
                                                setSelectedSubIds((prev) =>
                                                    e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)
                                                )
                                            }
                                        />
                                    )}
                                    <div>
                                        <span className="px-2 py-0.5 rounded bg-secondary/20 text-[10px] font-bold uppercase mr-2">
                                            {s.typeLabel}
                                        </span>
                                        <strong className="text-sm">{s.subject?.name}</strong>
                                        <p className="text-slate-500">
                                            {s.class?.name} {s.classArm?.name || ""} • Teacher: {s.teacherName} •{" "}
                                            {s.term?.name} ({s.session?.name})
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    {subsTab === "PENDING" && (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await uniportSyncEngine.enqueueAndMaybeSync({
                                                    userId: session.user.id,
                                                    role: session.user.role,
                                                    campusId: campusId || null,
                                                    action: "SCORE_SUBMISSION_STATUS",
                                                    label: "Approve score sheet",
                                                    payload: { submissionId: s.id, status: "APPROVED", isMock: s.isMock },
                                                    token: session.token,
                                                });
                                                onToast("Approved.");
                                                void loadSubmissions();
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await uniportSyncEngine.enqueueAndMaybeSync({
                                                userId: session.user.id,
                                                role: session.user.role,
                                                campusId: campusId || null,
                                                action: "SCORE_SUBMISSION_STATUS",
                                                label: "Reopen score sheet to Draft",
                                                payload: { submissionId: s.id, status: "DRAFT", isMock: s.isMock },
                                                token: session.token,
                                            });
                                            onToast("Returned to Draft for teacher editing.");
                                            void loadSubmissions();
                                        }}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" /> Return to Draft
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    if (section === "report_sheets") {
        const rsCls = classes.find((c) => c.id === rsClassId);
        return (
            <div className="space-y-4 text-xs">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-2 flex-wrap">
                        <select value={rsClassId} onChange={(e) => { setRsClassId(e.target.value); setRsArmId("ALL"); }} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <select value={rsArmId} onChange={(e) => setRsArmId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold">
                            <option value="ALL">All Arms</option>
                            {(rsCls?.arms || []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                armNextPreviewAutoSave();
                                onOpenDocument(
                                    {
                                        title: `Batch Report Cards — ${rsCls?.name || "Class"}`,
                                        filename: `${rsCls?.name || "Class"}_Reports.pdf`,
                                        mimeType: "application/pdf",
                                    },
                                    async () => {
                                        const sheetData = await portalFetch<any>(
                                            ENDPOINTS.ADMIN_REPORT_SHEETS_STUDENTS(
                                                rsClassId,
                                                rsArmId === "ALL" ? null : rsArmId,
                                                data?.selectedTermId,
                                                data?.selectedSessionId,
                                                campusId
                                            ),
                                            { token: session.token, campusId }
                                        );
                                        const compiled = (sheetData?.students || []).map((st: any) => ({
                                            ...st,
                                            school: sheetData.school,
                                            term: sheetData.term,
                                            session: sheetData.session,
                                            gradingRules: sheetData.gradingRules,
                                            promotionThreshold: sheetData.promotionThreshold,
                                        }));
                                        return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                                            method: "POST",
                                            token: session.token,
                                            body: JSON.stringify({ reports: compiled, filename: `${rsCls?.name || "Class"}_Reports.pdf` }),
                                        });
                                    }
                                );
                            }}
                            className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <Download className="w-3.5 h-3.5" /> Batch Class PDF
                        </button>
                    </div>
                </div>

                {rsLoading ? (
                    <div className="py-10 flex justify-center"><Loader2 className="w-4 h-4 animate-spin" /></div>
                ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                                <tr>
                                    <th className="p-3">Student</th>
                                    <th className="p-3">Avg %</th>
                                    <th className="p-3">Published</th>
                                    <th className="p-3 text-right">Publish Toggle</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {(rsData?.students || []).map((st: any) => (
                                    <tr key={st.id}>
                                        <td className="p-3 font-bold">
                                            {st.lastName}, {st.firstName} ({st.admissionNumber})
                                        </td>
                                        <td className="p-3">{st.average}%</td>
                                        <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.isPublished ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                                                {st.isPublished ? "PUBLISHED" : "DRAFT"}
                                            </span>
                                        </td>
                                        <td className="p-3 text-right">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await uniportSyncEngine.enqueueAndMaybeSync({
                                                        userId: session.user.id,
                                                        role: session.user.role,
                                                        campusId: campusId || null,
                                                        action: "REPORT_PUBLISH_TOGGLE",
                                                        label: `${st.isPublished ? "Unpublish" : "Publish"} ${st.firstName} report`,
                                                        payload: {
                                                            studentId: st.id,
                                                            termId: data?.selectedTermId,
                                                            sessionId: data?.selectedSessionId,
                                                            isPublished: !st.isPublished,
                                                        },
                                                        token: session.token,
                                                    });
                                                    void loadReportSheets();
                                                }}
                                                className="px-3 py-1 rounded-lg bg-primary text-white font-bold"
                                            >
                                                {st.isPublished ? "Unpublish" : "Publish"}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        );
    }

    if (section === "reports_grading") {
        return (
            <div className="space-y-5 text-xs">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                    <h4 className="text-sm font-black">Report Sheet Masthead & Promotion Policy</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <input placeholder="Report Header Name" value={settingsDraft.reportSchoolName || ""} onChange={(e) => setSettingsDraft({ ...settingsDraft, reportSchoolName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Motto / Slogan" value={settingsDraft.slogan || ""} onChange={(e) => setSettingsDraft({ ...settingsDraft, slogan: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Next Term Begins" value={settingsDraft.nextTermDate || ""} onChange={(e) => setSettingsDraft({ ...settingsDraft, nextTermDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Address" value={settingsDraft.address || ""} onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input placeholder="Telephone" value={settingsDraft.telephone || ""} onChange={(e) => setSettingsDraft({ ...settingsDraft, telephone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input type="number" placeholder="Promotion Threshold %" value={settingsDraft.promotionThreshold ?? 40} onChange={(e) => setSettingsDraft({ ...settingsDraft, promotionThreshold: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <label className="inline-flex items-center gap-2 font-semibold">
                            <input type="checkbox" checked={Boolean(settingsDraft.showRanking)} onChange={(e) => setSettingsDraft({ ...settingsDraft, showRanking: e.target.checked })} />
                            Show Class Ranking
                        </label>
                        <label className="inline-flex items-center gap-2 font-semibold">
                            <input type="checkbox" checked={Boolean(settingsDraft.autoPublish)} onChange={(e) => setSettingsDraft({ ...settingsDraft, autoPublish: e.target.checked })} />
                            Auto-Publish Approved Reports
                        </label>
                        <label className="inline-flex items-center gap-2 font-semibold">
                            <input type="checkbox" checked={Boolean(settingsDraft.principalComments)} onChange={(e) => setSettingsDraft({ ...settingsDraft, principalComments: e.target.checked })} />
                            Include Management Comments
                        </label>
                    </div>
                    <button
                        type="button"
                        onClick={async () => {
                            await uniportSyncEngine.enqueueAndMaybeSync({
                                userId: session.user.id,
                                role: session.user.role,
                                campusId: campusId || null,
                                action: "GRADING_SETTINGS_SAVE",
                                label: "Save Report Settings",
                                payload: settingsDraft,
                                token: session.token,
                            });
                            onToast("Report settings saved.");
                            onReloadBootstrap();
                        }}
                        className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Save className="w-3.5 h-3.5" /> Save Report Policy
                    </button>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black">Grading Systems</h4>
                        <div className="flex gap-2 flex-wrap">
                            <input placeholder="New Scale Name" value={newGsName} onChange={(e) => setNewGsName(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                            <select value={newGsType} onChange={(e) => setNewGsType(e.target.value as any)} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                                <option value="NIGERIAN_STANDARD">Nigerian A-F</option>
                                <option value="WAEC">WAEC A1-F9</option>
                            </select>
                            <button
                                type="button"
                                onClick={async () => {
                                    await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEMS(campusId), {
                                        method: "POST",
                                        token: session.token,
                                        campusId,
                                        body: JSON.stringify({
                                            name: newGsName.trim() || `${newGsType} Scale`,
                                            type: newGsType,
                                            isDefault: true,
                                            campusId,
                                        }),
                                    });
                                    setNewGsName("");
                                    onToast("Grading system created & set as default.");
                                    onReloadBootstrap();
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-primary text-white font-bold"
                            >
                                + Add Preset Scale
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(data?.gradingSystems || []).map((gs: any) => (
                            <div key={gs.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-black">{gs.name} {gs.isDefault ? "(Default)" : ""}</span>
                                    <div className="flex gap-2">
                                        {!gs.isDefault && (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEM_BY_ID(gs.id), {
                                                        method: "PATCH",
                                                        token: session.token,
                                                        campusId,
                                                    });
                                                    onToast("Default grading scale updated.");
                                                    onReloadBootstrap();
                                                }}
                                                className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                            >
                                                Set Default
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await portalFetch(PORTAL_ENDPOINTS.GRADING_SYSTEM_BY_ID(gs.id), {
                                                    method: "DELETE",
                                                    token: session.token,
                                                    campusId,
                                                });
                                                onToast("Grading system deleted.");
                                                onReloadBootstrap();
                                            }}
                                            className="p-1 text-rose-600"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {(gs.rules || []).map((r: any) => (
                                        <span key={r.id} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">
                                            {r.grade} ({r.minScore}-{r.maxScore})
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // section === "comments"
    return (
        <div className="space-y-4 text-xs">
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    await postAdmin({ action: "CREATE_COMMENT_CATEGORY", name: catName, commenterName });
                    setCatName("");
                    setCommenterName("");
                    onToast("Comment category added.");
                    void loadComments();
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap gap-2"
            >
                <input required placeholder="Category (e.g. Principal's Comment)" value={catName} onChange={(e) => setCatName(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                <input placeholder="Signer Name (e.g. Dr. A. Bello)" value={commenterName} onChange={(e) => setCommenterName(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add Signatory
                </button>
            </form>

            {comments.map((cat) => (
                <div key={cat.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                            <h4 className="text-sm font-black">{cat.name}</h4>
                            <p className="text-slate-500">{cat.commenterName || "No signer name set"}</p>
                        </div>
                        <div className="flex gap-2">
                            <label className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                                Upload PNG Signature
                                <input
                                    type="file"
                                    accept="image/png"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        const reader = new FileReader();
                                        reader.onloadend = async () => {
                                            if (typeof reader.result === "string") {
                                                await postAdmin({
                                                    action: "UPLOAD_SIGNATURE",
                                                    categoryId: cat.id,
                                                    signatureBase64: reader.result,
                                                });
                                                onToast("Signature saved.");
                                                void loadComments();
                                            }
                                        };
                                        reader.readAsDataURL(f);
                                    }}
                                />
                            </label>
                            <button
                                type="button"
                                onClick={async () => {
                                    await postAdmin({ action: "TOGGLE_COMMENT_CATEGORY", categoryId: cat.id, isActive: !cat.isActive });
                                    void loadComments();
                                }}
                                className={`px-3 py-1 rounded-lg font-bold ${cat.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 dark:bg-slate-800"}`}
                            >
                                {cat.isActive ? "Active" : "Inactive"}
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    await postAdmin({ action: "DELETE_COMMENT_CATEGORY", categoryId: cat.id });
                                    void loadComments();
                                }}
                                className="p-1 text-rose-600"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input
                            placeholder="Add preset comment template (max 20 words)..."
                            value={tplDrafts[cat.id] || ""}
                            onChange={(e) => setTplDrafts((p) => ({ ...p, [cat.id]: e.target.value }))}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <button
                            type="button"
                            onClick={async () => {
                                if (!tplDrafts[cat.id]?.trim()) return;
                                await postAdmin({
                                    action: "CREATE_COMMENT_TEMPLATE",
                                    categoryId: cat.id,
                                    content: tplDrafts[cat.id],
                                    isActive: true,
                                });
                                setTplDrafts((p) => ({ ...p, [cat.id]: "" }));
                                void loadComments();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold"
                        >
                            + Template
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {(cat.templates || []).map((t: any) => (
                            <span key={t.id} className={`px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 ${t.isActive ? "border-emerald-300 bg-emerald-50 text-emerald-800 font-bold" : "border-slate-200 dark:border-slate-700"}`}>
                                {t.content}
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({ action: "TOGGLE_COMMENT_TEMPLATE", templateId: t.id, categoryId: cat.id, isActive: !t.isActive });
                                        void loadComments();
                                    }}
                                    className="text-[10px] underline"
                                >
                                    {t.isActive ? "Active" : "Use"}
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await postAdmin({ action: "DELETE_COMMENT_TEMPLATE", templateId: t.id });
                                        void loadComments();
                                    }}
                                    className="text-rose-600 font-black"
                                >
                                    ×
                                </button>
                            </span>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

