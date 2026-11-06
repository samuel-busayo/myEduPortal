"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteTeacher } from "@/app/actions/admin";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import Link from "next/link";

export function TeacherRowActions({
    teacherProfileId,
    teacherName,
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
            {error && <span className="text-xs text-rose-600 font-medium">{error}</span>}

            <Button
                variant="outline"
                size="sm"
                asChild
                className="h-8 px-3 text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-lg"
            >
                <Link href={`/admin/teachers/${teacherProfileId}/assignments`}>
                    Manage Assignments
                </Link>
            </Button>

            <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                disabled={loading}
                className="h-8 px-2.5 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
            >
                {loading ? "Removing..." : "Remove"}
            </Button>

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Remove Teacher Account
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5 leading-relaxed">
                            Are you sure you want to remove{" "}
                            <span className="font-semibold text-slate-900">{teacherName}</span>?
                            Their login credentials, class teacher roles, and subject allocations will be permanently removed.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="pt-4 flex flex-row justify-end gap-2.5">
                        <Button
                            variant="outline"
                            onClick={() => setDeleteOpen(false)}
                            className="rounded-lg font-semibold border-slate-200 h-9 px-4 text-xs"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleDelete}
                            disabled={loading}
                            className="rounded-lg font-semibold bg-rose-600 hover:bg-rose-700 text-white h-9 px-4 text-xs"
                        >
                            {loading ? "Removing..." : "Remove Teacher"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
