"use client";

import { useState, useTransition } from "react";
import { saveStudentScore, submitScoresForReview } from "@/app/actions/scores";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, AlertCircle, Save, Send, Clock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface StudentWithScores {
    id: string;
    firstName: string;
    lastName: string;
    scores: any[];
}

interface ScoreTableProps {
    initialStudents: StudentWithScores[];
    subjectId: string;
    classId: string;
    classArmId: string | null;
    sessionId: string;
    termId: string;
    teacherId: string;
    schoolId: string;
    initialStatus: string;
}

export function ScoreEntryTable({ 
    initialStudents, 
    subjectId, 
    classId,
    classArmId,
    sessionId, 
    termId,
    teacherId,
    schoolId,
    initialStatus 
}: ScoreTableProps) {
    const [students, setStudents] = useState(initialStudents);
    const [status, setStatus] = useState(initialStatus);
    const [isSaving, startTransition] = useTransition();
    const [isSubmitting, startSubmitTransition] = useTransition();
    const [savingId, setSavingId] = useState<string | null>(null);
    const [lastSaved, setLastSaved] = useState<string | null>(null);

    const isReadOnly = status === "PENDING" || status === "APPROVED";

    const handleScoreChange = (studentId: string, field: 'ca' | 'exam', value: string) => {
        if (isReadOnly) return;
        
        const numValue = value === "" ? null : parseFloat(value);
        if (numValue !== null && isNaN(numValue)) return;
        
        if (field === 'ca' && numValue !== null && (numValue < 0 || numValue > 40)) return;
        if (field === 'exam' && numValue !== null && (numValue < 0 || numValue > 60)) return;

        setStudents(prev => prev.map(s => {
            if (s.id !== studentId) return s;
            
            const existingScore = s.scores[0] || {};
            const newScore = {
                ...existingScore,
                [field === 'ca' ? 'caScore' : 'examScore']: numValue,
                totalScore: (field === 'ca' ? (numValue || 0) : (existingScore.caScore || 0)) + 
                            (field === 'exam' ? (numValue || 0) : (existingScore.examScore || 0))
            };
            
            return { ...s, scores: [newScore] };
        }));
    };

    const triggerSave = async (student: any) => {
        if (isReadOnly) return;
        const currentScore = student.scores[0] || {};
        setSavingId(student.id);
        
        startTransition(async () => {
            const result = await saveStudentScore({
                studentId: student.id,
                subjectId,
                sessionId,
                termId,
                caScore: currentScore.caScore,
                examScore: currentScore.examScore
            });

            if (result.success) {
                setLastSaved(student.id);
                setTimeout(() => setLastSaved(null), 2000);
            } else {
                toast.error(`Failed to save score for ${student.firstName}`);
            }
            setSavingId(null);
        });
    };

    const handleSubmitForReview = async () => {
        if (isReadOnly) return;
        
        startSubmitTransition(async () => {
            const result = await submitScoresForReview({
                subjectId,
                classId,
                classArmId,
                termId,
                sessionId,
                teacherId,
                schoolId
            });

            if (result.success) {
                setStatus("PENDING");
                toast.success("Scores submitted for review successfully!");
            } else {
                toast.error("Failed to submit scores for review.");
            }
        });
    };

    return (
        <div className="space-y-4">
            {/* Control Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 border border-slate-100 rounded-xl shadow-sm">
                <div className="flex items-center gap-3">
                    <div className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase tracking-wider",
                        status === "APPROVED" ? "bg-emerald-50 text-emerald-600" :
                        status === "PENDING" ? "bg-amber-50 text-amber-600" :
                        "bg-slate-50 text-slate-500"
                    )}>
                        {status === "APPROVED" ? <ShieldCheck className="h-3.5 w-3.5" /> : 
                         status === "PENDING" ? <Clock className="h-3.5 w-3.5" /> : 
                         <Save className="h-3.5 w-3.5" />}
                        {status === "APPROVED" ? "Approved by Admin" : 
                         status === "PENDING" ? "Awaiting Review" : 
                         "Draft - Draft Mode"}
                    </div>
                </div>

                <Button 
                    onClick={handleSubmitForReview}
                    disabled={isReadOnly || isSubmitting}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg h-9 px-6 font-bold uppercase tracking-widest text-[9px] w-full sm:w-auto shadow-md transition-all active:scale-95"
                >
                    {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Send className="h-3.5 w-3.5 mr-2" />}
                    Submit for Review
                </Button>
            </div>

            <Card className="shadow-lg border-slate-100 overflow-hidden rounded-xl bg-white">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-900 text-white">
                            <tr>
                                <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-400">Student Name</th>
                                <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">CA (40)</th>
                                <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Exam (60)</th>
                                <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-indigo-400 text-center">Total (100)</th>
                                <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {students.map((student) => {
                                const score = student.scores[0] || {};
                                const isSavingNow = savingId === student.id;
                                const isJustSaved = lastSaved === student.id;

                                return (
                                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-5 py-2.5">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-slate-900 uppercase text-[12px]">{student.lastName}, {student.firstName}</span>
                                                <span className="text-[8px] text-slate-400 font-bold tracking-tighter uppercase mt-0.5">Active Enrollment</span>
                                            </div>
                                        </td>
                                        
                                        <td className="px-5 py-2.5 text-center">
                                            <div className="flex justify-center">
                                                <Input 
                                                    type="number"
                                                    value={score.caScore ?? ""}
                                                    disabled={isReadOnly}
                                                    onChange={(e) => handleScoreChange(student.id, 'ca', e.target.value)}
                                                    onBlur={() => triggerSave(student)}
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center font-black text-sm bg-slate-50 border-none focus-visible:ring-1 focus-visible:ring-indigo-500 rounded-lg"
                                                    max={40}
                                                />
                                            </div>
                                        </td>

                                        <td className="px-5 py-2.5 text-center">
                                            <div className="flex justify-center">
                                                <Input 
                                                    type="number"
                                                    value={score.examScore ?? ""}
                                                    disabled={isReadOnly}
                                                    onChange={(e) => handleScoreChange(student.id, 'exam', e.target.value)}
                                                    onBlur={() => triggerSave(student)}
                                                    placeholder="0"
                                                    className="w-16 h-8 text-center font-black text-sm bg-slate-50 border-none focus-visible:ring-1 focus-visible:ring-indigo-500 rounded-lg"
                                                    max={60}
                                                />
                                            </div>
                                        </td>

                                        <td className="px-5 py-2.5">
                                            <div className="flex justify-center">
                                                <div className={cn(
                                                    "w-16 h-8 flex items-center justify-center font-black text-base rounded-lg transition-all",
                                                    (score.totalScore || 0) >= 50 ? "bg-indigo-50 text-indigo-600" : "bg-rose-50 text-rose-500"
                                                )}>
                                                    {score.totalScore || 0}
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-5 py-2.5 text-right">
                                            <div className="flex items-center justify-end">
                                                {isSavingNow ? (
                                                    <div className="flex items-center gap-1.5 text-indigo-600 font-bold text-[9px] uppercase animate-pulse">
                                                        <Loader2 className="h-3 w-3 animate-spin" /> Saving
                                                    </div>
                                                ) : isJustSaved ? (
                                                    <div className="flex items-center gap-1 text-emerald-500 font-black text-[9px] uppercase">
                                                        <CheckCircle2 className="h-3 w-3" /> Saved
                                                    </div>
                                                ) : isReadOnly ? (
                                                    <div className="text-emerald-500">
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                    </div>
                                                ) : (
                                                    <div className="text-slate-200 group-hover:text-slate-300 transition-colors">
                                                        <Save className="h-3.5 w-3.5" />
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {students.length === 0 && (
                    <div className="p-12 text-center flex flex-col items-center gap-3">
                        <div className="h-12 w-12 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center">
                            <AlertCircle className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-slate-900 font-bold text-sm">No students found.</p>
                            <p className="text-slate-500 text-[11px]">Verify class arm assignments in admin.</p>
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}
