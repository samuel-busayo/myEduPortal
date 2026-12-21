"use client";

import { useEffect, useState } from "react";
import { CalendarCheck2, CalendarClock, CheckCircle2, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { NON_TEACHING_BLOCK_LABELS, type NonTeachingBlock, type NonTeachingBlockType } from "@/lib/curriculum/constants";
import type { ComputedTermSchedule } from "@/lib/curriculum/calendar";

interface TermCalendarPanelProps {
    termName: string;
    termId: string | null;
    termStartDate?: string | null;
    existingCalendar: any | null;
    schedule: ComputedTermSchedule | null;
    canEditCalendar: boolean;
    campusId?: string;
    onSaved: () => void;
    onToast: (msg: string) => void;
}

export function TermCalendarPanel({
    termName,
    termId,
    termStartDate,
    existingCalendar,
    schedule,
    canEditCalendar,
    campusId,
    onSaved,
    onToast,
}: TermCalendarPanelProps) {
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [resumptionDate, setResumptionDate] = useState("");
    const [officialWeekOneStartDate, setOfficialWeekOneStartDate] = useState("");
    const [weekOneVerified, setWeekOneVerified] = useState(false);
    const [plannedTeachingWeeks, setPlannedTeachingWeeks] = useState(12);
    const [scheduleAdjustedReason, setScheduleAdjustedReason] = useState("");
    const [blocks, setBlocks] = useState<NonTeachingBlock[]>([]);

    useEffect(() => {
        const defaultStart = (existingCalendar?.resumptionDate || termStartDate || new Date().toISOString()).slice(0, 10);
        setResumptionDate(defaultStart);
        setOfficialWeekOneStartDate(
            existingCalendar?.officialWeekOneStartDate
                ? String(existingCalendar.officialWeekOneStartDate).slice(0, 10)
                : defaultStart
        );
        setWeekOneVerified(Boolean(existingCalendar?.weekOneVerified));
        setPlannedTeachingWeeks(Number(existingCalendar?.plannedTeachingWeeks || schedule?.plannedTeachingWeeks || 12));
        setScheduleAdjustedReason(existingCalendar?.scheduleAdjustedReason || "");
        setBlocks(Array.isArray(schedule?.nonTeachingBlocks) ? schedule.nonTeachingBlocks : []);
    }, [existingCalendar, schedule, termStartDate, termId]);

    const addBlock = () => {
        const base = officialWeekOneStartDate || resumptionDate || new Date().toISOString().slice(0, 10);
        setBlocks((prev) => [
            ...prev,
            { startDate: base, endDate: base, label: "Mid-Term Break", type: "MIDTERM_BREAK" },
        ]);
    };

    const handleSave = async (verifyNow?: boolean) => {
        if (!termId) return;
        setSaving(true);
        try {
            const nextVerified = verifyNow !== undefined ? verifyNow : weekOneVerified;
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "SAVE_CALENDAR",
                    campusId,
                    termId,
                    resumptionDate,
                    officialWeekOneStartDate: officialWeekOneStartDate || resumptionDate,
                    weekOneVerified: nextVerified,
                    plannedTeachingWeeks,
                    nonTeachingBlocks: blocks,
                    scheduleAdjustedReason,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Failed to save term calendar.");
            onToast(
                nextVerified
                    ? "Official Week 1 commencement verified and teaching calendar updated."
                    : "Provisional academic calendar saved."
            );
            setEditing(false);
            onSaved();
        } catch (err: any) {
            onToast(err?.message || "Failed to save term calendar.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            schedule?.weekOneVerified
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                    >
                        {schedule?.weekOneVerified ? (
                            <CalendarCheck2 className="w-5 h-5" />
                        ) : (
                            <CalendarClock className="w-5 h-5" />
                        )}
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-black text-slate-900">
                                Academic Calendar &amp; Official Week 1 — {termName || "Active Term"}
                            </h3>
                            {schedule?.weekOneVerified ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3" /> Week {schedule.currentVerifiedWeekNumber ?? "1"} Verified
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    <ShieldAlert className="w-3 h-3" /> Provisional — Overdue Alerts Suppressed
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Resumption: <span className="font-semibold text-slate-700">{schedule?.resumptionDate || resumptionDate}</span> ·
                            Official Week 1 Start:{" "}
                            <span className="font-semibold text-slate-700">
                                {schedule?.weekOneVerified ? schedule.effectiveAnchorDate : `${schedule?.effectiveAnchorDate || officialWeekOneStartDate} (unconfirmed)`}
                            </span>{" "}
                            · {schedule?.plannedTeachingWeeks ?? plannedTeachingWeeks} teaching weeks
                            {schedule && schedule.nonTeachingBlocks.length > 0
                                ? ` · ${schedule.nonTeachingBlocks.length} holiday/break block(s)`
                                : ""}
                        </p>
                    </div>
                </div>

                {canEditCalendar && termId && (
                    <div className="flex flex-wrap items-center gap-2">
                        {!schedule?.weekOneVerified && (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleSave(true)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Confirm Official Week 1
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setEditing((v) => !v)}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
                        >
                            {editing ? "Close Editor" : "Configure Calendar & Holidays"}
                        </button>
                    </div>
                )}
            </div>

            {editing && canEditCalendar && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">School Resumption Date</span>
                            <input
                                type="date"
                                value={resumptionDate}
                                onChange={(e) => setResumptionDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200"
                            />
                        </label>
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Official Week 1 Start Date</span>
                            <input
                                type="date"
                                value={officialWeekOneStartDate}
                                onChange={(e) => setOfficialWeekOneStartDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200"
                            />
                        </label>
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Planned Teaching Weeks</span>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={plannedTeachingWeeks}
                                onChange={(e) => setPlannedTeachingWeeks(Number(e.target.value || 12))}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200"
                            />
                        </label>
                        <label className="flex items-center gap-2 pt-5 font-bold text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={weekOneVerified}
                                onChange={(e) => setWeekOneVerified(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-primary"
                            />
                            Official Teaching Verified
                        </label>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                                Public Holidays, Mid-Term Breaks &amp; Exam Periods
                            </span>
                            <button
                                type="button"
                                onClick={addBlock}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1"
                            >
                                <Plus className="w-3 h-3" /> Add Block
                            </button>
                        </div>
                        {blocks.length === 0 ? (
                            <p className="text-xs text-slate-400">No non-teaching blocks configured yet.</p>
                        ) : (
                            <div className="space-y-2">
                                {blocks.map((blk, i) => (
                                    <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs bg-slate-50 p-2 rounded-xl border border-slate-200/70">
                                        <select
                                            value={blk.type}
                                            onChange={(e) => {
                                                const v = e.target.value as NonTeachingBlockType;
                                                setBlocks((prev) => prev.map((b, idx) => (idx === i ? { ...b, type: v } : b)));
                                            }}
                                            className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                                        >
                                            {Object.entries(NON_TEACHING_BLOCK_LABELS).map(([k, label]) => (
                                                <option key={k} value={k}>{label}</option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            value={blk.label}
                                            placeholder="Holiday or event name"
                                            onChange={(e) =>
                                                setBlocks((prev) => prev.map((b, idx) => (idx === i ? { ...b, label: e.target.value } : b)))
                                            }
                                            className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                                        />
                                        <input
                                            type="date"
                                            value={blk.startDate}
                                            onChange={(e) =>
                                                setBlocks((prev) => prev.map((b, idx) => (idx === i ? { ...b, startDate: e.target.value } : b)))
                                            }
                                            className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                                        />
                                        <input
                                            type="date"
                                            value={blk.endDate}
                                            onChange={(e) =>
                                                setBlocks((prev) => prev.map((b, idx) => (idx === i ? { ...b, endDate: e.target.value } : b)))
                                            }
                                            className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setBlocks((prev) => prev.filter((_, idx) => idx !== i))}
                                            className="sm:col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 justify-self-end"
                                            title="Remove block"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <input
                            type="text"
                            value={scheduleAdjustedReason}
                            onChange={(e) => setScheduleAdjustedReason(e.target.value)}
                            placeholder="Optional note explaining resumption/schedule adjustment..."
                            className="flex-1 min-w-[240px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSave()}
                            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50"
                        >
                            {saving ? "Saving Calendar..." : "Save Term Calendar"}
                        </button>
                    </div>
                </div>
            )}

            {schedule && schedule.weeks.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 pt-1">
                    {schedule.weeks.map((wk) => (
                        <div
                            key={wk.weekNumber}
                            className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] ${
                                wk.isCurrentWeek
                                    ? "bg-primary/5 border-primary text-primary font-bold"
                                    : wk.overlapsNonTeachingBlocks.length > 0
                                      ? "bg-amber-50 border-amber-200 text-amber-800"
                                      : "bg-slate-50 border-slate-200 text-slate-600"
                            }`}
                        >
                            <div className="font-bold">Week {wk.weekNumber}</div>
                            <div className="text-[10px] opacity-80">
                                {wk.effectiveStartDate.slice(5)} – {wk.effectiveEndDate.slice(5)}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

