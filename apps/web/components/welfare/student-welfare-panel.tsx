"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
    saveStudentHealthRecordAction,
    addStudentDisciplinaryNoteAction,
    removeStudentDisciplinaryNoteAction,
} from "@/app/actions/welfare";
import type {
    SerializedDisciplinaryNote,
    SerializedHealthRecord,
    StudentWelfarePayload,
} from "@/lib/welfare-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    AlertTriangle,
    HeartPulse,
    Lock,
    Plus,
    ShieldAlert,
    Trash2,
    Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CATEGORIES = [
    { value: "BEHAVIOUR", label: "Behaviour" },
    { value: "ATTENDANCE", label: "Attendance" },
    { value: "ACADEMIC_INTEGRITY", label: "Academic Integrity" },
    { value: "COMMENDATION", label: "Commendation" },
    { value: "OTHER", label: "Other" },
];

const SEVERITIES = [
    { value: "LOW", label: "Low" },
    { value: "MODERATE", label: "Moderate" },
    { value: "HIGH", label: "High" },
    { value: "CRITICAL", label: "Critical" },
];

function severityBadgeClass(severity: string) {
    switch (severity) {
        case "CRITICAL":
            return "bg-rose-100 text-rose-800 border-rose-300";
        case "HIGH":
            return "bg-orange-100 text-orange-800 border-orange-300";
        case "MODERATE":
            return "bg-amber-100 text-amber-800 border-amber-300";
        default:
            return "bg-slate-100 text-slate-700 border-slate-200";
    }
}

export function StudentWelfareLockedBanner({ reason }: { reason?: string }) {
    return (
        <div className="bg-white border border-slate-200 border-t-4 border-t-amber-500 rounded-2xl p-6 shadow-xs flex items-start gap-4">
            <div className="h-11 w-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
            </div>
            <div>
                <h3 className="text-base font-black text-slate-900">
                    Protected Medical &amp; Disciplinary Records (NDPA Least Privilege)
                </h3>
                <p className="text-sm text-slate-600 font-medium mt-1">
                    {reason ||
                        "Health, allergy, emergency care, and behavioural logs are strictly isolated and require the Student Health & Conduct (WELFARE_HEALTH) capability scope."}
                </p>
            </div>
        </div>
    );
}

