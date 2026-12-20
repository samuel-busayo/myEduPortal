"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    BarChart3,
    Camera,
    CheckCircle2,
    Clock,
    Cpu,
    GraduationCap,
    Loader2,
    Lock,
    Save,
    ShieldCheck,
} from "lucide-react";
import { saveParentConsentAction } from "@/app/actions/parent-consents";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface WardConsentHistoryItem {
    id: string;
    actorName: string;
    actorRole: string;
    consentCoreProcessing: boolean;
    consentMediaPublicity: boolean;
    consentThirdPartyEdtech: boolean;
    consentAcademicAnalytics: boolean;
    method: string;
    createdAt: string;
}

export interface WardConsentItem {
    studentId: string;
    fullName: string;
    admissionNumber: string;
    className: string;
    schoolId: string;
    campusName: string;
    consentCoreProcessing: boolean;
    consentMediaPublicity: boolean;
    consentThirdPartyEdtech: boolean;
    consentAcademicAnalytics: boolean;
    consentUpdatedAt: string | null;
    consentMethod: string;
    history: WardConsentHistoryItem[];
}

export function ParentConsentsClient({
    initialWards,
    initialStudentId,
}: {
    initialWards: WardConsentItem[];
    initialStudentId?: string;
}) {
    const [wards, setWards] = useState<WardConsentItem[]>(initialWards);
    const defaultId =
        (initialStudentId &&
            initialWards.find((w) => w.studentId === initialStudentId)?.studentId) ||
        initialWards[0]?.studentId ||
        "";
    const [selectedId, setSelectedId] = useState<string>(defaultId);
    const [isPending, startTransition] = useTransition();

    const activeWard = wards.find((w) => w.studentId === selectedId) || wards[0] || null;

    const [draft, setDraft] = useState(() => ({
        consentCoreProcessing: activeWard?.consentCoreProcessing ?? true,
        consentAcademicAnalytics: activeWard?.consentAcademicAnalytics ?? true,
        consentMediaPublicity: activeWard?.consentMediaPublicity ?? false,
        consentThirdPartyEdtech: activeWard?.consentThirdPartyEdtech ?? false,
    }));

    const selectWard = (ward: WardConsentItem) => {
        setSelectedId(ward.studentId);
        setDraft({
            consentCoreProcessing: ward.consentCoreProcessing,
            consentAcademicAnalytics: ward.consentAcademicAnalytics,
            consentMediaPublicity: ward.consentMediaPublicity,
            consentThirdPartyEdtech: ward.consentThirdPartyEdtech,
        });
    };

    const handleSave = () => {
        if (!activeWard) return;
        startTransition(async () => {
            const res = await saveParentConsentAction({
                studentId: activeWard.studentId,
                ...draft,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            setWards((prev) =>
                prev.map((w) =>
                    w.studentId === activeWard.studentId
                        ? {
                              ...w,
                              consentCoreProcessing: res.consent.consentCoreProcessing,
                              consentAcademicAnalytics: res.consent.consentAcademicAnalytics,
                              consentMediaPublicity: res.consent.consentMediaPublicity,
                              consentThirdPartyEdtech: res.consent.consentThirdPartyEdtech,
                              consentUpdatedAt:
                                  res.consent.consentUpdatedAt?.toString() ||
                                  new Date().toISOString(),
                              consentMethod: res.consent.consentMethod || "PARENT_PORTAL",
                              history: [res.event, ...w.history].slice(0, 15),
                          }
                        : w
                )
            );
            toast.success(`NDPA Section 31 preferences saved for ${activeWard.fullName}.`);
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <PortalHeroHeader
                badge="NDPA Section 31 Child Privacy"
                badgeIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                title="Parental Privacy & Consent Controls"
                subtitle="Review and manage how your child's educational, analytical, media, and external EdTech data is processed across linked campuses. Every change is time-stamped in an immutable compliance ledger."
            />

            {wards.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    No active student profiles are currently linked to your parent account.
                </div>
            ) : (
                <>
                    {/* Cross-campus Ward Switcher */}
                    <div className="flex flex-wrap gap-2">
                        {wards.map((w) => {
                            const active = activeWard?.studentId === w.studentId;
                            return (
                                <button
                                    key={w.studentId}
                                    type="button"
                                    onClick={() => selectWard(w)}
                                    className={cn(
                                        "rounded-2xl border px-4 py-2.5 text-left transition-all",
                                        active
                                            ? "border-primary bg-primary text-white shadow-md"
                                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                                    )}
                                >
                                    <p className="text-xs font-black">{w.fullName}</p>
                                    <p
                                        className={cn(
                                            "text-[10px] font-semibold mt-0.5",
                                            active ? "text-white/80" : "text-slate-400"
                                        )}
                                    >
                                        {w.className} • {w.campusName}
                                    </p>
                                </button>
                            );
                        })}
                    </div>

                    {activeWard && (
                        <div className="grid gap-6 lg:grid-cols-3">
                            <div className="lg:col-span-2 space-y-4">
                                {/* Consent Toggles */}
                                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                                        <div>
                                            <h2 className="text-base font-black text-slate-900">
                                                {activeWard.fullName}
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                Admission ID: {activeWard.admissionNumber} •{" "}
                                                {activeWard.campusName}
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800">
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            Verifiable Record Active
                                        </span>
                                    </div>

                                    {[
                                        {
                                            key: "consentCoreProcessing" as const,
                                            icon: GraduationCap,
                                            title: "Core Educational & Statutory Records",
                                            desc: "Required for enrollment, class attendance, exam grading, CBT delivery, report sheets, and emergency safeguarding.",
                                            requiredNotice:
                                                "Required for enrolled students (contact school management to withdraw & offboard).",
                                            checked: draft.consentCoreProcessing,
                                        },
                                        {
                                            key: "consentAcademicAnalytics" as const,
                                            icon: BarChart3,
                                            title: "Academic Diagnostics & Progress Insights",
                                            desc: "Enables subject trend analysis, strength/weakness breakdowns, and parent/teacher performance dashboards.",
                                            checked: draft.consentAcademicAnalytics,
                                        },
                                        {
                                            key: "consentMediaPublicity" as const,
                                            icon: Camera,
                                            title: "School Media, Newsletter & Publicity",
                                            desc: "Allows optional inclusion of student photographs or achievements in official school newsletters, yearbooks, or approved showcase galleries.",
                                            checked: draft.consentMediaPublicity,
                                        },
                                        {
                                            key: "consentThirdPartyEdtech" as const,
                                            icon: Cpu,
                                            title: "Approved Third-Party EdTech Tools",
                                            desc: "Permits sharing limited student roster identifiers with vetting-approved partner learning platforms outside the core portal.",
                                            checked: draft.consentThirdPartyEdtech,
                                        },
                                    ].map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <div
                                                key={item.key}
                                                className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                                                        <Icon className="h-5 w-5" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-900">
                                                            {item.title}
                                                        </p>
                                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                                            {item.desc}
                                                        </p>
                                                        {item.requiredNotice && (
                                                            <p className="text-[11px] font-semibold text-slate-500 mt-1.5 inline-flex items-center gap-1">
                                                                <Lock className="h-3 w-3" />
                                                                {item.requiredNotice}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                                                    <input
                                                        type="checkbox"
                                                        className="sr-only peer"
                                                        checked={item.checked}
                                                        onChange={(e) =>
                                                            setDraft((prev) => ({
                                                                ...prev,
                                                                [item.key]: e.target.checked,
                                                            }))
                                                        }
                                                    />
                                                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                                                </label>
                                            </div>
                                        );
                                    })}

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                        <p className="text-xs text-slate-500">
                                            Last verified:{" "}
                                            <strong>
                                                {activeWard.consentUpdatedAt
                                                    ? new Date(
                                                          activeWard.consentUpdatedAt
                                                      ).toLocaleString()
                                                    : "On enrollment"}
                                            </strong>{" "}
                                            ({activeWard.consentMethod})
                                        </p>
                                        <Button
                                            type="button"
                                            onClick={handleSave}
                                            disabled={isPending}
                                            className="rounded-xl font-black px-6"
                                        >
                                            {isPending ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                    Recording...
                                                </>
                                            ) : (
                                                <>
                                                    <Save className="h-4 w-4 mr-2" />
                                                    Save Privacy Preferences
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Consent History Timeline */}
                            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                                    <Clock className="h-4 w-4 text-slate-500" />
                                    <h3 className="text-sm font-black text-slate-900">
                                        Consent Verification History
                                    </h3>
                                </div>

                                {activeWard.history.length === 0 ? (
                                    <p className="text-xs text-slate-500 leading-relaxed">
                                        Recorded via initial admission attestation. Any updates you
                                        save appear here permanently with timestamp and actor attribution.
                                    </p>
                                ) : (
                                    <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                                        {activeWard.history.map((ev) => (
                                            <div
                                                key={ev.id}
                                                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-slate-800">
                                                        {ev.actorName}
                                                    </span>
                                                    <span className="text-[10px] font-bold uppercase text-slate-500">
                                                        {ev.method}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-500">
                                                    {new Date(ev.createdAt).toLocaleString()}
                                                </p>
                                                <div className="flex flex-wrap gap-1 pt-1">
                                                    <span className="px-2 py-0.5 rounded-md bg-white border text-[10px] font-semibold">
                                                        Core: {ev.consentCoreProcessing ? "Yes" : "No"}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-md bg-white border text-[10px] font-semibold">
                                                        Analytics:{" "}
                                                        {ev.consentAcademicAnalytics ? "Yes" : "No"}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-md bg-white border text-[10px] font-semibold">
                                                        Media: {ev.consentMediaPublicity ? "Yes" : "No"}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-md bg-white border text-[10px] font-semibold">
                                                        EdTech:{" "}
                                                        {ev.consentThirdPartyEdtech ? "Yes" : "No"}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

