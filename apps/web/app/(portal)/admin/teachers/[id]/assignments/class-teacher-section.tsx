"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Layout, Plus, Trash2, Loader2, AlertCircle, ShieldCheck } from "lucide-react";
import { assignClassTeacher, removeClassTeacher, replaceClassTeacher } from "@/app/actions/admin-teachers";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

export function ClassTeacherSection({ 
    teacherProfileId, 
    teacherName,
    existingRoles, 
    allClasses 
}: any) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [conflict, setConflict] = useState<{ message: string; existingId: string } | null>(null);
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
            classArmId: selectedArmId === "NONE" ? null : selectedArmId
        };

        const res = force && conflict 
            ? await replaceClassTeacher(conflict.existingId, data)
            : await assignClassTeacher(data);

        if (res?.error) {
            if ((res as any).existingId) {
                setConflict({ message: res.error as string, existingId: (res as any).existingId });
            } else {
                setError(res.error);
            }
        } else {
            setSelectedClassId("");
            setSelectedArmId("NONE");
            toast.success("Role assigned successfully");
            router.push("/admin/teachers");
        }
        setLoading(false);
    }

    async function handleRemove(id: string) {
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
            toast.success("Role removed");
        }
        setDeleteOpen(false);
        setIdToRemove(null);
        setLoading(false);
    }

    return (
        <Card className="shadow-lg border-slate-200 overflow-hidden rounded-2xl">
            <CardHeader className="bg-white border-b px-8 py-6">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-primary/10 text-primary rounded-xl">
                        <Layout className="h-6 w-6" />
                    </div>
                    <div>
                        <CardTitle className="text-xl font-extrabold text-slate-900">Class Teacher Assignment</CardTitle>
                        <CardDescription className="font-medium mt-1 italic text-slate-500">Designate this teacher as a "Class Teacher" for a specific class.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-8 space-y-8 bg-white">
                
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col gap-6">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest pl-1">Set as Class Teacher</h3>
                    
                    {error && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl flex items-center gap-2 text-sm font-medium">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    {conflict && (
                        <div className="bg-primary/10 border border-primary/30 p-4 rounded-xl space-y-3">
                            <div className="flex items-center gap-2 text-sm font-bold text-indigo-900">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                Conflict Detected
                            </div>
                            <p className="text-sm text-indigo-800 font-medium">{conflict.message}</p>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={() => handleAssign(true)} disabled={loading} className="bg-primary hover:bg-primary/90 font-bold text-xs h-8">
                                    Replace Current Teacher
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setConflict(null)} disabled={loading} className="font-bold text-xs h-8 text-indigo-900">
                                    Cancel
                                </Button>
                            </div>
                        </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-3 items-end">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Class</label>
                            <Select 
                                value={selectedClassId} 
                                onValueChange={(v) => {
                                    setSelectedClassId(v);
                                    setSelectedArmId("NONE");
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
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Arm (Optional)</label>
                            <Select 
                                value={selectedArmId} 
                                onValueChange={setSelectedArmId}
                                disabled={!selectedClassId || arms.length === 0}
                            >
                                <SelectTrigger className="h-11 bg-white border-slate-200 rounded-xl text-slate-900">
                                    <SelectValue placeholder="No Arm" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="NONE">No Arm</SelectItem>
                                    {arms.map((a: any) => (
                                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button 
                            onClick={() => handleAssign(false)} 
                            disabled={loading || !selectedClassId || !!conflict}
                            className="h-11 rounded-xl bg-slate-900 text-white font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 transition-all flex items-center gap-2"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                            Assign Role
                        </Button>
                    </div>
                </div>

                <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Role Name</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Class</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest">Arm</TableHead>
                                <TableHead className="font-bold text-slate-500 py-4 px-6 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {existingRoles.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium italic">
                                        No class teacher roles assigned.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                existingRoles.map((role: any) => (
                                    <TableRow key={role.id} className="hover:bg-slate-50 transition-colors group">
                                        <TableCell className="font-black text-primary px-6 py-4 uppercase text-xs tracking-wider">
                                            Class Teacher
                                        </TableCell>
                                        <TableCell className="font-bold text-slate-900 px-6 py-4">
                                            {role.class.name}
                                        </TableCell>
                                        <TableCell className="px-6 py-4">
                                            {role.classArm ? (
                                                <Badge className="bg-primary/10 text-primary border-none font-black text-[10px] rounded-md uppercase tracking-wider">
                                                    {role.classArm.name}
                                                </Badge>
                                            ) : (
                                                <span className="text-slate-400 text-xs italic">N/A</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right px-6 py-4">
                                            <Button 
                                                variant="ghost" 
                                                size="icon" 
                                                onClick={() => handleRemove(role.id)}
                                                className="h-8 w-8 text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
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
                            <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Remove Role?</DialogTitle>
                        </DialogHeader>
                        <div className="p-8 pt-4">
                            <p className="text-slate-500 font-medium leading-relaxed">
                                Are you sure you want to remove <span className="font-black text-slate-900 underline decoration-rose-200 underline-offset-4">{teacherName}</span> as a Class Teacher? 
                                This action cannot be undone.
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
