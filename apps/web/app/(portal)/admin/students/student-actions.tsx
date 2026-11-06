"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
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

export function StudentRowActions({
    studentProfileId,
    studentName,
}: {
    studentProfileId: string;
    studentName?: string;
}) {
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
            {error && (
                <span className="text-[11px] text-rose-600 font-medium mr-1">{error}</span>
            )}

            <Button
                variant="outline"
                size="sm"
                asChild
                className="h-8 px-3 text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-lg"
            >
                <Link href={`/admin/students/profile/${studentProfileId}`}>
                    View Record
                </Link>
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    <Button
                        variant="ghost"
                        size="sm"
                        disabled={loading}
                        className="h-8 px-2.5 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                        {loading ? "Removing..." : "Remove"}
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Remove Student Record
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5 leading-relaxed">
                            Are you sure you want to permanently remove{" "}
                            <span className="font-semibold text-slate-900">
                                {studentName || "this student"}
                            </span>
                            ? Their profile, scores, and portal login access will be revoked. This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="pt-4 flex flex-row justify-end gap-2.5">
                        <DialogClose asChild>
                            <Button
                                variant="outline"
                                className="rounded-lg font-semibold border-slate-200 h-9 px-4 text-xs"
                            >
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            onClick={handleDelete}
                            disabled={loading}
                            className="bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg h-9 px-4 text-xs"
                        >
                            {loading ? "Removing..." : "Remove Student"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
