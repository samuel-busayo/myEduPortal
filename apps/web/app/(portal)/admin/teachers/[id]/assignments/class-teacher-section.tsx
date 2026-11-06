"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    assignClassTeacher,
    removeClassTeacher,
    replaceClassTeacher,
} from "@/app/actions/admin-teachers";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

export function ClassTeacherSection({
    teacherProfileId,
    teacherName,
    existingRoles,
    allClasses,
    themePrimary = "#1d4ed8",
}: any) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [conflict, setConflict] = useState<{ message: string; existingId: string } | null>(
        null
    );
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [idToRemove, setIdToRemove] = useState<string | null>(null);

    const [selectedClassId, setSelectedClassId] = useState<string>("");
    const [selectedArmId, setSelectedArmId] = useState<string>("NONE");

    const selectedClass = allClasses.find((c: any) => c.id === selectedClassId);
    const arms = selectedClass?.arms || [];

    async function handleAssign(force = false) {
        if (!selectedClassId) return;
        setLoading(true);
        setError(null);
        setConflict(null);

        const data = {
            teacherProfileId,
            classId: selectedClassId,
            classArmId: selectedArmId === "NONE" ? null : selectedArmId,
        };

        const res =
            force && conflict
                ? await replaceClassTeacher(conflict.existingId, data)
                : await assignClassTeacher(data);

        if (res?.error) {
            if ((res as any).existingId) {
                setConflict({
                    message: res.error as string,
                    existingId: (res as any).existingId,
                });
            } else {
                setError(res.error);
            }
        } else {
            setSelectedClassId("");
            setSelectedArmId("NONE");
            toast.success("Class teacher role assigned.");
            router.refresh();
        }
        setLoading(false);
    }

    function handleRemove(id: string) {
        setIdToRemove(id);
        setDeleteOpen(true);
    }

    async function confirmRemove() {
        if (!idToRemove) return;
        setLoading(true);
        const res = await removeClassTeacher(idToRemove, teacherProfileId);
        if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("Class teacher role removed.");
            router.refresh();
        }
        setDeleteOpen(false);
        setIdToRemove(null);
        setLoading(false);
    }

    return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                    <h2 className="text-base font-bold text-slate-900">
                        Class Teacher Appointments
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Appoint this staff member to oversee attendance, traits, and termly report cards for a class or arm.
                    </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                    {existingRoles.length} Active
                </span>
            </div>

            <div className="p-6 space-y-6">
                {/* Assignment Form */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-4">
                    {error && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                            {error}
                        </div>
                    )}

                    {conflict && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                            <div>
                                <p className="text-xs font-bold text-amber-900">
                                    Existing Class Teacher Detected
                                </p>
                                <p className="text-xs text-amber-800 mt-0.5">{conflict.message}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    size="sm"
                                    onClick={() => handleAssign(true)}
                                    disabled={loading}
                                    className="h-8 px-3 rounded-lg text-xs font-semibold text-white"
                                    style={{ backgroundColor: themePrimary }}
                                >
                                    Replace Existing Teacher
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setConflict(null)}
                                    disabled={loading}
                                    className="h-8 px-3 rounded-lg text-xs font-semibold bg-white border-amber-200 text-amber-900"
                                >
                                    Cancel
                                </Button>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-5 space-y-1.5">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Class Level
                            </label>
                            <select
                                value={selectedClassId}
                                onChange={(e) => {
                                    setSelectedClassId(e.target.value);
                                    setSelectedArmId("NONE");
                                    setConflict(null);
                                }}
                                className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            >
                                <option value="">Select class...</option>
                                {allClasses.map((c: any) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-4 space-y-1.5">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Class Arm (Optional)
                            </label>
                            <select
                                value={selectedArmId}
                                onChange={(e) => {
                                    setSelectedArmId(e.target.value);
                                    setConflict(null);
                                }}
                                disabled={!selectedClassId || arms.length === 0}
                                className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-100 disabled:text-slate-400"
                            >
                                <option value="NONE">General / Entire Class</option>
                                {arms.map((a: any) => (
                                    <option key={a.id} value={a.id}>
                                        {a.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-3">
                            <Button
                                type="button"
                                onClick={() => handleAssign(false)}
                                disabled={loading || !selectedClassId || Boolean(conflict)}
                                className="w-full h-10 rounded-lg text-xs font-semibold text-white"
                                style={{ backgroundColor: themePrimary }}
                            >
                                {loading ? "Assigning..." : "Assign Class Role"}
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Current Class Teacher Roles Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Class
                                </TableHead>
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Arm Scope
                                </TableHead>
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Designation
                                </TableHead>
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                    Action
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {existingRoles.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={4}
                                        className="py-10 text-center text-xs text-slate-500"
                                    >
                                        No class teacher roles currently assigned to {teacherName}.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                existingRoles.map((role: any) => (
                                    <TableRow key={role.id} className="hover:bg-slate-50/60">
                                        <TableCell className="px-5 py-3.5 text-sm font-semibold text-slate-900">
                                            {role.class.name}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5">
                                            {role.classArm ? (
                                                <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-xs font-semibold text-slate-700">
                                                    {role.classArm.name}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-500">
                                                    All / General
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5">
                                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                                                Class Teacher
                                            </span>
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5 text-right">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleRemove(role.id)}
                                                className="h-8 px-2.5 text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                            >
                                                Remove
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            Remove Class Teacher Role
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5">
                            Remove <span className="font-semibold text-slate-900">{teacherName}</span>{" "}
                            from this class teacher appointment?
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
                            onClick={confirmRemove}
                            disabled={loading}
                            className="rounded-lg font-semibold bg-rose-600 hover:bg-rose-700 text-white h-9 px-4 text-xs"
                        >
                            {loading ? "Removing..." : "Remove Role"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
