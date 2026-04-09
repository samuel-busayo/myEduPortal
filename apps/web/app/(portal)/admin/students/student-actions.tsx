"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, Loader2, Eye } from "lucide-react";
import { deleteStudent } from "@/app/actions/admin";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

export function StudentRowActions({ studentProfileId }: { studentProfileId: string }) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [open, setOpen] = useState(false);

    const handleDelete = async () => {
        setLoading(true);
        setError(null);
        const res = await deleteStudent(studentProfileId);
        if (res?.error) {
            setError(res.error);
            setLoading(false);
        } else {
            setOpen(false);
        }
    };

    return (
        <div className="flex items-center justify-end gap-2">
            {error && <span className="text-[10px] text-rose-500 font-bold uppercase tracking-tighter mr-2">{error}</span>}
            
            <Button
                variant="ghost"
                size="sm"
                asChild
                className="h-8 w-8 p-0 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                title="View Student Profile"
            >
                <Link href={`/admin/students/profile/${studentProfileId}`}>
                    <Eye className="h-4 w-4" />
                </Link>
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    <Button
                        variant="ghost"
                        size="sm"
                        disabled={loading}
                        className="h-8 w-8 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                        title="Remove student"
                    >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                </DialogTrigger>
                <DialogContent className="rounded-2xl border-2 border-slate-100 shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black text-slate-900">Confirm Expulsion</DialogTitle>
                        <DialogDescription className="text-slate-500 font-medium pt-2">
                            This will permanently remove the student profile and revoke all portal login credentials. <span className="text-rose-600 font-bold">This action cannot be undone.</span>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="pt-4 flex !flex-row gap-3">
                        <DialogClose asChild>
                            <Button variant="outline" className="flex-1 rounded-xl font-bold border-slate-200 h-11">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button 
                            onClick={handleDelete}
                            disabled={loading}
                            className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl h-11"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Delete"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
