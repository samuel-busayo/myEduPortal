"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { formatStudentListName, formatStudentFullName } from "@/lib/utils";
import {
    linkStudentToParent,
    unlinkStudentFromParent,
    deleteParentAccount,
} from "@/app/actions/admin-parents";

export function ParentsTable({
    parents,
    totalRegistered = 0,
    themePrimary = "#1d4ed8",
}: {
    parents: any[];
    totalRegistered?: number;
    themePrimary?: string;
}) {
    const router = useRouter();
    const [isActionLoading, setIsActionLoading] = useState(false);

    // Link Student Modal State
    const [linkTargetParent, setLinkTargetParent] = useState<{
        id: string;
        name: string;
    } | null>(null);
    const [admissionNumber, setAdmissionNumber] = useState("");

    // Unlink Confirmation Modal State
    const [unlinkTarget, setUnlinkTarget] = useState<{
        studentId: string;
        studentName: string;
    } | null>(null);

    // Delete Parent Confirmation Modal State
    const [deleteTarget, setDeleteTarget] = useState<{
        parentId: string;
        parentName: string;
    } | null>(null);

    const confirmUnlink = async () => {
        if (!unlinkTarget) return;
        setIsActionLoading(true);
        try {
            const res = await unlinkStudentFromParent(unlinkTarget.studentId);
            if (res.error) throw new Error(res.error);
            toast.success(`${unlinkTarget.studentName} unlinked from parent account.`);
            setUnlinkTarget(null);
            router.refresh();
        } catch (e: any) {
            toast.error(e.message || "Failed to unlink student.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const confirmDeleteParent = async () => {
        if (!deleteTarget) return;
        setIsActionLoading(true);
        try {
            const res = await deleteParentAccount(deleteTarget.parentId);
            if (res.error) throw new Error(res.error);
            toast.success(`Parent account for ${deleteTarget.parentName} removed.`);
            setDeleteTarget(null);
            router.refresh();
        } catch (e: any) {
            toast.error(e.message || "Failed to delete parent account.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleLinkStudentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!linkTargetParent || !admissionNumber.trim()) return;

        setIsActionLoading(true);
        try {
            const res = await linkStudentToParent(
                linkTargetParent.id,
                admissionNumber.trim()
            );
            if (res.error) throw new Error(res.error);
            toast.success("Student linked to parent account.");
            setLinkTargetParent(null);
            setAdmissionNumber("");
            router.refresh();
        } catch (e: any) {
            toast.error(e.message || "Failed to link student.");
        } finally {
            setIsActionLoading(false);
        }
    };

    return (
        <div className="w-full">
            {parents.length === 0 ? (
                <div className="text-center py-16 px-6">
                    <p className="text-sm font-semibold text-slate-700">
                        {totalRegistered === 0
                            ? "No parent accounts registered yet"
                            : "No parent accounts match your search"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        {totalRegistered === 0
                            ? "Copy and share the Parent Self-Onboarding link above so guardians can create their accounts."
                            : "Try adjusting your search keyword or link status filter."}
                    </p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-primary/[0.05] hover:bg-primary/[0.05] border-b border-primary/15">
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Parent / Guardian
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Linked Children (Wards)
                                </TableHead>
                                <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900">
                                    Joined
                                </TableHead>
                                <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-900 text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {parents.map((parent) => {
                                const initials = (parent.user?.name || "PA")
                                    .split(" ")
                                    .map((n: string) => n[0])
                                    .join("")
                                    .slice(0, 2)
                                    .toUpperCase();

                                return (
                                    <TableRow
                                        key={parent.id}
                                        className="hover:bg-slate-50/70 transition-colors"
                                    >
                                        <TableCell className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                                                    {initials}
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="text-sm sm:text-[15px] font-bold text-slate-900 block truncate">
                                                        {parent.user?.name || "Unnamed Guardian"}
                                                    </span>
                                                    <span className="text-xs sm:text-sm font-semibold text-slate-600 block truncate">
                                                        {parent.user?.email}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-4 py-4">
                                            {parent.students.length === 0 ? (
                                                <span className="inline-block text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                                                    No children linked
                                                </span>
                                            ) : (
                                                <div className="flex flex-wrap gap-2 max-w-xl">
                                                    {parent.students.map((student: any) => {
                                                        const clsLabel = student.class?.name
                                                            ? `${student.class.name}${
                                                                  student.classArm?.name
                                                                      ? ` ${student.classArm.name}`
                                                                      : ""
                                                              }`
                                                            : "";
                                                        const wardDisplayName = formatStudentListName(
                                                            student.lastName,
                                                            student.firstName,
                                                            student.middleName
                                                        );
                                                        const wardFullName = formatStudentFullName(
                                                            student.lastName,
                                                            student.firstName,
                                                            student.middleName
                                                        );
                                                        return (
                                                            <div
                                                                key={student.id}
                                                                className="inline-flex items-center gap-2 bg-indigo-50/80 border border-indigo-200 rounded-lg px-3 py-1.5 text-xs"
                                                            >
                                                                <span
                                                                    className="font-bold text-slate-900"
                                                                    title={wardFullName}
                                                                >
                                                                    {wardDisplayName}
                                                                </span>
                                                                <span className="font-mono text-xs font-bold text-violet-800 bg-violet-100/70 px-1.5 py-0.5 rounded border border-violet-200">
                                                                    {student.admissionNumber}
                                                                </span>
                                                                {clsLabel && (
                                                                    <span className="text-xs font-semibold text-slate-600">
                                                                        · {clsLabel}
                                                                        {student.school?.campusName
                                                                            ? ` (${student.school.campusName})`
                                                                            : ""}
                                                                    </span>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    disabled={isActionLoading}
                                                                    onClick={() =>
                                                                        setUnlinkTarget({
                                                                            studentId: student.id,
                                                                            studentName: wardFullName,
                                                                        })
                                                                    }
                                                                    className="text-xs font-bold text-slate-400 hover:text-rose-600 ml-1 transition-colors"
                                                                    title="Unlink child"
                                                                >
                                                                    Unlink
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </TableCell>

                                        <TableCell className="px-4 py-4 text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap">
                                            {parent.user?.createdAt
                                                ? format(
                                                      new Date(parent.user.createdAt),
                                                      "dd MMM yyyy"
                                                  )
                                                : "—"}
                                        </TableCell>

                                        <TableCell className="px-6 py-4 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={isActionLoading}
                                                    onClick={() => {
                                                        setLinkTargetParent({
                                                            id: parent.id,
                                                            name:
                                                                parent.user?.name ||
                                                                "this parent",
                                                        });
                                                        setAdmissionNumber("");
                                                    }}
                                                    className="h-8 px-3 rounded-lg text-xs font-semibold border-slate-200 text-slate-700 hover:bg-slate-50"
                                                >
                                                    Link Child
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    disabled={isActionLoading}
                                                    onClick={() =>
                                                        setDeleteTarget({
                                                            parentId: parent.id,
                                                            parentName:
                                                                parent.user?.name ||
                                                                "this parent",
                                                        })
                                                    }
                                                    className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                                                >
                                                    Remove
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* Link Child Dialog */}
            <Dialog
                open={Boolean(linkTargetParent)}
                onOpenChange={(open) => {
                    if (!open) {
                        setLinkTargetParent(null);
                        setAdmissionNumber("");
                    }
                }}
            >
                <DialogContent className="sm:max-w-md bg-white rounded-xl p-6 border border-slate-200 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Link Student to {linkTargetParent?.name}
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 text-sm pt-1">
                            Enter the student&apos;s exact Admission Number to connect them to this parent dashboard.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleLinkStudentSubmit} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="admissionNumber"
                                className="text-xs font-semibold text-slate-700"
                            >
                                Student Admission Number
                            </Label>
                            <Input
                                id="admissionNumber"
                                value={admissionNumber}
                                onChange={(e) => setAdmissionNumber(e.target.value)}
                                required
                                placeholder="e.g. STD/2026/0014"
                                className="h-10 bg-white border-slate-200 rounded-lg text-sm font-mono"
                                disabled={isActionLoading}
                            />
                        </div>
                        <DialogFooter className="pt-2 flex flex-row justify-end gap-2.5">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setLinkTargetParent(null);
                                    setAdmissionNumber("");
                                }}
                                className="rounded-lg border-slate-200 font-semibold text-xs h-9 px-4"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isActionLoading}
                                className="rounded-lg text-white font-semibold text-xs h-9 px-5"
                                style={{ backgroundColor: themePrimary }}
                            >
                                {isActionLoading ? "Linking..." : "Link Student"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Unlink Confirmation Dialog */}
            <Dialog
                open={Boolean(unlinkTarget)}
                onOpenChange={(open) => !open && setUnlinkTarget(null)}
            >
                <DialogContent className="sm:max-w-md bg-white rounded-xl p-6 border border-slate-200 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Unlink Student
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5">
                            Disconnect{" "}
                            <span className="font-semibold text-slate-900">
                                {unlinkTarget?.studentName}
                            </span>{" "}
                            from this parent account? The student&apos;s own profile and grades will remain untouched.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="pt-4 flex flex-row justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setUnlinkTarget(null)}
                            className="rounded-lg border-slate-200 font-semibold text-xs h-9 px-4"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={isActionLoading}
                            onClick={confirmUnlink}
                            className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs h-9 px-4"
                        >
                            {isActionLoading ? "Unlinking..." : "Unlink Student"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Parent Dialog */}
            <Dialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
            >
                <DialogContent className="sm:max-w-md bg-white rounded-xl p-6 border border-slate-200 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Remove Parent Account
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5">
                            Permanently delete the parent portal account for{" "}
                            <span className="font-semibold text-slate-900">
                                {deleteTarget?.parentName}
                            </span>
                            ? Connected students will be unlinked automatically.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="pt-4 flex flex-row justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteTarget(null)}
                            className="rounded-lg border-slate-200 font-semibold text-xs h-9 px-4"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={isActionLoading}
                            onClick={confirmDeleteParent}
                            className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs h-9 px-4"
                        >
                            {isActionLoading ? "Removing..." : "Remove Account"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
