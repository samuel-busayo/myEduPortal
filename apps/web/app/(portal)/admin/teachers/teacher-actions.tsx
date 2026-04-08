"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, Loader2, Settings, UserCog } from "lucide-react";
import { deleteTeacher } from "@/app/actions/admin";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import Link from "next/link";

export function TeacherRowActions({ 
    teacherProfileId, 
    teacherName
}: { 
    teacherProfileId: string;
    teacherName: string;
}) {
    const [loading, setLoading] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDelete = async () => {
        setLoading(true);
        const res = await deleteTeacher(teacherProfileId);
        if (res?.error) {
            setError(res.error);
            setLoading(false);
        }
        setDeleteOpen(false);
    };

    return (
        <div className="flex items-center justify-end gap-2">
            {error && <span className="text-xs text-rose-500 font-medium">{error}</span>}
            
            {/* Manage Assignments Link */}
            <Button
                variant="ghost"
                size="sm"
                asChild
                className="h-9 px-3 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-primary hover:bg-primary/10 rounded-xl"
                title="Manage subject and class assignments"
            >
                <Link href={`/admin/teachers/${teacherProfileId}/assignments`}>
                    <UserCog className="h-3.5 w-3.5 mr-2" />
                    Manage
                </Link>
            </Button>

            {/* Delete Button */}
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                disabled={loading}
                className="h-9 w-9 p-0 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                title="Remove this teacher"
            >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </Button>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="sm:max-w-[400px] border-none shadow-2xl rounded-3xl overflow-hidden p-0">
                    <div className="h-1.5 bg-rose-500 w-full" />
                    <DialogHeader className="p-8 pb-0">
                        <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Remove Teacher?</DialogTitle>
                    </DialogHeader>
                    <div className="p-8 pt-4">
                        <p className="text-slate-500 font-medium leading-relaxed">
                            Are you sure you want to remove <span className="font-black text-slate-900 underline decoration-rose-200 underline-offset-4">{teacherName}</span>? 
                            This will permanently delete their account and all record associated with them.
                        </p>
                    </div>
                    <DialogFooter className="p-8 pt-0 flex gap-2">
                        <Button 
                            variant="ghost" 
                            onClick={() => setDeleteOpen(false)} 
                            className="flex-1 rounded-xl font-bold text-slate-400 hover:bg-slate-50 h-12"
                        >
                            No, keep them
                        </Button>
                        <Button
                            onClick={handleDelete}
                            disabled={loading}
                            className="flex-1 rounded-xl font-bold bg-rose-600 hover:bg-rose-700 text-white h-12 shadow-lg shadow-rose-200 transition-all active:scale-95"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Yes, Remove
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
