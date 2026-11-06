"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
    assignBulkSubjectToTeacher,
    removeSubjectAssignment,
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
import { cn } from "@/lib/utils";

interface Placement {
    id: string;
    classId: string;
    armIds: string[];
}

interface SubjectBlock {
    id: string;
    subjectName: string;
    placements: Placement[];
}

function newBlock(): SubjectBlock {
    return {
        id: Math.random().toString(36).slice(2),
        subjectName: "",
        placements: [{ id: Math.random().toString(36).slice(2), classId: "", armIds: [] }],
    };
}

export function SubjectAssignmentSection({
    teacherProfileId,
    existingAssignments,
    allClasses,
    allSubjects,
    themePrimary = "#1d4ed8",
}: any) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [idToRemove, setIdToRemove] = useState<string | null>(null);

    const uniqueSubjectNames = (Array.from(
        new Set(allSubjects.map((s: any) => s.name))
    ) as string[]).sort();
    const [blocks, setBlocks] = useState<SubjectBlock[]>([newBlock()]);

    function addBlock() {
        setBlocks((prev) => [...prev, newBlock()]);
    }

    function removeBlock(blockId: string) {
        setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    }

    function setBlockSubject(blockId: string, name: string) {
        setBlocks((prev) =>
            prev.map((b) => (b.id === blockId ? { ...b, subjectName: name } : b))
        );
    }

    function addPlacement(blockId: string) {
        setBlocks((prev) =>
            prev.map((b) =>
                b.id === blockId
                    ? {
                          ...b,
                          placements: [
                              ...b.placements,
                              { id: Math.random().toString(36).slice(2), classId: "", armIds: [] },
                          ],
                      }
                    : b
            )
        );
    }

    function removePlacement(blockId: string, placementId: string) {
        setBlocks((prev) =>
            prev.map((b) =>
                b.id === blockId
                    ? { ...b, placements: b.placements.filter((p) => p.id !== placementId) }
                    : b
            )
        );
    }

    function updatePlacementClass(blockId: string, placementId: string, classId: string) {
        setBlocks((prev) =>
            prev.map((b) =>
                b.id === blockId
                    ? {
                          ...b,
                          placements: b.placements.map((p) =>
                              p.id === placementId ? { ...p, classId, armIds: [] } : p
                          ),
                      }
                    : b
            )
        );
    }

    function togglePlacementArm(
        blockId: string,
        placementId: string,
        targetArmId: string | "ALL"
    ) {
        setBlocks((prev) =>
            prev.map((b) => {
                if (b.id !== blockId) return b;
                return {
                    ...b,
                    placements: b.placements.map((p) => {
                        if (p.id !== placementId) return p;
                        if (targetArmId === "ALL") return { ...p, armIds: [] };
                        const nextArms = p.armIds.includes(targetArmId)
                            ? p.armIds.filter((a) => a !== targetArmId)
                            : [...p.armIds, targetArmId];
                        return { ...p, armIds: nextArms };
                    }),
                };
            })
        );
    }

    async function handleSaveAll() {
        const validBlocks = blocks.filter(
            (b) => b.subjectName && b.placements.some((p) => p.classId)
        );
        if (validBlocks.length === 0) {
            setError("Select at least one subject and target class before saving.");
            return;
        }

        setLoading(true);
        setError(null);
        let totalCount = 0;

        for (const block of validBlocks) {
            const payloadPlacements = block.placements
                .filter((p) => p.classId)
                .map((p) => ({
                    classId: p.classId,
                    classArmIds: p.armIds.length === 0 ? ["ALL"] : p.armIds,
                }));

            const res = await assignBulkSubjectToTeacher({
                teacherProfileId,
                subjectName: block.subjectName,
                placements: payloadPlacements,
            });

            if (res?.error) {
                setError(`"${block.subjectName}": ${res.error}`);
                setLoading(false);
                return;
            }
            totalCount += res.count || 0;
        }

        setBlocks([newBlock()]);
        toast.success(
            `${totalCount} subject allocation${totalCount === 1 ? "" : "s"} saved.`
        );
        setLoading(false);
        router.refresh();
    }

    function handleRemove(id: string) {
        setIdToRemove(id);
        setDeleteOpen(true);
    }

    async function confirmRemove() {
        if (!idToRemove) return;
        setLoading(true);
        const res = await removeSubjectAssignment(idToRemove, teacherProfileId);
        if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("Subject allocation removed.");
            router.refresh();
        }
        setDeleteOpen(false);
        setIdToRemove(null);
        setLoading(false);
    }

    const isValidToSubmit = blocks.some(
        (b) => b.subjectName && b.placements.some((p) => p.classId)
    );

    const groupedExisting = Object.values(
        existingAssignments.reduce((acc: any, asgn: any) => {
            const key = `${asgn.subjectId}-${asgn.classId}`;
            if (!acc[key]) {
                acc[key] = {
                    subject: asgn.subject,
                    class: asgn.class,
                    assignments: [],
                };
            }

            if (asgn.classArmId === null) {
                const clsInfo = allClasses.find((c: any) => c.id === asgn.classId);
                if (clsInfo?.arms?.length > 0) {
                    clsInfo.arms.forEach((arm: any) => {
                        acc[key].assignments.push({
                            ...asgn,
                            id: `${asgn.id}-${arm.id}`,
                            actualId: asgn.id,
                            classArm: arm,
                            isVirtual: true,
                        });
                    });
                } else {
                    acc[key].assignments.push({ ...asgn, actualId: asgn.id });
                }
            } else {
                acc[key].assignments.push({ ...asgn, actualId: asgn.id });
            }
            return acc;
        }, {} as any)
    );

    return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                    <h2 className="text-base font-bold text-slate-900">Subject Allocations</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Allocate subjects across one or more classes and arms in a single batch.
                    </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                    {existingAssignments.length} Assigned
                </span>
            </div>

            <div className="p-6 space-y-6">
                {/* Batch Staging Builder */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                            Add Subject Allocations
                        </h3>
                        <button
                            type="button"
                            onClick={addBlock}
                            className="text-xs font-semibold text-primary hover:underline"
                        >
                            + Add Another Subject
                        </button>
                    </div>

                    {error && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                            {error}
                        </div>
                    )}

                    <div className="space-y-3">
                        {blocks.map((block, idx) => (
                            <div
                                key={block.id}
                                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-600">
                                        Subject #{idx + 1}
                                    </span>
                                    {blocks.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => removeBlock(block.id)}
                                            className="text-xs font-medium text-slate-400 hover:text-rose-600"
                                        >
                                            Remove block
                                        </button>
                                    )}
                                </div>

                                <div>
                                    <select
                                        value={block.subjectName}
                                        onChange={(e) =>
                                            setBlockSubject(block.id, e.target.value)
                                        }
                                        className="w-full h-10 bg-white border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        <option value="">Select subject...</option>
                                        {uniqueSubjectNames.map((name) => (
                                            <option key={name} value={name}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2 pt-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Target Classes &amp; Arms
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => addPlacement(block.id)}
                                            className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                                        >
                                            + Add Class Row
                                        </button>
                                    </div>

                                    {block.placements.map((placement) => {
                                        const selectedClass = allClasses.find(
                                            (c: any) => c.id === placement.classId
                                        );
                                        const availableArms = selectedClass?.arms || [];
                                        const armLabel =
                                            placement.armIds.length === 0
                                                ? "All Arms"
                                                : placement.armIds.length === 1
                                                ? availableArms.find(
                                                      (a: any) => a.id === placement.armIds[0]
                                                  )?.name || "1 Arm"
                                                : `${placement.armIds.length} Arms Selected`;

                                        return (
                                            <div
                                                key={placement.id}
                                                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                                            >
                                                <div className="sm:col-span-6">
                                                    <select
                                                        value={placement.classId}
                                                        onChange={(e) =>
                                                            updatePlacementClass(
                                                                block.id,
                                                                placement.id,
                                                                e.target.value
                                                            )
                                                        }
                                                        className="w-full h-10 bg-slate-50 border border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                                                    >
                                                        <option value="">Choose class...</option>
                                                        {allClasses.map((c: any) => (
                                                            <option key={c.id} value={c.id}>
                                                                {c.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div
                                                    className={
                                                        block.placements.length > 1
                                                            ? "sm:col-span-5"
                                                            : "sm:col-span-6"
                                                    }
                                                >
                                                    <Popover>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                disabled={
                                                                    !placement.classId ||
                                                                    availableArms.length === 0
                                                                }
                                                                className="h-10 w-full justify-between bg-slate-50 border-slate-200 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-white"
                                                            >
                                                                <span className="truncate">
                                                                    {armLabel}
                                                                </span>
                                                                <span className="text-[11px] text-slate-400 ml-2">
                                                                    Select
                                                                </span>
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-56 p-2 rounded-xl shadow-lg border border-slate-200 bg-white z-50">
                                                            <div className="space-y-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        togglePlacementArm(
                                                                            block.id,
                                                                            placement.id,
                                                                            "ALL"
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        "w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors",
                                                                        placement.armIds.length ===
                                                                            0
                                                                            ? "bg-slate-900 text-white"
                                                                            : "text-slate-700 hover:bg-slate-100"
                                                                    )}
                                                                >
                                                                    <span>All Arms</span>
                                                                    {placement.armIds.length ===
                                                                        0 && <span>Selected</span>}
                                                                </button>

                                                                <div className="h-px bg-slate-100 my-1" />

                                                                {availableArms.map((arm: any) => {
                                                                    const checked =
                                                                        placement.armIds.includes(
                                                                            arm.id
                                                                        );
                                                                    return (
                                                                        <button
                                                                            key={arm.id}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                togglePlacementArm(
                                                                                    block.id,
                                                                                    placement.id,
                                                                                    arm.id
                                                                                )
                                                                            }
                                                                            className={cn(
                                                                                "w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors",
                                                                                checked
                                                                                    ? "bg-slate-100 text-slate-900 font-semibold"
                                                                                    : "text-slate-600 hover:bg-slate-50"
                                                                            )}
                                                                        >
                                                                            <span>{arm.name}</span>
                                                                            {checked && (
                                                                                <span className="text-[11px] text-primary font-semibold">
                                                                                    Included
                                                                                </span>
                                                                            )}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>

                                                {block.placements.length > 1 && (
                                                    <div className="sm:col-span-1 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                removePlacement(
                                                                    block.id,
                                                                    placement.id
                                                                )
                                                            }
                                                            className="text-xs font-medium text-slate-400 hover:text-rose-600 px-1.5 py-1"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center justify-end pt-1">
                        <Button
                            type="button"
                            onClick={handleSaveAll}
                            disabled={loading || !isValidToSubmit}
                            className="h-10 px-6 rounded-lg text-xs font-semibold text-white"
                            style={{ backgroundColor: themePrimary }}
                        >
                            {loading ? "Saving Allocations..." : "Save Subject Allocations"}
                        </Button>
                    </div>
                </div>

                {/* Active Subject Allocations Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Subject
                                </TableHead>
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Class Level
                                </TableHead>
                                <TableHead className="py-3 px-5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Assigned Arms (Click Remove to Unassign)
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100 bg-white">
                            {groupedExisting.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={3}
                                        className="py-10 text-center text-xs text-slate-500"
                                    >
                                        No subjects currently assigned to this teacher.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                groupedExisting.map((group: any) => (
                                    <TableRow
                                        key={`${group.subject.id}-${group.class.id}`}
                                        className="hover:bg-slate-50/60"
                                    >
                                        <TableCell className="px-5 py-3.5 text-sm font-semibold text-slate-900">
                                            {group.subject.name}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5 text-sm font-medium text-slate-700">
                                            {group.class.name}
                                        </TableCell>
                                        <TableCell className="px-5 py-3.5">
                                            <div className="flex flex-wrap gap-2">
                                                {group.assignments.map((asgn: any) => (
                                                    <span
                                                        key={asgn.id}
                                                        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800"
                                                    >
                                                        <span>
                                                            {asgn.classArm
                                                                ? asgn.classArm.name
                                                                : "General"}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemove(asgn.actualId)
                                                            }
                                                            title={
                                                                asgn.isVirtual
                                                                    ? "Removes whole-class allocation"
                                                                    : "Remove arm allocation"
                                                            }
                                                            className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors"
                                                        >
                                                            &times;
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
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
                            Remove Subject Allocation
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1.5">
                            Are you sure you want to remove this subject allocation from the teacher?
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
                            {loading ? "Removing..." : "Remove Allocation"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
