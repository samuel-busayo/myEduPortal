"use client";

import { useMemo, useState, useTransition, useRef } from "react";
import { saveStudentScore, submitScoresForReview, bulkSaveStudentScores } from "@/app/actions/scores";
import { saveMockScore, submitMockScores, bulkSaveMockScores } from "@/app/actions/mock-scores";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn, formatStudentFullName, formatStudentListName } from "@/lib/utils";

interface StudentWithScores {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    middleName?: string | null;
    scores: any[];
    mockScores: any[];
}

interface ScoreTableProps {
    initialStudents: StudentWithScores[];
    subjectId: string;
    classId: string;
    classArmId: string | null;
    sessionId: string;
    termId: string;
    termName: string;
    teacherId: string;
    schoolId: string;
    initialStatus: string;
    activeMocks: any[];
    mockSubmissions: any[];
}

export function ScoreEntryTable({
    initialStudents,
    subjectId,
    classId,
    classArmId,
    sessionId,
    termId,
    termName,
    teacherId,
    schoolId,
    initialStatus,
    activeMocks,
    mockSubmissions,
}: ScoreTableProps) {
    const [students, setStudents] = useState<StudentWithScores[]>(initialStudents);
    const [activeTab, setActiveTab] = useState<string>("term"); // "term" | mockId
    const [searchQuery, setSearchQuery] = useState("");

    const currentMockStatus =
        activeTab !== "term"
            ? mockSubmissions.find((s) => s.mockId === activeTab)?.status || "DRAFT"
            : null;
    const [termStatus, setTermStatus] = useState(initialStatus);
    const [localMockStatuses, setLocalMockStatuses] = useState<Record<string, string>>({});

    const status =
        activeTab === "term" ? termStatus : localMockStatuses[activeTab] || currentMockStatus;

    const [, startTransition] = useTransition();
    const [isSubmitting, startSubmitTransition] = useTransition();
    const [savingId, setSavingId] = useState<string | null>(null);
    const [lastSaved, setLastSaved] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isBulkSaving, setIsBulkSaving] = useState(false);

    const isReadOnly = false;

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return students;
        return students.filter((s) => {
            const fullName = formatStudentFullName(
                s.lastName,
                s.firstName,
                s.middleName
            ).toLowerCase();
            const adm = (s.admissionNumber || "").toLowerCase();
            return fullName.includes(q) || adm.includes(q);
        });
    }, [students, searchQuery]);

    const handleScoreChange = (studentId: string, field: "ca" | "exam", value: string) => {
        if (isReadOnly) return;

        const numValue = value === "" ? null : parseFloat(value);
        if (numValue !== null && isNaN(numValue)) return;

        if (activeTab === "term") {
            if (field === "ca" && numValue !== null && (numValue < 0 || numValue > 40)) return;
            if (field === "exam" && numValue !== null && (numValue < 0 || numValue > 60)) return;

            setStudents((prev) =>
                prev.map((s) => {
                    if (s.id !== studentId) return s;
                    const existingScore = s.scores[0] || {};
                    const newScore = {
                        ...existingScore,
                        [field === "ca" ? "caScore" : "examScore"]: numValue,
                        totalScore:
                            (field === "ca" ? numValue || 0 : existingScore.caScore || 0) +
                            (field === "exam" ? numValue || 0 : existingScore.examScore || 0),
                    };
                    return { ...s, scores: [newScore] };
                })
            );
        } else {
            if (field === "exam" && numValue !== null && (numValue < 0 || numValue > 100)) return;

            setStudents((prev) =>
                prev.map((s) => {
                    if (s.id !== studentId) return s;
                    const existingScores = [...s.mockScores];
                    const mockIndex = existingScores.findIndex((m) => m.mockId === activeTab);

                    const newMockScore = {
                        ...(mockIndex >= 0 ? existingScores[mockIndex] : { mockId: activeTab }),
                        examScore: numValue,
                        totalScore: numValue,
                    };

                    if (mockIndex >= 0) existingScores[mockIndex] = newMockScore;
                    else existingScores.push(newMockScore);

                    return { ...s, mockScores: existingScores };
                })
            );
        }
    };

    const handleSubmitForReview = async () => {
        startSubmitTransition(async () => {
            if (activeTab === "term") {
                const result = await submitScoresForReview({
                    subjectId,
                    classId,
                    classArmId,
                    termId,
                    sessionId,
                    teacherId,
                    schoolId,
                });

                if (result.success) {
                    setTermStatus("PENDING");
                    toast.success("Scores submitted for admin review!");
                } else {
                    toast.error("Failed to submit scores for review.");
                }
            } else {
                const result = await submitMockScores({
                    mockId: activeTab,
                    subjectId,
                    classId,
                    classArmId,
                    sessionId,
                    termId,
                    teacherId,
                    schoolId,
                });

                if (result.success) {
                    setLocalMockStatuses((prev) => ({ ...prev, [activeTab]: "PENDING" }));
                    toast.success("Mock scores submitted for review.");
                } else {
                    toast.error("Failed to submit mock scores for review.");
                }
            }
        });
    };

    const triggerSave = async (student: StudentWithScores) => {
        if (isReadOnly) return;
        setSavingId(student.id);

        startTransition(async () => {
            if (activeTab === "term") {
                const currentScore = student.scores[0] || {};
                const result = await saveStudentScore({
                    studentId: student.id,
                    subjectId,
                    sessionId,
                    termId,
                    caScore: currentScore.caScore,
                    examScore: currentScore.examScore,
                });

                if (result.success) {
                    setLastSaved(student.id);
                    setTimeout(() => setLastSaved(null), 2000);
                    if (status === "APPROVED") {
                        handleSubmitForReview();
                    }
                } else {
                    toast.error(`Failed to save score for ${student.firstName}`);
                }
            } else {
                const mockScore = student.mockScores.find((m) => m.mockId === activeTab) || {};
                const result = await saveMockScore({
                    studentId: student.id,
                    subjectId,
                    mockId: activeTab,
                    examScore: mockScore.examScore,
                });

                if (result.success) {
                    setLastSaved(student.id);
                    setTimeout(() => setLastSaved(null), 2000);
                    if (status === "APPROVED") {
                        handleSubmitForReview();
                    }
                } else {
                    toast.error(`Failed to save mock score for ${student.firstName}`);
                }
            }
            setSavingId(null);
        });
    };

    const handleDownloadTemplate = () => {
        if (isReadOnly) return;

        let csvContent = "";

        if (activeTab === "term") {
            csvContent += "Admission Number,Last Name,First Name,CA Score (40),Exam Score (60)\n";
            students.forEach((s) => {
                const score = s.scores[0] || {};
                const ca = score.caScore != null ? score.caScore : "";
                const exam = score.examScore != null ? score.examScore : "";
                csvContent += `"${s.admissionNumber}","${s.lastName}","${s.firstName}",${ca},${exam}\n`;
            });
        } else {
            csvContent += "Admission Number,Last Name,First Name,Exam Score (100)\n";
            students.forEach((s) => {
                const score = s.mockScores.find((m) => m.mockId === activeTab) || {};
                const exam = score.examScore != null ? score.examScore : "";
                csvContent += `"${s.admissionNumber}","${s.lastName}","${s.firstName}",${exam}\n`;
            });
        }

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `scores_template_${activeTab}_${new Date().getTime()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (isReadOnly) return;
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const text = event.target?.result as string;
            if (!text) return;

            const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
            if (lines.length < 2) {
                toast.error("CSV empty or missing data rows.");
                return;
            }

            const newScoresPayload: any[] = [];
            const updatedStudents = [...students];

            for (let i = 1; i < lines.length; i++) {
                const line = lines[i];
                if (!line) continue;

                const currentLine = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
                if (currentLine.length < 4) continue;

                const admNumber = currentLine[0]?.replace(/"/g, "").trim();
                const studentIndex = updatedStudents.findIndex((s) => s.admissionNumber === admNumber);

                if (studentIndex === -1 || !updatedStudents[studentIndex]) continue;

                const studentId = updatedStudents[studentIndex].id;

                if (activeTab === "term") {
                    const caStr = currentLine[3]?.replace(/"/g, "").trim();
                    const examStr = currentLine[4]?.replace(/"/g, "").trim();

                    const ca = caStr ? parseFloat(caStr) : null;
                    const exam = examStr ? parseFloat(examStr) : null;

                    const validCa = ca !== null && !isNaN(ca) && ca >= 0 && ca <= 40 ? ca : null;
                    const validExam =
                        exam !== null && !isNaN(exam) && exam >= 0 && exam <= 60 ? exam : null;

                    const student = updatedStudents[studentIndex];
                    if (!student) continue;

                    const existingScore = student.scores?.[0] || {};
                    student.scores = [
                        {
                            ...existingScore,
                            caScore: validCa,
                            examScore: validExam,
                            totalScore: (validCa || 0) + (validExam || 0),
                        },
                    ];

                    newScoresPayload.push({
                        studentId,
                        caScore: validCa,
                        examScore: validExam,
                    });
                } else {
                    const examStr = currentLine[3]?.replace(/"/g, "").trim();
                    const exam = examStr ? parseFloat(examStr) : null;
                    const validExam =
                        exam !== null && !isNaN(exam) && exam >= 0 && exam <= 100 ? exam : null;

                    const student = updatedStudents[studentIndex];
                    if (!student) continue;

                    const existingMockScores = [...(student.mockScores || [])];
                    const mockIndex = existingMockScores.findIndex((m) => m.mockId === activeTab);

                    if (mockIndex >= 0) {
                        existingMockScores[mockIndex] = {
                            ...existingMockScores[mockIndex],
                            examScore: validExam,
                            totalScore: validExam,
                        };
                    } else {
                        existingMockScores.push({
                            mockId: activeTab,
                            examScore: validExam,
                            totalScore: validExam,
                        });
                    }
                    student.mockScores = existingMockScores;

                    newScoresPayload.push({
                        studentId,
                        examScore: validExam,
                    });
                }
            }

            setStudents(updatedStudents);

            if (newScoresPayload.length > 0) {
                setIsBulkSaving(true);
                toast.loading("Saving bulk scores...", { id: "bulk-save" });
                try {
                    if (activeTab === "term") {
                        const res = await bulkSaveStudentScores({
                            subjectId,
                            sessionId,
                            termId,
                            scores: newScoresPayload,
                        });
                        if (res.success) {
                            toast.success("Offline scores synchronized!", { id: "bulk-save" });
                            if (status === "APPROVED") handleSubmitForReview();
                        } else {
                            toast.error(res.error, { id: "bulk-save" });
                        }
                    } else {
                        const res = await bulkSaveMockScores({
                            subjectId,
                            mockId: activeTab,
                            scores: newScoresPayload,
                        });
                        if (res.success) {
                            toast.success("Offline mock scores synchronized!", { id: "bulk-save" });
                            if (status === "APPROVED") handleSubmitForReview();
                        } else {
                            toast.error(res.error, { id: "bulk-save" });
                        }
                    }
                } catch {
                    toast.error("Error bulk saving scores.", { id: "bulk-save" });
                } finally {
                    setIsBulkSaving(false);
                }
            } else {
                toast.info("No valid score rows found.");
            }
        };

        reader.readAsText(file);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const statusBadgeClass =
        status === "APPROVED"
            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
            : status === "PENDING"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : status === "REJECTED"
                    ? "bg-rose-50 text-rose-800 border-rose-200"
                    : "bg-slate-100 text-slate-700 border-slate-200";

    const statusLabel =
        status === "APPROVED"
            ? "Approved by Admin"
            : status === "PENDING"
                ? "Awaiting Admin Review"
                : status === "REJECTED"
                    ? "Rejected — Please Revise"
                    : "Draft Mode";

    return (
        <div className="space-y-4">
            {/* Term / Mock Assessment Context Switcher */}
            <div className="overflow-x-auto max-w-full">
                <div className="inline-flex bg-primary/[0.06] border border-primary/15 p-1 rounded-xl gap-1 min-w-max">
                    <button
                        type="button"
                        onClick={() => setActiveTab("term")}
                        className={cn(
                            "h-9 px-4 rounded-lg text-xs font-bold transition-colors whitespace-nowrap",
                            activeTab === "term"
                                ? "bg-primary text-white shadow-xs"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        )}
                    >
                        {termName} (Main Term)
                    </button>
                    {activeMocks.map((mock) => (
                        <button
                            key={mock.id}
                            type="button"
                            onClick={() => setActiveTab(mock.id)}
                            className={cn(
                                "h-9 px-4 rounded-lg text-xs font-bold transition-colors whitespace-nowrap",
                                activeTab === mock.id
                                    ? "bg-primary text-white shadow-xs"
                                    : "text-slate-700 hover:text-primary hover:bg-white/80"
                            )}
                        >
                            {mock.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* Action & Filter Toolbar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span
                            className={cn(
                                "inline-flex items-center px-3 py-1.5 rounded-xl font-bold text-xs border",
                                statusBadgeClass
                            )}
                        >
                            {statusLabel}
                        </span>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleDownloadTemplate}
                            disabled={isReadOnly}
                            className="h-9 px-3.5 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                        >
                            Template CSV
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isReadOnly || isBulkSaving}
                            className="h-9 px-3.5 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                        >
                            {isBulkSaving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                            Upload CSV
                        </Button>
                        <input
                            type="file"
                            accept=".csv"
                            className="hidden"
                            ref={fileInputRef}
                            onChange={handleFileUpload}
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter student name or ID..."
                            className="h-9 sm:w-56 rounded-xl border-slate-300 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-500"
                        />
                        <Button
                            type="button"
                            onClick={handleSubmitForReview}
                            disabled={isReadOnly || isSubmitting || isBulkSaving}
                            className="bg-primary hover:bg-primary/90 text-white rounded-xl h-9 px-5 font-bold text-xs shadow-sm whitespace-nowrap"
                        >
                            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />}
                            {isSubmitting
                                ? "Submitting..."
                                : `Submit ${activeTab === "term" ? "Term" : "Mock"} Scores`}
                        </Button>
                    </div>
                </div>
            </div>

            {/* Score Entry Container */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {filteredStudents.length === 0 ? (
                    <div className="py-14 px-6 text-center">
                        <p className="text-base font-bold text-slate-900">
                            {students.length === 0
                                ? "No eligible students found"
                                : "No students match your filter"}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1">
                            {students.length === 0
                                ? "Verify class arm assignments or subject exclusions with the administrator."
                                : "Try clearing your search input above."}
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Mobile Inline-Editable Cards */}
                        <div className="md:hidden divide-y divide-slate-200">
                            {filteredStudents.map((student, idx) => {
                                const score =
                                    activeTab === "term"
                                        ? student.scores[0] || {}
                                        : student.mockScores.find((m) => m.mockId === activeTab) || {};

                                const isSavingNow = savingId === student.id;
                                const isJustSaved = lastSaved === student.id;
                                const listName = formatStudentListName(
                                    student.lastName,
                                    student.firstName,
                                    student.middleName
                                );
                                const fullName = formatStudentFullName(
                                    student.lastName,
                                    student.firstName,
                                    student.middleName
                                );
                                const totalScore = score.totalScore || 0;

                                return (
                                    <div key={student.id} className="p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p
                                                    title={fullName}
                                                    className="font-bold text-slate-900 text-sm uppercase leading-tight truncate"
                                                >
                                                    {idx + 1}. {listName}
                                                </p>
                                                <p className="text-xs font-mono text-slate-600 font-semibold mt-0.5">
                                                    {student.admissionNumber}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                {isSavingNow ? (
                                                    <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                                                        <Loader2 className="h-3 w-3 animate-spin" /> Saving
                                                    </span>
                                                ) : isJustSaved ? (
                                                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                                        Saved
                                                    </span>
                                                ) : null}

                                                <span
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg font-black text-sm border tabular-nums",
                                                        totalScore >= 50
                                                            ? "bg-primary/10 text-primary border-primary/20"
                                                            : "bg-rose-50 text-rose-700 border-rose-200"
                                                    )}
                                                >
                                                    Total: {totalScore}
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            className={cn(
                                                "grid gap-3",
                                                activeTab === "term" ? "grid-cols-2" : "grid-cols-1"
                                            )}
                                        >
                                            {activeTab === "term" && (
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-700 block">
                                                        C.A. Score (Max 40)
                                                    </label>
                                                    <Input
                                                        type="number"
                                                        inputMode="decimal"
                                                        value={score.caScore ?? ""}
                                                        disabled={isReadOnly}
                                                        onChange={(e) =>
                                                            handleScoreChange(student.id, "ca", e.target.value)
                                                        }
                                                        onBlur={() => triggerSave(student)}
                                                        placeholder="0"
                                                        max={40}
                                                        min={0}
                                                        className="h-11 text-center font-black text-base bg-slate-50 border-slate-300 focus:bg-white rounded-xl"
                                                    />
                                                </div>
                                            )}

                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-700 block">
                                                    Exam Score (Max {activeTab === "term" ? "60" : "100"})
                                                </label>
                                                <Input
                                                    type="number"
                                                    inputMode="decimal"
                                                    value={score.examScore ?? ""}
                                                    disabled={isReadOnly}
                                                    onChange={(e) =>
                                                        handleScoreChange(student.id, "exam", e.target.value)
                                                    }
                                                    onBlur={() => triggerSave(student)}
                                                    placeholder="0"
                                                    max={activeTab === "term" ? 60 : 100}
                                                    min={0}
                                                    className="h-11 text-center font-black text-base bg-slate-50 border-slate-300 focus:bg-white rounded-xl"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop Inline-Editable Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-primary/[0.05] border-b border-primary/15">
                                    <tr>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary w-14">
                                            #
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Student
                                        </th>
                                        {activeTab === "term" && (
                                            <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                                C.A. (40)
                                            </th>
                                        )}
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Exam ({activeTab === "term" ? "60" : "100"})
                                        </th>
                                        <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Total (100)
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-right">
                                            Sync State
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/70">
                                    {filteredStudents.map((student, idx) => {
                                        const score =
                                            activeTab === "term"
                                                ? student.scores[0] || {}
                                                : student.mockScores.find((m) => m.mockId === activeTab) ||
                                                {};

                                        const isSavingNow = savingId === student.id;
                                        const isJustSaved = lastSaved === student.id;
                                        const listName = formatStudentListName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );
                                        const fullName = formatStudentFullName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );
                                        const totalScore = score.totalScore || 0;

                                        return (
                                            <tr
                                                key={student.id}
                                                className="hover:bg-primary/[0.02] transition-colors"
                                            >
                                                <td className="px-5 py-3 text-xs font-bold text-slate-600 tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div>
                                                        <p
                                                            title={fullName}
                                                            className="font-bold text-slate-900 uppercase text-sm leading-tight"
                                                        >
                                                            {listName}
                                                        </p>
                                                        <p className="text-xs font-mono text-slate-600 font-semibold mt-0.5">
                                                            {student.admissionNumber}
                                                        </p>
                                                    </div>
                                                </td>

                                                {activeTab === "term" && (
                                                    <td className="px-4 py-3 text-center">
                                                        <div className="flex justify-center">
                                                            <Input
                                                                type="number"
                                                                value={score.caScore ?? ""}
                                                                disabled={isReadOnly}
                                                                onChange={(e) =>
                                                                    handleScoreChange(
                                                                        student.id,
                                                                        "ca",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                onBlur={() => triggerSave(student)}
                                                                placeholder="0"
                                                                min={0}
                                                                max={40}
                                                                className="w-20 h-9 text-center font-black text-sm bg-slate-50 border-slate-300 focus:bg-white rounded-lg tabular-nums"
                                                            />
                                                        </div>
                                                    </td>
                                                )}

                                                <td className="px-4 py-3 text-center">
                                                    <div className="flex justify-center">
                                                        <Input
                                                            type="number"
                                                            value={score.examScore ?? ""}
                                                            disabled={isReadOnly}
                                                            onChange={(e) =>
                                                                handleScoreChange(
                                                                    student.id,
                                                                    "exam",
                                                                    e.target.value
                                                                )
                                                            }
                                                            onBlur={() => triggerSave(student)}
                                                            placeholder="0"
                                                            min={0}
                                                            max={activeTab === "term" ? 60 : 100}
                                                            className="w-20 h-9 text-center font-black text-sm bg-slate-50 border-slate-300 focus:bg-white rounded-lg tabular-nums"
                                                        />
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3">
                                                    <div className="flex justify-center">
                                                        <span
                                                            className={cn(
                                                                "w-16 h-9 inline-flex items-center justify-center font-black text-sm rounded-lg border tabular-nums",
                                                                totalScore >= 50
                                                                    ? "bg-primary/10 text-primary border-primary/20"
                                                                    : "bg-rose-50 text-rose-700 border-rose-200"
                                                            )}
                                                        >
                                                            {totalScore}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-3 text-right">
                                                    {isSavingNow ? (
                                                        <span className="inline-flex items-center gap-1.5 text-primary font-bold text-xs">
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                                                        </span>
                                                    ) : isJustSaved ? (
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                            Saved
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-semibold text-slate-500">
                                                            Auto-saves on blur
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
