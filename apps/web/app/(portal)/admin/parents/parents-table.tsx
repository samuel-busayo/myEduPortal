"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Trash2, Link as LinkIcon, Unlink, UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { linkStudentToParent, unlinkStudentFromParent, deleteParentAccount } from "@/app/actions/admin-parents";

export function ParentsTable({ parents }: { parents: any[] }) {
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
    const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
    const [admissionNumber, setAdmissionNumber] = useState("");

    const handleUnlink = async (studentId: string, studentName: string) => {
        if (!confirm(`Are you sure you want to unlink ${studentName} from this parent?`)) return;

        setIsActionLoading(true);
        try {
            const res = await unlinkStudentFromParent(studentId);
            if (res.error) throw new Error(res.error);
            toast.success(`${studentName} successfully unlinked!`);
        } catch (e: any) {
            toast.error(e.message || "Failed to unlink student.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleDeleteParent = async (parentProfileId: string, parentName: string) => {
        if (!confirm(`Are you sure you want to permanently delete the parent account for ${parentName}? All connected children will be unlinked.`)) return;

        setIsActionLoading(true);
        try {
            const res = await deleteParentAccount(parentProfileId);
            if (res.error) throw new Error(res.error);
            toast.success(`Parent account for ${parentName} has been deleted.`);
        } catch (e: any) {
            toast.error(e.message || "Failed to delete parent account.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleLinkStudentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedParentId || !admissionNumber.trim()) return;

        setIsActionLoading(true);
        try {
            const res = await linkStudentToParent(selectedParentId, admissionNumber.trim());
            if (res.error) throw new Error(res.error);
            toast.success("Student linked successfully!");
            setIsLinkDialogOpen(false);
            setAdmissionNumber("");
        } catch (e: any) {
            toast.error(e.message || "Failed to link student.");
        } finally {
            setIsActionLoading(false);
        }
    };

    return (
        <div className="w-full">
            {parents.length === 0 ? (
                <div className="text-center py-16 text-slate-400 font-semibold space-y-2">
                    <UserPlus className="h-10 w-10 mx-auto opacity-40 text-slate-500 mb-2" />
                    <p>No parent profiles registered yet.</p>
                    <p className="text-xs font-normal opacity-85">Share the parent registration link above to onboarding parent accounts.</p>
                </div>
            ) : (
                <div className="border-t">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                                <TableHead className="font-bold text-slate-600 pl-8">Parent Details</TableHead>
                                <TableHead className="font-bold text-slate-600">Email Address</TableHead>
                                <TableHead className="font-bold text-slate-600">Connected Student(s)</TableHead>
                                <TableHead className="font-bold text-slate-600">Registered</TableHead>
                                <TableHead className="font-bold text-slate-600 pr-8 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {parents.map((parent) => (
                                <TableRow key={parent.id} className="hover:bg-slate-50/50">
                                    <TableCell className="font-semibold text-slate-900 pl-8 py-4">
                                        {parent.user?.name}
                                    </TableCell>
                                    <TableCell className="text-slate-500 font-medium">{parent.user?.email}</TableCell>
                                    <TableCell className="py-4">
                                        {parent.students.length === 0 ? (
                                            <span className="text-[11px] font-bold text-amber-600 bg-amber-50 border border-amber-100 rounded-full px-2.5 py-1">
                                                No children linked
                                            </span>
                                        ) : (
                                            <div className="flex flex-col gap-2 max-w-xs">
                                                {parent.students.map((student: any) => (
                                                    <div key={student.id} className="flex items-center justify-between gap-3 bg-slate-50 border rounded-lg px-2.5 py-1.5 shadow-sm text-xs font-semibold text-slate-700">
                                                        <span className="truncate">
                                                            {student.firstName} {student.lastName} ({student.admissionNumber})
                                                        </span>
                                                        <button
                                                            onClick={() => handleUnlink(student.id, `${student.firstName} ${student.lastName}`)}
                                                            disabled={isActionLoading}
                                                            title="Unlink child"
                                                            className="text-slate-400 hover:text-red-500 p-0.5 rounded transition-colors disabled:opacity-50"
                                                        >
                                                            <Unlink className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-slate-400 text-xs font-semibold">
                                        {parent.user?.createdAt ? format(new Date(parent.user.createdAt), "dd MMM yyyy") : "N/A"}
                                    </TableCell>
                                    <TableCell className="pr-8 text-right space-x-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isActionLoading}
                                            onClick={() => {
                                                setSelectedParentId(parent.id);
                                                setIsLinkDialogOpen(true);
                                            }}
                                            className="rounded-lg h-9 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 active:scale-95"
                                        >
                                            <LinkIcon className="h-3.5 w-3.5 mr-1" /> Link Child
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isActionLoading}
                                            onClick={() => handleDeleteParent(parent.id, parent.user?.name)}
                                            className="rounded-lg h-9 border-rose-100 text-rose-600 font-bold hover:bg-rose-50 hover:border-rose-200 active:scale-95"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* Link Child Dialog */}
            <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
                <DialogContent className="sm:max-w-md bg-white rounded-3xl p-6 border-none shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">Link Student to Parent</DialogTitle>
                        <DialogDescription className="text-slate-500 text-xs font-semibold">
                            Enter the student's unique admission number to link them to this parent account.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleLinkStudentSubmit} className="space-y-4 py-2 text-left">
                        <div className="space-y-1.5">
                            <Label htmlFor="admissionNumber" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Student Admission Number</Label>
                            <Input
                                id="admissionNumber"
                                value={admissionNumber}
                                onChange={(e) => setAdmissionNumber(e.target.value)}
                                required
                                placeholder="e.g. STD/26/0000"
                                className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium"
                                disabled={isActionLoading}
                            />
                        </div>
                        <DialogFooter className="pt-4 flex gap-2 justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setIsLinkDialogOpen(false);
                                    setAdmissionNumber("");
                                }}
                                className="rounded-xl border-slate-200 font-bold text-slate-500 h-10 hover:bg-slate-50 active:scale-95"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isActionLoading}
                                className="rounded-xl bg-primary hover:bg-primary/90 text-white font-bold h-10 px-6 active:scale-95 shadow-md"
                            >
                                {isActionLoading ? (
                                    <>
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Saving...
                                    </>
                                ) : "Link Student"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
