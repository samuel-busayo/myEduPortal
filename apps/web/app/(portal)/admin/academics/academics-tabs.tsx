"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Calendar, Layers, BookOpen, Plus, Trash2, CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { createSession, toggleSessionStatus, deleteSession, updateSession, createTerm } from "@/app/actions/admin-academics";
import { createClass, toggleClassStatus, updateClass, createClassArm, updateClassArm, createSubject, toggleSubjectStatus, updateSubject, deleteClass, deleteClassArm } from "@/app/actions/admin-academics";

export function AcademicsTabs({ sessions, classes, subjects }: any) {
    const [activeTab, setActiveTab] = useState('sessions');

    return (
        <div className="space-y-6">
            <div className="flex p-1 bg-slate-100 rounded-2xl w-fit border border-slate-200">
                {[
                    { id: 'sessions', label: 'Sessions & Terms', icon: Calendar },
                    { id: 'classes', label: 'Classes & Arms', icon: Layers },
                    { id: 'subjects', label: 'Subjects', icon: BookOpen },
                ].map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold transition-all duration-300",
                                isActive 
                                    ? "bg-white text-primary shadow-sm" 
                                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                            )}
                        >
                            <Icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-slate-400")} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="animate-in fade-in slide-in-from-top-2 duration-500">
                {activeTab === 'sessions' && <SessionsTab sessions={sessions} />}
                {activeTab === 'classes' && <ClassesTab classes={classes} />}
                {activeTab === 'subjects' && <SubjectsTab subjects={subjects} classes={classes} />}
            </div>
        </div>
    );
}

