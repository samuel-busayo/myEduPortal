"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BookOpenCheck,
    CalendarCheck2,
    CheckCircle2,
    Loader2,
    RefreshCw,
    User,
} from "lucide-react";
import { STAKEHOLDER_DELIVERY_BADGE } from "@/lib/curriculum/constants";

interface StakeholderCurriculumViewProps {
    audience: "STUDENT" | "PARENT";
    initialData?: any;
}

export function StakeholderCurriculumView({
    audience,
    initialData,
}: StakeholderCurriculumViewProps) {
    const [data, setData] = useState<any>(initialData || null);
    const [childId, setChildId] = useState<string>(initialData?.activeChild?.id || "");
    const [sessionId, setSessionId] = useState<string>(
        initialData?.activeSessionId || ""
    );
    const [termId, setTermId] = useState<string>(initialData?.activeTermId || "");
    const [selectedSubjectId, setSelectedSubjectId] = useState<string>("ALL");
    const [loading, setLoading] = useState<boolean>(!initialData);
    const [error, setError] = useState<string | null>(null);

    const endpoint =
        audience === "PARENT"
            ? "/api/portal/parent/curriculum"
            : "/api/portal/student/curriculum";

    const loadCurriculum = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const qs = new URLSearchParams();
            if (audience === "PARENT" && childId) qs.set("childId", childId);
            if (sessionId) qs.set("sessionId", sessionId);
            if (termId) qs.set("termId", termId);

            const res = await fetch(`${endpoint}?${qs.toString()}`, {
                cache: "no-store",
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Unable to load published syllabus");
            setData(json);
            if (audience === "PARENT" && !childId && json.activeChild?.id) {
                setChildId(json.activeChild.id);
            }
            if (!sessionId && json.activeSessionId) setSessionId(json.activeSessionId);
            if (!termId && json.activeTermId) setTermId(json.activeTermId);
        } catch (err: any) {
            setError(err?.message || "Failed to load curriculum syllabus.");
        } finally {
            setLoading(false);
        }
    }, [audience, endpoint, childId, sessionId, termId]);

    useEffect(() => {
        loadCurriculum();
    }, [loadCurriculum]);

    const sessions: any[] = data?.sessions || [];
    const currentSession =
        sessions.find((s) => s.id === (sessionId || data?.activeSessionId)) ||
        sessions[0] ||
        null;
    const terms: any[] = currentSession?.terms || [];
    const schemes: any[] = data?.schemes || [];

    const filteredSchemes = useMemo(() => {
        if (selectedSubjectId === "ALL") return schemes;
        return schemes.filter((s) => s.subjectId === selectedSubjectId);
    }, [schemes, selectedSubjectId]);

    const headerOwner =
        audience === "PARENT"
            ? data?.activeChild
                ? `${data.activeChild.name} • ${data.activeChild.className}${
                      data.activeChild.classArmName ? ` ${data.activeChild.classArmName}` : ""
                  } (${data.activeChild.campusName})`
                : "Parent Learning Plan"
            : data?.student
              ? `${data.student.name} • ${data.student.className}${
                    data.student.classArmName ? ` ${data.student.classArmName}` : ""
                }`
              : "Student Syllabus";

    return (
        <div className="space-y-6 pb-10">
            {/* Header Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        <BookOpenCheck className="h-3.5 w-3.5" /> Approved Term Syllabus
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                        Curriculum &amp; Weekly Learning Plan
                    </h1>
                    <p className="text-xs font-semibold text-slate-500">{headerOwner}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {data?.schedule?.weekOneVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                            <CalendarCheck2 className="h-3.5 w-3.5" /> Current Week:{" "}
                            {data.schedule.currentVerifiedWeekNumber ?? 1}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={loadCurriculum}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Parent Multi-Ward Switcher */}
            {audience === "PARENT" && (data?.children || []).length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                    {(data.children || []).map((ward: any) => {
                        const active = ward.id === (childId || data?.activeChild?.id);
                        return (
                            <button
                                key={ward.id}
                                type="button"
                                onClick={() => {
                                    setChildId(ward.id);
                                    setSessionId("");
                                    setTermId("");
                                    setSelectedSubjectId("ALL");
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                                    active
                                        ? "border-slate-900 bg-slate-900 text-white"
                                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                            >
                                <User className="h-3.5 w-3.5" />
                                {ward.firstName} {ward.lastName} ({ward.className})
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Session, Term & Subject Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <select
                    value={sessionId || ""}
                    onChange={(e) => {
                        setSessionId(e.target.value);
                        setTermId("");
                        setSelectedSubjectId("ALL");
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                    {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                            {s.name}
                        </option>
                    ))}
                </select>

                <select
                    value={termId || ""}
                    onChange={(e) => {
                        setTermId(e.target.value);
                        setSelectedSubjectId("ALL");
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                    {terms.map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.name}
                        </option>
                    ))}
                </select>

                <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                    <option value="ALL">All Published Subjects ({schemes.length})</option>
                    {schemes.map((sch) => (
                        <option key={sch.schemeId} value={sch.subjectId}>
                            {sch.subjectName}
                        </option>
                    ))}
                </select>
            </div>

            {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs font-bold text-rose-700">
                    {error}
                </div>
            )}

            {loading && !data ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 gap-3">
                    <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                    <span className="text-xs font-bold text-slate-500">
                        Loading approved syllabus...
                    </span>
                </div>
            ) : filteredSchemes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2 shadow-sm">
                    <BookOpenCheck className="mx-auto h-10 w-10 text-slate-300" />
                    <div className="text-sm font-black text-slate-800">
                        No syllabus published for this term yet
                    </div>
                    <p className="text-xs font-medium text-slate-500 max-w-md mx-auto">
                        Once your school approves and publishes a subject Scheme of Work for this term, weekly learning topics and objectives will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {filteredSchemes.map((sch) => {
                        const completedCount = (sch.weeks || []).filter(
                            (w: any) => w.deliveryLabel === "Completed"
                        ).length;
                        return (
                            <div
                                key={sch.schemeId}
                                className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                                    <div>
                                        <h2 className="text-base font-black text-slate-900">
                                            {sch.subjectName}
                                        </h2>
                                        <p className="text-xs font-semibold text-slate-500">
                                            {sch.className} • {sch.termName} ({sch.sessionName}) • Plan v
                                            {sch.currentVersion}
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        {completedCount}/{(sch.weeks || []).length} topics completed
                                    </span>
                                </div>

                                <div className="divide-y divide-slate-100">
                                    {(sch.weeks || []).map((wk: any) => {
                                        const badgeCls =
                                            STAKEHOLDER_DELIVERY_BADGE[
                                                wk.deliveryLabel as keyof typeof STAKEHOLDER_DELIVERY_BADGE
                                            ] || STAKEHOLDER_DELIVERY_BADGE.Planned;
                                        return (
                                            <div key={wk.weekNumber} className="px-5 py-4 space-y-2">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-[11px] font-black text-white">
                                                            Week {wk.weekNumber}
                                                        </span>
                                                        {wk.effectiveStartDate && (
                                                            <span className="text-xs font-semibold text-slate-500">
                                                                {wk.effectiveStartDate}
                                                                {wk.effectiveEndDate
                                                                    ? ` to ${wk.effectiveEndDate}`
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span
                                                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeCls}`}
                                                    >
                                                        {wk.deliveryLabel}
                                                    </span>
                                                </div>

                                                <div className="text-sm font-black text-slate-900">
                                                    {wk.topic}
                                                </div>
                                                {wk.subtopic && (
                                                    <div className="text-xs font-semibold text-slate-600">
                                                        Focus: {wk.subtopic}
                                                    </div>
                                                )}
                                                {Array.isArray(wk.learningObjectives) &&
                                                    wk.learningObjectives.length > 0 && (
                                                        <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5 pt-1">
                                                            {wk.learningObjectives.map(
                                                                (obj: string, idx: number) => (
                                                                    <li key={idx}>{obj}</li>
                                                                )
                                                            )}
                                                        </ul>
                                                    )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
