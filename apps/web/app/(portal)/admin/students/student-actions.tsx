"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, Loader2 } from "lucide-react";
import { deleteStudent } from "@/app/actions/admin";

export function StudentRowActions({ studentProfileId }: { studentProfileId: string }) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDelete = async () => {
        if (!confirm("Permanently remove this student and their account? This cannot be undone.")) return;
        setLoading(true);
        setError(null);
        const res = await deleteStudent(studentProfileId);
        if (res?.error) {
            setError(res.error);
            setLoading(false);
        }
        // On success, page re-renders via revalidatePath
    };

    return (
        <div className="flex items-center justify-end gap-2">
            {error && <span className="text-xs text-rose-500 font-medium">{error}</span>}
            <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                disabled={loading}
                className="h-8 w-8 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                title="Remove student"
            >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </Button>
        </div>
    );
}