function SessionsTab({ sessions }: any) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [isActive, setIsActive] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
        if (!name.trim() || !startDate || !endDate) return;
        setLoading(true);
        await createSession(name.trim(), new Date(startDate), new Date(endDate), isActive);
        setName(""); setStartDate(""); setEndDate(""); setIsActive(false);
        setLoading(false);
        setOpen(false);
    };

    return (
        <div className="space-y-6">
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Create Academic Session</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Session Name</Label>
                            <Input
                                placeholder="e.g. 2026/2027"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                className="h-10"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Start Date</Label>
                                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-10" />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">End Date</Label>
                                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-10" />
                            </div>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                            <div>
                                <p className="text-sm font-bold text-slate-700">Set as Active Session</p>
                                <p className="text-[11px] text-slate-400">Only one session can be active at a time</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsActive(v => !v)}
                                className={cn(
                                    "relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300 focus:outline-none",
                                    isActive ? "bg-primary" : "bg-slate-300"
                                )}
                            >
                                <span className={cn(
                                    "inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300 shadow",
                                    isActive ? "translate-x-6" : "translate-x-1"
                                )} />
                            </button>
                        </div>
                        {isActive && (
                            <p className="text-[11px] text-amber-600 font-semibold bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                ⚠ This will deactivate the current active session.
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl">Cancel</Button>
                        <Button onClick={handleCreate} disabled={loading || !name || !startDate || !endDate} className="rounded-xl font-bold bg-primary text-white">
                            {loading ? "Creating..." : "Create Session"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden">
                <CardHeader className="bg-white border-b px-8 py-6 flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-xl font-black text-slate-900">Academic Sessions</CardTitle>
                        <CardDescription className="font-semibold text-slate-500 italic">Timeline management for the entire institution.</CardDescription>
                    </div>
                    <Button onClick={() => setOpen(true)} className="rounded-xl font-bold bg-primary hover:bg-primary/95 text-white h-10 px-5">
                        <Plus className="h-4 w-4 mr-2" /> New Session
                    </Button>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 text-slate-600">
                                <TableHead className="font-bold px-8 py-4 uppercase text-xs tracking-wider">Session Target</TableHead>
                                <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Status</TableHead>
                                <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Terms Configuration</TableHead>
                                <TableHead className="text-right font-bold px-8 py-4 uppercase text-xs tracking-wider">Controls</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sessions.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-500 italic font-medium">No sessions found. Click &quot;New Session&quot; to get started.</TableCell>
                                </TableRow>
                            ) : sessions.map((session: any) => (
                                <SessionRow key={session.id} session={session} />
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

function SessionRow({ session }: { session: any }) {
    const [openEdit, setOpenEdit] = useState(false);
    const [editName, setEditName] = useState(session.name);
    const [editStart, setEditStart] = useState<string>(
        session.startDate ? new Date(session.startDate).toISOString().split('T')[0] || "" : ""
    );
    const [editEnd, setEditEnd] = useState<string>(
        session.endDate ? new Date(session.endDate).toISOString().split('T')[0] || "" : ""
    );
    const [loading, setLoading] = useState(false);

    const handleUpdate = async () => {
        if (!editName.trim() || !editStart || !editEnd) return;
        setLoading(true);
        await updateSession(session.id, editName.trim(), new Date(editStart), new Date(editEnd));
        setLoading(false);
        setOpenEdit(false);
    };

    return (
        <TableRow className="hover:bg-slate-50 border-b border-slate-100 group transition-all duration-300">
            <TableCell className="font-bold text-slate-900 px-8 py-5">
                <div className="flex items-center gap-3">
                    <div className={cn("h-2.5 w-2.5 rounded-full shrink-0", session.isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-300")} />
                    <div className="flex flex-col">
                        <span>{session.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium tracking-wider">
                            {session.startDate ? new Date(session.startDate).toLocaleDateString() : "—"} – {session.endDate ? new Date(session.endDate).toLocaleDateString() : "—"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center px-4 py-5">
                {session.isActive ? (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-100 font-bold px-3 py-1 rounded-lg uppercase text-[10px] tracking-widest ring-1 ring-emerald-500/20">Active Window</Badge>
                ) : (
                    <Badge variant="outline" className="text-slate-400 border-slate-200 font-bold px-3 py-1 rounded-lg uppercase text-[10px] tracking-widest italic opacity-50">Inactive</Badge>
                )}
            </TableCell>
            <TableCell className="text-center px-4 py-3">
                <div className="flex flex-col items-center gap-1">
                    {session.terms.map((t: any) => (
                        <Badge key={t.id} variant="secondary" className={cn("text-[9px] uppercase tracking-wider", t.isActive && "bg-emerald-100 text-emerald-700")}>
                            {t.name} Term {t.isActive && "(Active)"}
                        </Badge>
                    ))}
                    {session.terms.length === 0 && <span className="text-xs text-slate-400 italic">No terms mapped</span>}
                </div>
            </TableCell>
            <TableCell className="text-right px-8 py-5">
                <div className="flex flex-col gap-3 items-end">
                    <div className="flex gap-2">
                        {!session.isActive && (
                            <Button onClick={() => toggleSessionStatus(session.id, true)} size="sm" className="h-7 px-3 rounded-md font-bold text-[10px] uppercase">
                                Activate
                            </Button>
                        )}
                        <Button onClick={() => setOpenEdit(true)} variant="outline" size="sm" className="h-7 px-3 rounded-md font-bold text-[10px] uppercase text-slate-500 hover:text-slate-900">
                            Edit
                        </Button>
                        <Button onClick={() => deleteSession(session.id)} variant="outline" size="sm" className="h-7 w-7 p-0 rounded-md bg-white text-rose-500 border-rose-100 hover:bg-rose-50">
                            <Trash2 className="h-3 w-3" />
                        </Button>
                    </div>
                    <div className="bg-slate-100 p-2 rounded-xl">
                        <AddTermForm sessionId={session.id} />
                    </div>
                </div>
            </TableCell>

            {/* Edit Dialog */}
            <Dialog open={openEdit} onOpenChange={setOpenEdit}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Edit Academic Session</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Session Name</Label>
                            <Input
                                placeholder="e.g. 2026/2027"
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                className="h-10"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Start Date</Label>
                                <Input type="date" value={editStart} onChange={e => setEditStart(e.target.value)} className="h-10" />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">End Date</Label>
                                <Input type="date" value={editEnd} onChange={e => setEditEnd(e.target.value)} className="h-10" />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpenEdit(false)} className="rounded-xl">Cancel</Button>
                        <Button onClick={handleUpdate} disabled={loading || !editName || !editStart || !editEnd} className="rounded-xl font-bold bg-primary text-white">
                            {loading ? "Saving..." : "Save Changes"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </TableRow>
    );
}

function AddTermForm({ sessionId }: { sessionId: string }) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(false);

    const handleAdd = async () => {
        if (!name || !startDate || !endDate) return;
        setLoading(true);
        await createTerm(name, sessionId, new Date(startDate), new Date(endDate));
        setName(""); setStartDate(""); setEndDate("");
        setLoading(false);
        setOpen(false);
    };

    if (!open) {
        return (
            <Button onClick={() => setOpen(true)} size="sm" className="h-7 px-3 rounded-md bg-slate-700 text-white text-[10px] uppercase tracking-wider">
                <Plus className="h-3 w-3 mr-1" /> Add Term
            </Button>
        );
    }

    return (
        <div className="flex flex-col gap-2 p-2 bg-white rounded-xl border border-slate-200 shadow-sm min-w-[280px]">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">New Term</p>
            <select value={name} onChange={e => setName(e.target.value)} className="h-8 text-xs px-2 rounded-lg border border-slate-200 bg-white">
                <option value="" disabled>Select Term</option>
                <option value="FIRST">First Term</option>
                <option value="SECOND">Second Term</option>
                <option value="THIRD">Third Term</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Start Date</p>
                    <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-7 text-[10px] px-2" />
                </div>
                <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase text-slate-400">End Date</p>
                    <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-7 text-[10px] px-2" />
                </div>
            </div>
            <div className="flex gap-2">
                <Button onClick={() => setOpen(false)} variant="ghost" size="sm" className="h-7 flex-1 text-[10px] text-slate-400">Cancel</Button>
                <Button onClick={handleAdd} disabled={loading || !name || !startDate || !endDate} size="sm" className="h-7 flex-1 text-[10px] bg-slate-800 text-white">
                    {loading ? "Saving..." : "Save Term"}
                </Button>
            </div>
        </div>
    );
}

function ClassesTab({ classes }: any) {
    const [open, setOpen] = useState(false);
    const [className, setClassName] = useState("");
    const [numArms, setNumArms] = useState<number | "">("");
    const [arms, setArms] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    const handleNumArmsChange = (val: string) => {
        const count = parseInt(val);
        if (isNaN(count) || count < 0) {
            setNumArms("");
            setArms([]);
            return;
        }
        setNumArms(count);
        
        setArms(prev => {
            const newArms = [...prev];
            if (count > newArms.length) {
                while (newArms.length < count) newArms.push("");
            } else if (count < newArms.length) {
                newArms.length = count;
            }
            return newArms;
        });
    };

    const handleArmNameChange = (index: number, val: string) => {
        setArms(prev => {
            const newArms = [...prev];
            newArms[index] = val;
            return newArms;
        });
    };

    const handleCreate = async () => {
        if (!className.trim()) return;
        setLoading(true);
        const validArms = arms.filter(a => a.trim() !== "");
        await createClass(className.trim(), validArms);
        setClassName("");
        setNumArms("");
        setArms([]);
        setLoading(false);
        setOpen(false);
    };

    return (
        <div className="space-y-6">
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Add New Class</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Class Name</Label>
                            <Input
                                placeholder="e.g. JSS1"
                                value={className}
                                onChange={e => setClassName(e.target.value)}
                                className="h-10"
                            />
                        </div>
                        <div className="space-y-1.5 pt-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Number of Arms</Label>
                            <Input
                                type="number"
                                min="0"
                                placeholder="e.g. 3"
                                value={numArms}
                                onChange={e => handleNumArmsChange(e.target.value)}
                                className="h-10"
                            />
                        </div>
                        {arms.length > 0 && (
                            <div className="space-y-3 pt-2 p-4 bg-slate-50 rounded-xl border border-slate-100 mt-2">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Name your Arms</Label>
                                {arms.map((armName, idx) => (
                                    <div key={idx} className="flex items-center gap-3">
                                        <div className="h-7 w-7 rounded-full bg-slate-200 text-slate-500 text-[10px] flex items-center justify-center font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <Input
                                            placeholder={`Arm ${idx + 1} Name (e.g. Science)`}
                                            value={armName}
                                            onChange={e => handleArmNameChange(idx, e.target.value)}
                                            className="h-9 flex-1"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl">Cancel</Button>
                        <Button onClick={handleCreate} disabled={loading || !className.trim()} className="rounded-xl font-bold bg-primary text-white">
                            {loading ? "Creating..." : "Save Class"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden text-slate-900">
                <CardHeader className="bg-white border-b px-8 py-6 flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-xl font-black">Classes & Arms</CardTitle>
                        <CardDescription className="font-semibold text-slate-500 italic">Manage your school's classes and their distinct arms.</CardDescription>
                    </div>
                    <Button onClick={() => setOpen(true)} className="rounded-xl font-bold bg-primary hover:bg-primary/95 text-white h-10 px-5 transition-all hover:scale-[1.02]">
                        <Plus className="h-4 w-4 mr-2" /> Add Class
                    </Button>
                </CardHeader>
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 text-slate-600">
                            <TableHead className="font-bold px-8 py-4 uppercase text-xs tracking-wider">Class Name</TableHead>
                            <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Arms</TableHead>
                            <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Status</TableHead>
                            <TableHead className="text-right font-bold px-8 py-4 uppercase text-xs tracking-wider">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {classes.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-32 text-center text-slate-500 italic font-medium">No classes configured. Add a class like JSS1 first.</TableCell>
                            </TableRow>
                        ) : classes.map((cls: any) => (
                            <ClassRow key={cls.id} cls={cls} />
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
        </div>
    );
}

function ClassRow({ cls }: any) {
    const [openEdit, setOpenEdit] = useState(false);
    const [editName, setEditName] = useState(cls.name);
    
    // Track localized edits for existing arms
    const [armEdits, setArmEdits] = useState<Record<string, string>>({});
    
    // Class Arm Add State
    const [newArmName, setNewArmName] = useState("");
    const [addingArm, setAddingArm] = useState(false);

    const handleUpdateClass = async () => {
        if (!editName.trim()) return;
        await updateClass(cls.id, editName.trim());
        setOpenEdit(false);
    };

    const handleUpdateArmName = async (armId: string) => {
        const newName = armEdits[armId];
        if (!newName || !newName.trim()) return;
        await updateClassArm(armId, newName.trim());
        // Note: the component will rerender automatically from next/cache
        // which resets `arm.name`. 
    };

    const handleAddArm = async () => {
        if (!newArmName) return;
        setAddingArm(true);
        await createClassArm(newArmName, cls.id);
        setNewArmName("");
        setAddingArm(false);
    };

    const arms = cls.arms || [];

    return (
        <TableRow className="hover:bg-slate-50 border-b border-slate-100 group transition-all duration-300">
            <TableCell className="font-extrabold px-8 py-5">
                <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-slate-100 rounded-2xl group-hover:bg-primary/10 transition-colors duration-500">
                        <Layers className="h-5 w-5 text-slate-500 group-hover:text-primary" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-lg">{cls.name}</span>
                        <span className="text-slate-400 text-[10px] uppercase tracking-widest">{arms.length} {arms.length === 1 ? 'Arm' : 'Arms'}</span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="px-4 py-5 align-top">
                <div className="flex flex-col gap-2 min-w-[200px]">
                    <div className="flex flex-wrap gap-1">
                        {arms.map((arm: any) => (
                            <Badge key={arm.id} variant="secondary" className="bg-white border-slate-200 text-slate-700 shadow-sm text-[10px] flex items-center px-2 py-1">
                                {cls.name} {arm.name}
                            </Badge>
                        ))}
                        {arms.length === 0 && <span className="text-xs text-slate-400 italic">No arms mounted</span>}
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center px-4 py-5">
                <button 
                    onClick={() => toggleClassStatus(cls.id, cls.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE')}
                    className={cn(
                        "px-4 py-1.5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all duration-500 transform hover:scale-105 shadow-sm active:scale-95",
                        cls.status === 'ACTIVE' 
                            ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/20" 
                            : "bg-slate-50 text-slate-400 ring-1 ring-slate-200 italic opacity-60"
                    )}
                >
                    {cls.status}
                </button>
            </TableCell>
            <TableCell className="text-right px-8 py-5">
                <div className="flex justify-end gap-2">
                    <Button onClick={() => setOpenEdit(true)} variant="outline" size="sm" className="h-8 px-3 rounded-md font-bold text-[10px] uppercase text-slate-500 hover:text-slate-900 border-slate-200">
                        Edit
                    </Button>
                    <Button onClick={() => deleteClass(cls.id)} variant="outline" size="sm" className="h-8 w-8 p-0 rounded-md bg-white text-rose-500 border-rose-100 hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </TableCell>

            <Dialog open={openEdit} onOpenChange={setOpenEdit}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Edit Class</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Class Name</Label>
                            <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-10" />
                        </div>
                        <div className="space-y-3 pt-2 p-4 bg-slate-50 rounded-xl border border-slate-100 mt-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Manage Arms</Label>
                            {arms.map((arm: any) => (
                                <div key={arm.id} className="flex items-center gap-2">
                                    <Input
                                        value={armEdits[arm.id] !== undefined ? armEdits[arm.id] : arm.name}
                                        onChange={e => setArmEdits({ ...armEdits, [arm.id]: e.target.value })}
                                        className="h-8 flex-1 text-xs bg-white"
                                    />
                                    {armEdits[arm.id] !== undefined && armEdits[arm.id] !== arm.name && (
                                        <Button size="sm" onClick={() => handleUpdateArmName(arm.id)} className="h-8 px-3 text-xs bg-emerald-500 hover:bg-emerald-600">Save</Button>
                                    )}
                                    <Button size="sm" variant="ghost" onClick={() => deleteClassArm(arm.id)} className="h-8 w-8 p-0 text-rose-400 hover:text-rose-600">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                            {arms.length === 0 && <p className="text-[10px] text-slate-400 italic">No arms currently configured.</p>}
                            
                            <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-200">
                                <Input placeholder="New arm (e.g. Science)" value={newArmName} onChange={e => setNewArmName(e.target.value)} className="h-8 text-xs flex-1 bg-white" />
                                <Button size="sm" onClick={handleAddArm} disabled={addingArm || !newArmName.trim()} className="h-8 px-3 text-xs bg-slate-800">Add Arm</Button>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpenEdit(false)} className="rounded-xl">Cancel</Button>
                        <Button onClick={handleUpdateClass} disabled={!editName.trim()} className="rounded-xl font-bold bg-primary text-white">
                            Update Class Name
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </TableRow>
    );
}

function SubjectsTab({ subjects, classes }: any) {
    const [newName, setNewName] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
        if (!newName || !selectedClassId) return;
        setLoading(true);
        await createSubject(newName, selectedClassId);
        setNewName("");
        setLoading(false);
    };

    return (
        <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden text-slate-900">
            <CardHeader className="bg-white border-b px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <CardTitle className="text-xl font-black">Level-Bound Subjects</CardTitle>
                    <CardDescription className="font-semibold text-slate-500 italic">Curriculum matrix tied directly to Master Classes.</CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-3">
                    <Input 
                        placeholder="Subject Name (e.g. Biology)" 
                        className="w-[180px] rounded-xl border-slate-200" 
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                    />
                    <select 
                        value={selectedClassId}
                        onChange={e => setSelectedClassId(e.target.value)}
                        className="h-10 px-3 w-[150px] bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary outline-none"
                    >
                        <option value="" disabled>Tie to Class...</option>
                        {classes.map((cls: any) => (
                            <option key={cls.id} value={cls.id}>{cls.name}</option>
                        ))}
                    </select>
                    <Button onClick={handleCreate} disabled={loading} className="rounded-xl font-bold bg-primary hover:bg-primary/95 text-white h-10 px-5 transition-all hover:scale-[1.02]">
                        <Plus className="h-4 w-4 mr-2" /> Lock Binding
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 text-slate-600">
                            <TableHead className="font-bold px-8 py-4 uppercase text-xs tracking-wider">Subject Identity</TableHead>
                            <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Bound Level</TableHead>
                            <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Visibility</TableHead>
                            <TableHead className="text-right font-bold px-8 py-4 uppercase text-xs tracking-wider">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {subjects.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-32 text-center text-slate-500 italic font-medium">Curriculum empty. Bind your first subject using the selectors above.</TableCell>
                            </TableRow>
                        ) : subjects.map((sub: any) => (
                            <SubjectRow key={sub.id} sub={sub} />
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

function SubjectRow({ sub }: any) {
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(sub.name);

    const handleUpdate = async () => {
        await updateSubject(sub.id, editName);
        setIsEditing(false);
    };

    return (
        <TableRow className="hover:bg-slate-50 border-b border-slate-100 group transition-all duration-300">
            <TableCell className="font-extrabold px-8 py-4">
                <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-slate-100 rounded-2xl group-hover:bg-secondary/10 transition-colors duration-500">
                        <BookOpen className="h-5 w-5 text-slate-500 group-hover:text-secondary" />
                    </div>
                    {isEditing ? (
                        <div className="flex items-center gap-2">
                            <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="h-8 w-40 text-sm font-bold" />
                            <Button onClick={handleUpdate} size="sm" className="h-8 px-3">Save Name</Button>
                            <Button onClick={() => setIsEditing(false)} variant="ghost" size="sm" className="h-8 text-slate-400">Cancel</Button>
                        </div>
                    ) : (
                        <span>{sub.name}</span>
                    )}
                </div>
            </TableCell>
            <TableCell className="text-center px-4 py-4">
                <Badge variant="outline" className="bg-slate-100 border-dashed text-slate-500 hover:text-slate-900 border-slate-300">
                    <Layers className="h-3 w-3 mr-1.5 opacity-50"/> {sub.class?.name || "Unknown"}
                </Badge>
            </TableCell>
            <TableCell className="text-center px-4 py-4">
                <button 
                    onClick={() => toggleSubjectStatus(sub.id, sub.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE')}
                    className={cn(
                        "flex items-center gap-2 mx-auto px-4 py-1.5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all duration-500",
                        sub.status === 'ACTIVE' 
                            ? "text-primary bg-primary/5 ring-1 ring-primary/20" 
                            : "text-slate-400 bg-slate-100 ring-1 ring-slate-200 grayscale opacity-60"
                    )}
                >
                    {sub.status === 'ACTIVE' ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {sub.status}
                </button>
            </TableCell>
            <TableCell className="text-right px-8 py-4">
                <div className="flex justify-end gap-2">
                    <Button onClick={() => setIsEditing(true)} variant="ghost" size="sm" className="h-9 px-3 rounded-xl text-slate-400 hover:text-primary font-bold text-xs uppercase">
                        Edit
                    </Button>
                </div>
            </TableCell>
        </TableRow>
    );
}
