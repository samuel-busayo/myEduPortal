import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BookOpenCheck,
    CalendarCheck2,
    CheckCircle2,
    CloudOff,
    RefreshCw,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { getRoleVaultScope } from "../../lib/backgroundSyncService";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchWithVault,
} from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "../../lib/portalQueryStore";
import { PortalHeroHeader } from "./PortalHeroHeader";
import { OfflineColdNotice, SectionSkeleton } from "./SectionSkeleton";

const STAKEHOLDER_BADGE: Record<string, string> = {
    Planned:
        "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    "Currently Being Taught":
        "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
    Completed:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    Rescheduled:
        "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
};

interface InAppStakeholderCurriculumViewProps {
    session: PortalSessionState;
    audience: "STUDENT" | "PARENT";
    selectedChildId?: string;
    isOnline?: boolean;
}

export function InAppStakeholderCurriculumView({
    session,
    audience,
    selectedChildId,
    isOnline = true,
}: InAppStakeholderCurriculumViewProps) {
    const roleScope = useMemo(() => getRoleVaultScope(session), [session]);
    const vaultKey =
        audience === "PARENT"
            ? `curriculum:${selectedChildId || "default"}`
            : "curriculum";

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [isStale, setIsStale] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");
    const [subjectFilter, setSubjectFilter] = useState("ALL");

    const buildUrl = useCallback(() => {
        if (audience === "PARENT") {
            return PORTAL_ENDPOINTS.PARENT_CURRICULUM({
                childId: selectedChildId,
                sessionId: sessionId || undefined,
                termId: termId || undefined,
            });
        }
        return PORTAL_ENDPOINTS.STUDENT_CURRICULUM({
            campusId: session.activeCampusId || undefined,
            sessionId: sessionId || undefined,
            termId: termId || undefined,
        });
    }, [audience, selectedChildId, session.activeCampusId, sessionId, termId]);

    const loadSyllabus = useCallback(
        async (forceRefresh = false) => {
            try {
                if (!data) setLoading(true);
                setError(null);
                const url = buildUrl();
                if (forceRefresh && isOnline) {
                    const fresh = await portalFetch<any>(url, { token: session.token });
                    if (fresh) {
                        setData(fresh);
                        if (!sessionId && fresh.activeSessionId)
                            setSessionId(fresh.activeSessionId);
                        if (!termId && fresh.activeTermId) setTermId(fresh.activeTermId);
                        setIsStale(false);
                        await persistPortalSnapshot(roleScope, vaultKey, fresh);
                    }
                    return;
                }
                const res = await portalFetchWithVault<any>(
                    roleScope,
                    vaultKey,
                    url,
                    { token: session.token },
                    (fresh) => {
                        setData(fresh);
                        if (!sessionId && fresh.activeSessionId)
                            setSessionId(fresh.activeSessionId);
                        if (!termId && fresh.activeTermId) setTermId(fresh.activeTermId);
                        setIsStale(false);
                    }
                );
                if (res.data) {
                    setData(res.data);
                    if (!sessionId && res.data.activeSessionId)
                        setSessionId(res.data.activeSessionId);
                    if (!termId && res.data.activeTermId) setTermId(res.data.activeTermId);
                    setIsStale(res.source !== "network");
                }
            } catch (err: any) {
                setError(err?.message || "Failed to load syllabus");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [buildUrl, roleScope, session.token, vaultKey]
    );

    useEffect(() => {
        setSubjectFilter("ALL");
        void loadSyllabus();
    }, [loadSyllabus]);

    useEffect(() => {
        const u1 = subscribeVaultKey<any>(roleScope, vaultKey, (entry) => {
            if (entry?.data) {
                setData(entry.data);
                setIsStale(false);
            }
        });
        const u2 = subscribeVaultReconcile(() => {
            void loadSyllabus(true);
        });
        return () => {
            u1();
            u2();
        };
    }, [loadSyllabus, roleScope, vaultKey]);

    if (loading && !data) {
        return <SectionSkeleton variant="cards" label="Loading Approved Syllabus" />;
    }

    if (!data && error) {
        return (
            <OfflineColdNotice
                title="Curriculum & Syllabus Offline"
                onRetry={() => void loadSyllabus(true)}
                isOnline={isOnline}
            />
        );
    }

    const sessions: any[] = data?.sessions || [];
    const currentSess =
        sessions.find((s) => s.id === (sessionId || data?.activeSessionId)) ||
        sessions[0] ||
        null;
    const terms: any[] = currentSess?.terms || [];
    const schemes: any[] = data?.schemes || [];
    const visibleSchemes =
        subjectFilter === "ALL"
            ? schemes
            : schemes.filter((s) => s.subjectId === subjectFilter);

    const ownerSubtitle =
        audience === "PARENT" && data?.activeChild
            ? `${data.activeChild.name} • ${data.activeChild.className}${
                  data.activeChild.classArmName ? ` ${data.activeChild.classArmName}` : ""
              } (${data.activeChild.campusName})`
            : data?.student
              ? `${data.student.name} • ${data.student.className}${
                    data.student.classArmName ? ` ${data.student.classArmName}` : ""
                }`
              : "Published weekly learning plan and objectives";

    return (
        <div className="space-y-5 pb-10">
            <PortalHeroHeader
                badge="Approved Term Syllabus"
                badgeIcon={<BookOpenCheck className="w-3.5 h-3.5" />}
                title="Curriculum & Weekly Learning Plan"
                subtitle={ownerSubtitle}
                metaPills={
                    <>
                        {data?.schedule?.weekOneVerified && (
                            <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                                <CalendarCheck2 className="w-3.5 h-3.5" /> Current Week:{" "}
                                {data.schedule.currentVerifiedWeekNumber ?? 1}
                            </span>
                        )}
                        {(!isOnline || isStale) && (
                            <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                                <CloudOff className="w-3.5 h-3.5" /> Offline Cache Active
                            </span>
                        )}
                    </>
                }
                actions={
                    <button
                        type="button"
                        onClick={() => void loadSyllabus(true)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Sync
                    </button>
                }
            >
                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <select
                        value={sessionId || data?.activeSessionId || ""}
                        onChange={(e) => {
                            setSessionId(e.target.value);
                            setTermId("");
                        }}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-bold"
                    >
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={termId || data?.activeTermId || ""}
                        onChange={(e) => setTermId(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-bold"
                    >
                        {terms.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={subjectFilter}
                        onChange={(e) => setSubjectFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-bold"
                    >
                        <option value="ALL">All Published Subjects ({schemes.length})</option>
                        {schemes.map((sch) => (
                            <option key={sch.schemeId} value={sch.subjectId}>
                                {sch.subjectName}
                            </option>
                        ))}
                    </select>
                </div>
            </PortalHeroHeader>

            {visibleSchemes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-10 text-center space-y-2 text-xs">
                    <BookOpenCheck className="w-9 h-9 mx-auto text-slate-400" />
                    <div className="text-sm font-black">No Syllabus Published Yet</div>
                    <p className="text-slate-500 max-w-md mx-auto">
                        Published weekly syllabus topics for your class will appear here automatically once approved and released by school academics.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {visibleSchemes.map((sch) => {
                        const completed = (sch.weeks || []).filter(
                            (w: any) => w.deliveryLabel === "Completed"
                        ).length;
                        return (
                            <div
                                key={sch.schemeId}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden text-xs"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50">
                                    <div>
                                        <h3 className="text-sm font-black">{sch.subjectName}</h3>
                                        <p className="text-[11px] text-slate-500">
                                            {sch.className} • {sch.termName} ({sch.sessionName}) • v
                                            {sch.currentVersion}
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 className="w-3 h-3" /> {completed}/
                                        {(sch.weeks || []).length} Completed
                                    </span>
                                </div>

                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {(sch.weeks || []).map((wk: any) => (
                                        <div key={wk.weekNumber} className="px-5 py-3.5 space-y-1.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded-lg bg-slate-900 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-black text-white">
                                                        Week {wk.weekNumber}
                                                    </span>
                                                    {wk.effectiveStartDate && (
                                                        <span className="text-[11px] font-semibold text-slate-500">
                                                            {wk.effectiveStartDate}
                                                            {wk.effectiveEndDate
                                                                ? ` to ${wk.effectiveEndDate}`
                                                                : ""}
                                                        </span>
                                                    )}
                                                </div>
                                                <span
                                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                                        STAKEHOLDER_BADGE[wk.deliveryLabel] ||
                                                        STAKEHOLDER_BADGE.Planned
                                                    }`}
                                                >
                                                    {wk.deliveryLabel}
                                                </span>
                                            </div>
                                            <div className="text-sm font-black">{wk.topic}</div>
                                            {wk.subtopic && (
                                                <div className="text-slate-600 dark:text-slate-300">
                                                    Focus: {wk.subtopic}
                                                </div>
                                            )}
                                            {Array.isArray(wk.learningObjectives) &&
                                                wk.learningObjectives.length > 0 && (
                                                    <ul className="list-disc pl-5 text-slate-500 dark:text-slate-400 space-y-0.5">
                                                        {wk.learningObjectives.map(
                                                            (obj: string, i: number) => (
                                                                <li key={i}>{obj}</li>
                                                            )
                                                        )}
                                                    </ul>
                                                )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
