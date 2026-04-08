"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { BookOpen, Plus, Trash2, Loader2, AlertCircle, ChevronDown, Check } from "lucide-react";
import { assignSubjectToTeacher, removeSubjectAssignment } from "@/app/actions/admin-teachers";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

export function SubjectAssignmentSection({ 
    teacherProfileId, 
    existingAssignments, 
    allClasses, 
    allSubjects 
}: any) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [idToRemove, setIdToRemove] = useState<string | null>(null);
    
    // Form state
    const [selectedClassId, setSelectedClassId] = useState<string>("");
    const [selectedArmIds, setSelectedArmIds] = useState<string[]>([]); // Array of IDs or empty for none
    const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");

    // Filtered subjects based on class
    const filteredSubjects = allSubjects.filter((sub: any) => {
        if (!selectedClassId) return false;
        return sub.classId === selectedClassId;
    });

    const selectedClass = allClasses.find((c: any) => c.id === selectedClassId);
    const arms = selectedClass?.arms || [];

    function toggleArm(id: string | "ALL") {
        if (id === "ALL") {
            setSelectedArmIds([]); // "ALL" is the default empty state
            return;
        }

        setSelectedArmIds(prev => {
            if (prev.includes(id)) {
                return prev.filter(armId => armId !== id);
            }
            return [...prev, id];
        });
    }

    async function handleAdd() {
        if (!selectedClassId || !selectedSubjectId) return;
        setLoading(true);
        setError(null);

        // Map empty selectedArmIds to ["ALL"] for the backend logic if needed, 
        // but backend handles empty as null/ALL anyway.
        const res = await assignSubjectToTeacher({
            teacherProfileId,
            subjectId: selectedSubjectId,
            classId: selectedClassId,
            classArmIds: selectedArmIds.length === 0 ? ["ALL"] : selectedArmIds
        });

        if (res?.error) {
            setError(res.error);
        } else {
            // Reset form
            setSelectedSubjectId("");
            setSelectedArmIds([]);
            toast.success(`Subject assigned to ${res.count || 0} groups successfully`);
        }
        setLoading(false);
    }

    // Determine Arm label
    const armLabel = selectedArmIds.length === 0 
        ? "All Arms" 
        : selectedArmIds.length === 1 
            ? arms.find((a: any) => a.id === selectedArmIds[0])?.name || "1 Arm Selected"
            : `${selectedArmIds.length} Arms Selected`;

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

    return (
        <Card className="shadow-lg border-slate-200 overflow-hidden rounded-2xl">
            <CardHeader className="bg-white border-b px-8 py-6">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <CardTitle className="text-xl font-extrabold text-slate-900">Subject Assignments</CardTitle>
                        <CardDescription className="font-medium mt-1 italic text-slate-500">Define what subjects this teacher teaches and in which classes.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8 bg-white">
                
                {/* Add Form */}
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col gap-6">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest pl-1">Assign New Subject</h3>
                    
                    {error && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl flex items-center gap-2 text-sm font-medium animate-in slide-in-from-top-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-4 items-end">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Class</label>
                            <Select 
                                value={selectedClassId} 
                                onValueChange={(v) => {
                                    setSelectedClassId(v);
                                    setSelectedArmIds([]);
                                    setSelectedSubjectId("");
                                }}
                            >
                                <SelectTrigger className="h-11 bg-white border-slate-200 rounded-xl text-slate-900">
                                    <SelectValue placeholder="Select Class" />
                                </SelectTrigger>
                                <SelectContent>
                                    {allClasses.map((c: any) => (
                                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Arm(s)</label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button 
                                        variant="outline" 
                                        disabled={!selectedClassId || arms.length === 0}
                                        className="h-11 w-full justify-between bg-white border-slate-200 rounded-xl px-3 font-normal text-slate-600 hover:bg-slate-50"
                                    >
                                        <span className="truncate">{armLabel}</span>
                                        <ChevronDown className="h-4 w-4 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2 rounded-xl shadow-xl border-slate-100">
                                    <div className="space-y-1">
                                        <div 
                                            className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                                            onClick={() => toggleArm("ALL")}
                                        >
                                            <div className={cn(
                                                "h-4 w-4 rounded-sm border border-slate-300 flex items-center justify-center transition-colors",
                                                selectedArmIds.length === 0 ? "bg-primary border-primary" : "bg-white"
                                            )}>
                                                {selectedArmIds.length === 0 && <Check className="h-3 w-3 text-white" />}
                                            </div>
                                            <span className="text-sm font-bold text-slate-700">All Arms</span>
                                        </div>
                                        
                                        <div className="h-px bg-slate-100 my-1" />
                                        
                                        {arms.map((arm: any) => (
                                            <div 
                                                key={arm.id}
                                                className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                                                onClick={() => toggleArm(arm.id)}
                                            >
                                                <Checkbox 
                                                    checked={selectedArmIds.includes(arm.id)} 
                                                    onChange={() => {}} // Controlled via onClick div
                                                    onClick={(e) => e.stopPropagation()} 
                                                />
                                                <span className="text-sm font-medium text-slate-600">{arm.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </PopoverContent>
                            </Popover>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Subject</label>
                            <Select 
                                value={selectedSubjectId} 
                                onValueChange={setSelectedSubjectId}
                                disabled={!selectedClassId}
                            >
                                <SelectTrigger className="h-11 bg-white border-slate-200 rounded-xl text-slate-900">
                                    <SelectValue placeholder="Select Subject" />
                                </SelectTrigger>
                                <SelectContent>
                                    {filteredSubjects.length === 0 ? (
                                        <SelectItem value="null" disabled>No subjects found for this class</SelectItem>
                                    ) : (
                                        filteredSubjects.map((s: any) => (
                                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                                        ))
                                    )}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button 
                            onClick={handleAdd} 
                            disabled={loading || !selectedClassId || !selectedSubjectId}
                            className="h-11 rounded-xl bg-slate-900 text-white font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 transition-all active:scale-95 flex items-center gap-2"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                            Add Assignment
                        </Button>
                    </div>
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
                                        No subjects assigned yet. Use the form above to add one.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                // Group assignments by subject + class
                                Object.values(existingAssignments.reduce((acc: any, asgn: any) => {
                                    const key = `${asgn.subjectId}-${asgn.classId}`;
                                    if (!acc[key]) {
                                        acc[key] = {
                                            subject: asgn.subject,
                                            class: asgn.class,
                                            assignments: []
                                        };
                                    }

                                    // Expand "All Arms" (null) records into individual virtual entries for the UI
                                    if (asgn.classArmId === null) {
                                        const clsInfo = allClasses.find((c: any) => c.id === asgn.classId);
                                        if (clsInfo && clsInfo.arms && clsInfo.arms.length > 0) {
                                            clsInfo.arms.forEach((arm: any) => {
                                                acc[key].assignments.push({
                                                    ...asgn,
                                                    id: `${asgn.id}-${arm.id}`, // unique UI key
                                                    actualId: asgn.id, // reference for deletion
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
                                                            "bg-indigo-50/50 border-indigo-100 text-indigo-700"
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
