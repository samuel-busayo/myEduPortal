"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { createSchoolBill } from "@/app/actions/billing";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CreateBillDialogProps {
    sessions: any[];
    terms: any[];
    classes: any[];
    classArms: any[];
}

export function CreateBillDialog({
    sessions,
    terms,
    classes,
    classArms,
}: CreateBillDialogProps) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
    const [selectedClassArmIds, setSelectedClassArmIds] = useState<string[]>([]);
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");

    React.useEffect(() => {
        if (!open) return;
        const activeSession = sessions.find((s) => s.isActive) ?? sessions[0];
        const nextSessId = activeSession?.id || "";
        setSessionId(nextSessId);

        const sessionTerms = terms.filter((t) =>
            t.sessionId ? t.sessionId === nextSessId : true
        );
        const activeTerm =
            sessionTerms.find((t) => t.isActive) ?? sessionTerms[0];
        setTermId(activeTerm?.id || "");

        if (classes[0]) {
            setSelectedClassIds([classes[0].id]);
        }
        setSelectedClassArmIds([]);
        setError(null);
    }, [sessions, terms, classes, open]);

    const availableTerms = terms.filter((t) =>
        t.sessionId && sessionId ? t.sessionId === sessionId : true
    );

    const handleSessionChange = (newSessionId: string) => {
        setSessionId(newSessionId);
        const matchingTerms = terms.filter((t) =>
            t.sessionId ? t.sessionId === newSessionId : true
        );
        const defaultTerm =
            matchingTerms.find((t) => t.isActive) ?? matchingTerms[0];
        setTermId(defaultTerm?.id || "");
    };

    const handleClassToggle = (classId: string) => {
        setSelectedClassIds((prev) => {
            const exists = prev.includes(classId);
            if (exists) {
                const next = prev.filter((id) => id !== classId);
                const armsToRemove = classArms
                    .filter((arm) => arm.classId === classId)
                    .map((arm) => arm.id);
                setSelectedClassArmIds((arms) =>
                    arms.filter((id) => !armsToRemove.includes(id))
                );
                return next;
            }
            return [...prev, classId];
        });
    };

    const handleArmToggle = (armId: string) => {
        setSelectedClassArmIds((prev) =>
            prev.includes(armId)
                ? prev.filter((id) => id !== armId)
                : [...prev, armId]
        );
    };

    const selectAllClasses = () =>
        setSelectedClassIds(classes.map((c) => c.id));
    const clearAllClasses = () => {
        setSelectedClassIds([]);
        setSelectedClassArmIds([]);
    };

    const filteredClassArms = classArms.filter((arm) =>
        selectedClassIds.includes(arm.classId)
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!title.trim()) {
            setError("Bill schedule title is required.");
            return;
        }
        if (!sessionId || !termId) {
            setError("Please select an academic session and term.");
            return;
        }
        if (selectedClassIds.length === 0) {
            setError("Please select at least one target class.");
            return;
        }

        setIsLoading(true);
        setError(null);

        const res = await createSchoolBill({
            title: title.trim(),
            description: description.trim(),
            classIds: selectedClassIds,
            classArmIds: selectedClassArmIds,
            termId,
            sessionId,
        });

        if (res.error) {
            setError(res.error);
            toast.error(res.error);
            setIsLoading(false);
        } else if (res.success) {
            toast.success(
                `Created ${selectedClassIds.length} draft bill template(s). Open Manage to itemize charges.`
            );
            setOpen(false);
            setTitle("");
            setDescription("");
            setIsLoading(false);
            router.refresh();
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0">
                    + Create Bill Template
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[580px] max-h-[86vh] bg-white rounded-xl p-0 border border-slate-200 overflow-hidden flex flex-col">
                <DialogHeader className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 shrink-0">
                    <DialogTitle className="text-base font-bold text-slate-900">
                        Create Fee Schedule Template
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 pt-0.5">
                        Generate draft fee schedules for one or multiple classes. Line-item fee amounts are configured next.
                    </DialogDescription>
                </DialogHeader>

                <form
                    onSubmit={handleSubmit}
                    className="flex-1 overflow-y-auto p-6 space-y-5"
                >
                    {error && (
                        <div className="p-3 text-xs font-semibold bg-rose-50 text-rose-700 rounded-lg border border-rose-200">
                            {error}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div>
                            <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                Bill Title <span className="text-rose-600">*</span>
                            </label>
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. First Term Tuition & Fees Schedule"
                                className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                                required
                                disabled={isLoading}
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                Payment Instructions / Notes (Optional)
                            </label>
                            <Input
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g. Payable before resumption via designated school bank account."
                                className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                                disabled={isLoading}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                    Academic Session
                                </label>
                                <select
                                    value={sessionId}
                                    onChange={(e) =>
                                        handleSessionChange(e.target.value)
                                    }
                                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                                    required
                                    disabled={isLoading}
                                >
                                    {sessions.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}{" "}
                                            {s.isActive ? "(Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                                    Academic Term
                                </label>
                                <select
                                    value={termId}
                                    onChange={(e) => setTermId(e.target.value)}
                                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                                    required
                                    disabled={
                                        isLoading || availableTerms.length === 0
                                    }
                                >
                                    {availableTerms.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}{" "}
                                            {t.isActive ? "(Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Multi-Select Classes */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-700">
                                    Target Classes ({selectedClassIds.length}{" "}
                                    selected)
                                </label>
                                <div className="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={selectAllClasses}
                                        className="font-semibold text-slate-800 hover:underline"
                                    >
                                        Select All
                                    </button>
                                    <span className="text-slate-300">·</span>
                                    <button
                                        type="button"
                                        onClick={clearAllClasses}
                                        className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-[140px] overflow-y-auto">
                                {classes.map((cls) => {
                                    const checked = selectedClassIds.includes(
                                        cls.id
                                    );
                                    return (
                                        <button
                                            key={cls.id}
                                            type="button"
                                            onClick={() =>
                                                handleClassToggle(cls.id)
                                            }
                                            className={cn(
                                                "px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors",
                                                checked
                                                    ? "bg-slate-900 text-white border-slate-900"
                                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                            )}
                                        >
                                            {cls.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Optional Arm Scoping */}
                        {selectedClassIds.length > 0 &&
                            filteredClassArms.length > 0 && (
                                <div className="space-y-2">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700 block">
                                            Restrict to Specific Class Arms (Optional)
                                        </label>
                                        <p className="text-[11px] text-slate-500">
                                            Leave unselected to apply the bill across all arms of each selected class.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 max-h-[130px] overflow-y-auto">
                                        {filteredClassArms.map((arm) => {
                                            const checked =
                                                selectedClassArmIds.includes(
                                                    arm.id
                                                );
                                            const parentClass = classes.find(
                                                (c) => c.id === arm.classId
                                            );
                                            return (
                                                <button
                                                    key={arm.id}
                                                    type="button"
                                                    onClick={() =>
                                                        handleArmToggle(arm.id)
                                                    }
                                                    className={cn(
                                                        "px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors",
                                                        checked
                                                            ? "bg-emerald-700 text-white border-emerald-700"
                                                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {parentClass?.name}{" "}
                                                    {arm.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                    </div>

                    <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setOpen(false)}
                            className="h-9 px-4 rounded-lg border-slate-200 text-xs font-semibold"
                            disabled={isLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            disabled={
                                isLoading ||
                                !title.trim() ||
                                selectedClassIds.length === 0
                            }
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                    Creating...
                                </>
                            ) : (
                                "Create Draft Schedule"
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