export function StudentWelfarePanel({ initialData }: { initialData: StudentWelfarePayload }) {
    const router = useRouter();
    const { studentId, permissions } = initialData;
    const [health, setHealth] = useState<SerializedHealthRecord | null>(initialData.healthRecord);
    const [notes, setNotes] = useState<SerializedDisciplinaryNote[]>(initialData.disciplinaryNotes);

    // Health form state
    const [bloodGroup, setBloodGroup] = useState(health?.bloodGroup || "");
    const [genotype, setGenotype] = useState(health?.genotype || "");
    const [allergies, setAllergies] = useState(health?.allergies || "");
    const [medicalConditions, setMedicalConditions] = useState(health?.medicalConditions || "");
    const [emergencyContactName, setEmergencyContactName] = useState(
        health?.emergencyContactName || ""
    );
    const [emergencyContactPhone, setEmergencyContactPhone] = useState(
        health?.emergencyContactPhone || ""
    );
    const [emergencyInstructions, setEmergencyInstructions] = useState(
        health?.emergencyInstructions || ""
    );
    const [shareAllergyBanner, setShareAllergyBanner] = useState(
        health?.shareAllergyBannerWithClassTeacher ?? true
    );
    const [savingHealth, setSavingHealth] = useState(false);

    // Disciplinary note form state
    const [showNoteForm, setShowNoteForm] = useState(false);
    const [noteCategory, setNoteCategory] = useState("BEHAVIOUR");
    const [noteSeverity, setNoteSeverity] = useState("LOW");
    const [noteTitle, setNoteTitle] = useState("");
    const [noteSummary, setNoteSummary] = useState("");
    const [noteActionTaken, setNoteActionTaken] = useState("");
    const [visibleToParent, setVisibleToParent] = useState(false);
    const [visibleToClassTeacher, setVisibleToClassTeacher] = useState(true);
    const [savingNote, setSavingNote] = useState(false);
    const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

    const handleSaveHealth = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingHealth(true);
        const res = await saveStudentHealthRecordAction({
            studentId,
            bloodGroup,
            genotype,
            allergies,
            medicalConditions,
            emergencyContactName,
            emergencyContactPhone,
            emergencyInstructions,
            shareAllergyBannerWithClassTeacher: shareAllergyBanner,
        });
        setSavingHealth(false);
        if (!res.success) {
            toast.error(res.error || "Failed to save health record");
            return;
        }
        if (res.healthRecord) {
            setHealth(res.healthRecord);
        }
        toast.success("Encrypted medical & allergy record saved.");
        router.refresh();
    };

    const handleAddNote = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!noteTitle.trim() || !noteSummary.trim()) {
            toast.error("Provide a note title and incident summary.");
            return;
        }
        setSavingNote(true);
        const res = await addStudentDisciplinaryNoteAction({
            studentId,
            category: noteCategory,
            severity: noteSeverity,
            title: noteTitle,
            summary: noteSummary,
            actionTaken: noteActionTaken,
            visibleToParent,
            visibleToClassTeacher,
        });
        setSavingNote(false);
        if (!res.success || !res.note) {
            toast.error(res.error || "Failed to record note.");
            return;
        }
        setNotes((prev) => [res.note!, ...prev]);
        setNoteTitle("");
        setNoteSummary("");
        setNoteActionTaken("");
        setShowNoteForm(false);
        toast.success("Disciplinary note saved.");
        router.refresh();
    };

    const handleDeleteNote = async (noteId: string) => {
        setDeletingNoteId(noteId);
        const res = await removeStudentDisciplinaryNoteAction(noteId, studentId);
        setDeletingNoteId(null);
        if (!res.success) {
            toast.error(res.error || "Could not remove note.");
            return;
        }
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        toast.success("Disciplinary log removed.");
        router.refresh();
    };

    return (
        <div className="space-y-6">
            {/* High-visibility Allergy Banner if present */}
            {health?.hasAllergyFlag && health.allergies && (
                <div className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-4 flex items-start gap-3 shadow-xs">
                    <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-rose-800">
                            Allergy &amp; Emergency Alert
                        </p>
                        <p className="text-sm font-bold text-rose-950 mt-0.5">
                            {health.allergies}
                        </p>
                        {health.emergencyInstructions && (
                            <p className="text-xs font-semibold text-rose-800 mt-1">
                                Action Plan: {health.emergencyInstructions}
                            </p>
                        )}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* 1. Health & Emergency Welfare Profile */}
                <div className="bg-white border border-slate-200 border-t-4 border-t-rose-600 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <HeartPulse className="w-5 h-5 text-rose-700" />
                            <div>
                                <h3 className="text-base font-black text-slate-900">
                                    Medical &amp; Allergy Profile
                                </h3>
                                <p className="text-xs font-medium text-slate-600">
                                    Field-level encrypted special category health data
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="p-5">
                        {permissions.canEditHealth ? (
                            <form onSubmit={handleSaveHealth} className="space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Blood Group
                                        </Label>
                                        <Input
                                            value={bloodGroup}
                                            onChange={(e) => setBloodGroup(e.target.value)}
                                            placeholder="e.g. O+"
                                            className="h-9 rounded-xl text-sm font-bold"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Genotype
                                        </Label>
                                        <Input
                                            value={genotype}
                                            onChange={(e) => setGenotype(e.target.value)}
                                            placeholder="e.g. AA"
                                            className="h-9 rounded-xl text-sm font-bold"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Known Allergies (Encrypted)
                                    </Label>
                                    <Input
                                        value={allergies}
                                        onChange={(e) => setAllergies(e.target.value)}
                                        placeholder="e.g. Peanuts, Penicillin (leave blank if none)"
                                        className="h-9 rounded-xl text-sm font-semibold"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Medical Conditions / Notes (Encrypted)
                                    </Label>
                                    <textarea
                                        value={medicalConditions}
                                        onChange={(e) => setMedicalConditions(e.target.value)}
                                        rows={2}
                                        placeholder="e.g. Mild asthma — keeps inhaler in backpack"
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium focus:border-primary focus:outline-none"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Emergency Contact Name
                                        </Label>
                                        <Input
                                            value={emergencyContactName}
                                            onChange={(e) => setEmergencyContactName(e.target.value)}
                                            placeholder="Dr. / Guardian name"
                                            className="h-9 rounded-xl text-sm font-semibold"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Emergency Phone
                                        </Label>
                                        <Input
                                            value={emergencyContactPhone}
                                            onChange={(e) =>
                                                setEmergencyContactPhone(e.target.value)
                                            }
                                            placeholder="080..."
                                            className="h-9 rounded-xl text-sm font-semibold"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Emergency Action Instructions (Encrypted)
                                    </Label>
                                    <textarea
                                        value={emergencyInstructions}
                                        onChange={(e) => setEmergencyInstructions(e.target.value)}
                                        rows={2}
                                        placeholder="Immediate protocol in case of reaction..."
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium focus:border-primary focus:outline-none"
                                    />
                                </div>

                                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={shareAllergyBanner}
                                        onChange={(e) => setShareAllergyBanner(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-primary"
                                    />
                                    Share safety allergy/emergency banner with assigned Class Teacher
                                </label>

                                <Button
                                    type="submit"
                                    disabled={savingHealth}
                                    className="w-full h-10 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-sm"
                                >
                                    {savingHealth ? (
                                        <>
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />{" "}
                                            Encrypting &amp; Saving...
                                        </>
                                    ) : (
                                        "Save Health & Emergency Record"
                                    )}
                                </Button>
                            </form>
                        ) : health?.restrictedByPolicy ? (
                            <p className="text-sm font-semibold text-slate-600">
                                Medical details are restricted by Welfare Privacy settings.{" "}
                                {health.hasAllergyFlag
                                    ? "Note: This student has a registered allergy flag — contact the School Matron / Welfare Officer for protocol."
                                    : ""}
                            </p>
                        ) : health ? (
                            <div className="space-y-3 text-sm">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                        <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                            Blood Group
                                        </span>
                                        <span className="font-black text-slate-900">
                                            {health.bloodGroup || "Not recorded"}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                        <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                            Genotype
                                        </span>
                                        <span className="font-black text-slate-900">
                                            {health.genotype || "Not recorded"}
                                        </span>
                                    </div>
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-slate-500 block">
                                        Allergies
                                    </span>
                                    <p className="font-semibold text-slate-900">
                                        {health.allergies || "None recorded"}
                                    </p>
                                </div>
                                {health.medicalConditions && (
                                    <div>
                                        <span className="text-xs font-bold text-slate-500 block">
                                            Medical Conditions
                                        </span>
                                        <p className="font-semibold text-slate-900">
                                            {health.medicalConditions}
                                        </p>
                                    </div>
                                )}
                                {(health.emergencyContactName || health.emergencyContactPhone) && (
                                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                                        <span className="text-[11px] font-bold uppercase text-amber-800 block">
                                            Emergency Contact
                                        </span>
                                        <p className="font-bold text-slate-900 text-xs mt-0.5">
                                            {health.emergencyContactName || "Emergency Contact"}{" "}
                                            {health.emergencyContactPhone
                                                ? `• ${health.emergencyContactPhone}`
                                                : ""}
                                        </p>
                                        {health.emergencyInstructions && (
                                            <p className="text-xs text-slate-700 mt-1">
                                                {health.emergencyInstructions}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="text-sm font-medium text-slate-500 py-4">
                                No medical or allergy record filed for this student yet.
                            </p>
                        )}
                    </div>
                </div>

                {/* 2. Disciplinary & Conduct Log */}
                <div className="bg-white border border-slate-200 border-t-4 border-t-indigo-600 rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-indigo-50/60 border-b border-indigo-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <ShieldAlert className="w-5 h-5 text-indigo-700" />
                            <div>
                                <h3 className="text-base font-black text-slate-900">
                                    Disciplinary &amp; Conduct Log
                                </h3>
                                <p className="text-xs font-medium text-slate-600">
                                    {notes.length} visible record{notes.length === 1 ? "" : "s"}
                                </p>
                            </div>
                        </div>

                        {permissions.canEditDiscipline && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setShowNoteForm((v) => !v)}
                                className="h-8 px-3 rounded-xl text-xs font-bold border-indigo-300 text-indigo-800 hover:bg-indigo-50"
                            >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                {showNoteForm ? "Close" : "Log Note"}
                            </Button>
                        )}
                    </div>

                    <div className="p-5 space-y-4">
                        {permissions.canEditDiscipline && showNoteForm && (
                            <form
                                onSubmit={handleAddNote}
                                className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-3"
                            >
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Category
                                        </Label>
                                        <select
                                            value={noteCategory}
                                            onChange={(e) => setNoteCategory(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold"
                                        >
                                            {CATEGORIES.map((c) => (
                                                <option key={c.value} value={c.value}>
                                                    {c.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Severity
                                        </Label>
                                        <select
                                            value={noteSeverity}
                                            onChange={(e) => setNoteSeverity(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold"
                                        >
                                            {SEVERITIES.map((s) => (
                                                <option key={s.value} value={s.value}>
                                                    {s.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Headline
                                    </Label>
                                    <Input
                                        value={noteTitle}
                                        onChange={(e) => setNoteTitle(e.target.value)}
                                        placeholder="e.g. Late arrival warning / Leadership commendation"
                                        className="h-9 rounded-xl text-xs font-bold bg-white"
                                        required
                                    />
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Summary (Encrypted)
                                    </Label>
                                    <textarea
                                        value={noteSummary}
                                        onChange={(e) => setNoteSummary(e.target.value)}
                                        rows={2}
                                        placeholder="Objective factual observation..."
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                                        required
                                    />
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">
                                        Action Taken (Optional, Encrypted)
                                    </Label>
                                    <Input
                                        value={noteActionTaken}
                                        onChange={(e) => setNoteActionTaken(e.target.value)}
                                        placeholder="e.g. Counselor check-in scheduled"
                                        className="h-9 rounded-xl text-xs font-medium bg-white"
                                    />
                                </div>

                                <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700">
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={visibleToClassTeacher}
                                            onChange={(e) =>
                                                setVisibleToClassTeacher(e.target.checked)
                                            }
                                            className="h-3.5 w-3.5 rounded border-slate-300"
                                        />
                                        Visible to Class Teacher
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={visibleToParent}
                                            onChange={(e) => setVisibleToParent(e.target.checked)}
                                            className="h-3.5 w-3.5 rounded border-slate-300"
                                        />
                                        Share with Parent Portal
                                    </label>
                                </div>

                                <Button
                                    type="submit"
                                    disabled={savingNote}
                                    className="w-full h-9 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold"
                                >
                                    {savingNote ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />{" "}
                                            Saving...
                                        </>
                                    ) : (
                                        "Record Conduct Entry"
                                    )}
                                </Button>
                            </form>
                        )}

                        {notes.length === 0 ? (
                            <p className="text-sm font-medium text-slate-500 py-4">
                                No disciplinary or conduct notes available for your role.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {notes.map((n) => (
                                    <div
                                        key={n.id}
                                        className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 space-y-1.5"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span
                                                    className={cn(
                                                        "text-[10px] font-black px-2 py-0.5 rounded-md border uppercase",
                                                        severityBadgeClass(n.severity)
                                                    )}
                                                >
                                                    {n.severity}
                                                </span>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 uppercase">
                                                    {n.category.replace(/_/g, " ")}
                                                </span>
                                                {n.visibleToParent && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700">
                                                        Parent Visible
                                                    </span>
                                                )}
                                            </div>
                                            {permissions.canEditDiscipline && (
                                                <button
                                                    type="button"
                                                    disabled={deletingNoteId === n.id}
                                                    onClick={() => handleDeleteNote(n.id)}
                                                    className="text-rose-600 hover:text-rose-800 p-1 rounded-lg hover:bg-rose-50"
                                                    title="Delete note"
                                                >
                                                    {deletingNoteId === n.id ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : (
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    )}
                                                </button>
                                            )}
                                        </div>

                                        <p className="text-sm font-black text-slate-900">
                                            {n.title}
                                        </p>
                                        <p className="text-xs font-medium text-slate-700 leading-relaxed">
                                            {n.summary}
                                        </p>
                                        {n.actionTaken && (
                                            <p className="text-xs font-semibold text-indigo-800">
                                                Action Taken: {n.actionTaken}
                                            </p>
                                        )}
                                        <p className="text-[11px] font-medium text-slate-400">
                                            Logged by {n.recordedByName} &bull;{" "}
                                            {new Date(n.incidentDate).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

