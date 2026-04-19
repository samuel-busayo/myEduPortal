"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { BookOpen, Plus, Trash2, Loader2, AlertCircle, ChevronDown, Check, Layers, BookMarked } from "lucide-react";
import { assignBulkSubjectToTeacher, removeSubjectAssignment } from "@/app/actions/admin-teachers";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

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
    return { id: Math.random().toString(36), subjectName: "", placements: [{ id: Math.random().toString(36), classId: "", armIds: [] }] };
}

export function SubjectAssignmentSection({ 
    teacherProfileId, 
    existingAssignments, 
    allClasses, 
    allSubjects 
}: any) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [idToRemove, setIdToRemove] = useState<string | null>(null);
    
    const uniqueSubjectNames = Array.from(new Set(allSubjects.map((s: any) => s.name))) as string[];
    const [blocks, setBlocks] = useState<SubjectBlock[]>([newBlock()]);

    // ── Block-level helpers ──────────────────────────────────────
    function addBlock() {
        setBlocks(prev => [...prev, newBlock()]);
    }

    function removeBlock(blockId: string) {
        setBlocks(prev => prev.filter(b => b.id !== blockId));
    }

    function setBlockSubject(blockId: string, name: string) {
        setBlocks(prev => prev.map(b => b.id === blockId ? { ...b, subjectName: name } : b));
    }

    // ── Placement-level helpers ──────────────────────────────────
    function addPlacement(blockId: string) {
        setBlocks(prev => prev.map(b => b.id === blockId
            ? { ...b, placements: [...b.placements, { id: Math.random().toString(36), classId: "", armIds: [] }] }
            : b
        ));
    }

    function removePlacement(blockId: string, placementId: string) {
        setBlocks(prev => prev.map(b => b.id === blockId
            ? { ...b, placements: b.placements.filter(p => p.id !== placementId) }
            : b
        ));
    }

    function updatePlacementClass(blockId: string, placementId: string, classId: string) {
        setBlocks(prev => prev.map(b => b.id === blockId
            ? { ...b, placements: b.placements.map(p => p.id === placementId ? { ...p, classId, armIds: [] } : p) }
            : b
        ));
    }

    function togglePlacementArm(blockId: string, placementId: string, targetArmId: string | "ALL") {
        setBlocks(prev => prev.map(b => {
            if (b.id !== blockId) return b;
            return {
                ...b, placements: b.placements.map(p => {
                    if (p.id !== placementId) return p;
                    if (targetArmId === "ALL") return { ...p, armIds: [] };
                    const newArms = p.armIds.includes(targetArmId)
                        ? p.armIds.filter(a => a !== targetArmId)
                        : [...p.armIds, targetArmId];
                    return { ...p, armIds: newArms };
                })
            };
        }));
    }

    // ── Submit ───────────────────────────────────────────────────
    async function handleDepositAll() {
        const validBlocks = blocks.filter(b => b.subjectName && b.placements.some(p => p.classId));
        if (validBlocks.length === 0) {
            setError("Please configure at least one subject with a class target.");
            return;
        }

        setLoading(true);
        setError(null);
        let totalCount = 0;

        for (const block of validBlocks) {
            const payloadPlacements = block.placements
                .filter(p => p.classId)
                .map(p => ({ classId: p.classId, classArmIds: p.armIds.length === 0 ? ["ALL"] : p.armIds }));

            const res = await assignBulkSubjectToTeacher({
                teacherProfileId,
                subjectName: block.subjectName,
                placements: payloadPlacements
            });

            if (res?.error) {
                setError(`"${block.subjectName}": ${res.error}`);
                setLoading(false);
                return;
            }
            totalCount += res.count || 0;
        }

        setBlocks([newBlock()]);
        toast.success(`${totalCount} assignment(s) saved across ${validBlocks.length} subject(s)!`);
        setLoading(false);
        router.push("/admin/teachers");
    }

    async function handleRemove(id: string) {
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
            toast.success("Assignment removed");
        }
        setDeleteOpen(false);
        setIdToRemove(null);
        setLoading(false);
    }

    const isValidToSubmit = blocks.some(b => b.subjectName && b.placements.some(p => p.classId));

    return (
        <Card className="shadow-lg border-slate-200 overflow-hidden rounded-2xl">
            <CardHeader className="bg-white border-b px-8 py-6">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-primary/10 text-primary rounded-xl">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <CardTitle className="text-xl font-extrabold text-slate-900">Subject Assignments</CardTitle>
                        <CardDescription className="font-medium mt-1 italic text-slate-500">Assign one or more subjects across multiple classes and arms in a single batch.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8 bg-white">
                
                {/* Staging Form */}
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 flex flex-col gap-5">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest pl-1">Batch Assignment Staging Form</h3>
                    </div>

                    {error && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl flex items-center gap-2 text-sm font-medium animate-in slide-in-from-top-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    {/* Subject Blocks */}
                    <div className="flex flex-col gap-4">
                        {blocks.map((block, blockIndex) => (
                            <div key={block.id} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                {/* Block Header */}
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="h-6 w-6 rounded-full bg-primary/10 text-primary text-[10px] font-black flex items-center justify-center">
                                            {blockIndex + 1}
                                        </div>
                                        <span className="text-xs font-black text-slate-500 uppercase tracking-widest">Subject</span>
                                    </div>
                                    {blocks.length > 1 && (
                                        <button onClick={() => removeBlock(block.id)} className="text-slate-300 hover:text-rose-400 transition-colors p-1 rounded-lg hover:bg-rose-50">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>

                                {/* Subject Selector */}
                                <Select value={block.subjectName} onValueChange={(v) => setBlockSubject(block.id, v)}>
                                    <SelectTrigger className="h-11 bg-white border-slate-200 rounded-xl text-slate-900 font-bold">
                                        <SelectValue placeholder="Which subject is being assigned?" />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-72">
                                        {uniqueSubjectNames.map((name) => (
                                            <SelectItem key={name} value={name} className="font-semibold">{name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {/* Class + Arm Placements */}
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between px-1">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Classes</span>
                                        <Button variant="ghost" size="sm" onClick={() => addPlacement(block.id)} className="h-6 text-[10px] font-bold text-primary hover:bg-primary/10 rounded-lg px-2">
                                            <Plus className="h-3 w-3 mr-1" /> Add Class
                                        </Button>
                                    </div>

                                    {block.placements.map((placement) => {
                                        const selectedClass = allClasses.find((c: any) => c.id === placement.classId);
                                        const availableArms = selectedClass?.arms || [];
                                        const armLabel = placement.armIds.length === 0
                                            ? "All Arms"
                                            : placement.armIds.length === 1
                                                ? availableArms.find((a: any) => a.id === placement.armIds[0])?.name || "1 Arm"
                                                : `${placement.armIds.length} Arms`;

                                        return (
                                            <div key={placement.id} className="flex gap-2 items-center">
                                                <div className="flex-1">
                                                    <Select value={placement.classId} onValueChange={(v) => updatePlacementClass(block.id, placement.id, v)}>
                                                        <SelectTrigger className="h-10 bg-slate-50 border-slate-200 rounded-xl text-slate-900 text-sm">
                                                            <SelectValue placeholder="Choose Class" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {allClasses.map((c: any) => (
                                                                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                <div className="flex-1">
                                                    <Popover>
                                                        <PopoverTrigger asChild>
                                                            <Button
                                                                variant="outline"
                                                                disabled={!placement.classId || availableArms.length === 0}
                                                                className="h-10 w-full justify-between bg-slate-50 border-slate-200 rounded-xl px-3 font-normal text-slate-600 hover:bg-white text-sm"
                                                            >
                                                                <span className="truncate">{armLabel}</span>
                                                                <ChevronDown className="h-4 w-4 opacity-40 shrink-0" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-52 p-2 rounded-xl shadow-xl border-slate-100 z-50">
                                                            <div className="space-y-1">
                                                                {/* All Arms option */}
                                                                <div
                                                                    className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer select-none transition-colors"
                                                                    onClick={() => togglePlacementArm(block.id, placement.id, "ALL")}
                                                                >
                                                                    <div className={cn(
                                                                        "h-4 w-4 rounded-sm border flex items-center justify-center transition-colors shrink-0",
                                                                        placement.armIds.length === 0 ? "bg-primary border-primary" : "bg-white border-slate-300"
                                                                    )}>
                                                                        {placement.armIds.length === 0 && <Check className="h-3 w-3 text-white" />}
                                                                    </div>
                                                                    <span className="text-sm font-bold text-slate-700">All Arms</span>
                                                                </div>

                                                                <div className="h-px bg-slate-100 my-1" />

                                                                {availableArms.map((arm: any) => (
                                                                    <div
                                                                        key={arm.id}
                                                                        className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer select-none transition-colors"
                                                                        onClick={() => togglePlacementArm(block.id, placement.id, arm.id)}
                                                                    >
                                                                        <div className={cn(
                                                                            "h-4 w-4 rounded-sm border flex items-center justify-center transition-colors shrink-0",
                                                                            placement.armIds.includes(arm.id) ? "bg-primary border-primary" : "bg-white border-slate-300"
                                                                        )}>
                                                                            {placement.armIds.includes(arm.id) && <Check className="h-3 w-3 text-white" />}
                                                                        </div>
                                                                        <span className="text-sm font-medium text-slate-600">{arm.name}</span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>

                                                {block.placements.length > 1 && (
                                                    <button
                                                        onClick={() => removePlacement(block.id, placement.id)}
                                                        className="h-10 w-10 shrink-0 flex items-center justify-center text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Add Another Subject */}
                    <Button
                        variant="outline"
                        onClick={addBlock}
                        className="w-full h-11 border-dashed border-slate-300 text-slate-500 font-bold rounded-xl hover:border-primary hover:text-primary hover:bg-primary/5 transition-all"
                    >
                        <BookMarked className="mr-2 h-4 w-4" /> Add Another Subject
                    </Button>

                    {/* Deposit All */}
                    <Button
                        onClick={handleDepositAll}
                        disabled={loading || !isValidToSubmit}
                        className="h-12 rounded-xl bg-primary shadow-lg shadow-primary/20 text-white font-black uppercase tracking-widest hover:bg-primary/90 transition-all active:scale-95 flex items-center gap-2"
                    >
                        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Layers className="h-5 w-5" />}
                        Save Assignments
                    </Button>
                </div>


                {/* Assignments Table */}
                <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Subject</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Class</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Arm(s)</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {existingAssignments.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium italic">
                                        No subjects assigned yet. Use the staging form above to add blocks.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                Object.values(existingAssignments.reduce((acc: any, asgn: any) => {
                                    const key = `${asgn.subjectId}-${asgn.classId}`;
                                    if (!acc[key]) {
                                        acc[key] = {
                                            subject: asgn.subject,
                                            class: asgn.class,
                                            assignments: []
                                        };
                                    }

                                    if (asgn.classArmId === null) {
                                        const clsInfo = allClasses.find((c: any) => c.id === asgn.classId);
                                        if (clsInfo && clsInfo.arms && clsInfo.arms.length > 0) {
                                            clsInfo.arms.forEach((arm: any) => {
                                                acc[key].assignments.push({
                                                    ...asgn,
                                                    id: `${asgn.id}-${arm.id}`,
                                                    actualId: asgn.id,
                                                    classArm: arm,
                                                    isVirtual: true
                                                });
                                            });
                                        } else {
                                            acc[key].assignments.push({ ...asgn, actualId: asgn.id });
                                        }
                                    } else {
                                        acc[key].assignments.push({ ...asgn, actualId: asgn.id });
                                    }
                                    
                                    return acc;
                                }, {} as any)).map((group: any) => (
                                    <TableRow key={`${group.subject.id}-${group.class.id}`} className="hover:bg-slate-50 transition-colors group">
                                        <TableCell className="font-extrabold text-slate-900 px-6 py-5">
                                            {group.subject.name}
                                        </TableCell>
                                        <TableCell className="font-bold text-slate-600 px-6 py-5">
                                            {group.class.name}
                                        </TableCell>
                                        <TableCell className="px-6 py-5">
                                            <div className="flex flex-wrap gap-2">
                                                {group.assignments.map((asgn: any) => (
                                                    <div 
                                                        key={asgn.id} 
                                                        className={cn(
                                                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all hover:bg-white hover:shadow-sm group/badge",
                                                            "bg-primary/10/50 border-primary/20 text-indigo-700"
                                                        )}
                                                    >
                                                        <span className="font-black text-[10px] uppercase tracking-wider">
                                                            {asgn.classArm ? asgn.classArm.name : "Unassigned"}
                                                        </span>
                                                        <button 
                                                            onClick={() => handleRemove(asgn.actualId)}
                                                            className="transition-colors p-0.5 rounded-md hover:bg-rose-50 hover:text-rose-500"
                                                            title={asgn.isVirtual ? "Remove 'All Arms' assignment" : "Remove this assignment"}
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right px-6 py-5">
                                            <span className="text-[10px] font-black uppercase text-slate-300 tracking-tighter italic">
                                                {group.assignments.length} assigned
                                            </span>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Delete Confirmation Dialog */}
                <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                    <DialogContent className="sm:max-w-[400px] border-none shadow-2xl rounded-3xl overflow-hidden p-0">
                        <div className="h-1.5 bg-rose-500 w-full" />
                        <DialogHeader className="p-8 pb-0">
                            <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Remove Assignment?</DialogTitle>
                        </DialogHeader>
                        <div className="p-8 pt-4">
                            <p className="text-slate-500 font-medium leading-relaxed">
                                Are you sure you want to remove this subject assignment? This action cannot be undone.
                            </p>
                        </div>
                        <DialogFooter className="p-8 pt-0 flex gap-2">
                            <Button 
                                variant="ghost" 
                                onClick={() => setDeleteOpen(false)} 
                                className="flex-1 rounded-xl font-bold text-slate-400 hover:bg-slate-50 h-12"
                            >
                                No, keep it
                            </Button>
                            <Button
                                onClick={confirmRemove}
                                disabled={loading}
                                className="flex-1 rounded-xl font-bold bg-rose-600 hover:bg-rose-700 text-white h-12 shadow-lg shadow-rose-200 transition-all active:scale-95"
                            >
                                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                Yes, Remove
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

            </CardContent>
        </Card>
    );
}
