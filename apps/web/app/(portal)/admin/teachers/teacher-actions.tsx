"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, Loader2, BookOpen, X, Check } from "lucide-react";
import { deleteTeacher, assignClassToTeacher } from "@/app/actions/admin";

export function TeacherRowActions({ 
    teacherProfileId, 
    availableClasses,
    assignedClassIds
}: { 
    teacherProfileId: string;
    availableClasses: { id: string; name: string }[];
    assignedClassIds: string[];
}) {
    const [loading, setLoading] = useState(false);
    const [assigning, setAssigning] = useState<string | null>(null);
    const [showAssign, setShowAssign] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDelete = async () => {
        if (!confirm("Permanently remove this teacher and their account? This cannot be undone.")) return;
        setLoading(true);
        const res = await deleteTeacher(teacherProfileId);
        if (res?.error) {
            setError(res.error);
            setLoading(false);
        }
    };

    const handleAssign = async (classId: string, isCurrentlyAssigned: boolean) => {
        setAssigning(classId);
        await assignClassToTeacher(teacherProfileId, classId, !isCurrentlyAssigned);
        setAssigning(null);
    };

    return (
        <div className="flex items-center justify-end gap-2 relative">
            {error && <span className="text-xs text-rose-500 font-medium">{error}</span>}
            
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAssign(!showAssign)}
                className="h-8 px-3 text-xs font-bold text-slate-400 hover:text-primary hover:bg-primary/10"
                title="Assign classes"
            >
                <BookOpen className="h-3.5 w-3.5 mr-1" />
                Assign
            </Button>

            <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                disabled={loading}
                className="h-8 w-8 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                title="Remove teacher"
            >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </Button>

            {showAssign && (
                <div className="absolute right-0 top-10 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl p-3 w-56">
                    <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Assign Classes</span>
                        <button onClick={() => setShowAssign(false)} className="text-slate-400 hover:text-slate-700">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    {availableClasses.length === 0 ? (
                        <p className="text-xs text-slate-500 italic p-2">No classes created yet.</p>
                    ) : (
                        availableClasses.map(cls => {
                            const isAssigned = assignedClassIds.includes(cls.id);
                            return (
                                <button
                                    key={cls.id}
                                    onClick={() => handleAssign(cls.id, isAssigned)}
                                    disabled={assigning === cls.id}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                                >
                                    <span className={isAssigned ? "text-primary font-bold" : "text-slate-700"}>{cls.name}</span>
                                    {assigning === cls.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                                    ) : isAssigned ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : null}
                                </button>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}
