"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Calendar, Layers, BookOpen, Plus, Trash2, CheckCircle, XCircle, Search, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { createSession, toggleSessionStatus, deleteSession, updateSession, createTerm, toggleTermStatus, deleteTerm, createMock, toggleMockStatus, deleteMock } from "@/app/actions/admin-academics";
import { createClass, toggleClassStatus, updateClass, createClassArm, updateClassArm, createSubject, createSubjects, toggleSubjectStatus, updateSubject, deleteClass, deleteClassArm, deleteSubject, deleteSubjectGroup, toggleSubjectGroupStatus, syncSubjectGroup } from "@/app/actions/admin-academics";

function ConfirmDeleteDialog({ open, onOpenChange, onConfirm, title, description }: any) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[400px]">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-rose-600">{title || "Confirm Deletion"}</DialogTitle>
                </DialogHeader>
                <div className="py-4">
                    <p className="text-slate-600 font-medium">{description || "Are you sure you want to proceed? This action cannot be undone."}</p>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">Cancel</Button>
                    <Button 
                        onClick={() => {
                            onConfirm();
                            onOpenChange(false);
                        }} 
                        className="rounded-xl font-bold bg-rose-500 hover:bg-rose-600 text-white"
                    >
                        Delete Permanently
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}


export function AcademicsTabs({ sessions, classes, subjects, gradingSystems }: any) {
    const [activeTab, setActiveTab] = useState('sessions');

    return (
        <div className="space-y-6 max-w-6xl mx-auto pb-12">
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
                {activeTab === 'sessions' && <SessionsTab sessions={sessions} gradingSystems={gradingSystems} />}
                {activeTab === 'classes' && <ClassesTab classes={classes} />}
                {activeTab === 'subjects' && <SubjectsTab subjects={subjects} classes={classes} />}
            </div>
        </div>
    );
}

function SessionsTab({ sessions, gradingSystems }: any) {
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
                                <SessionRow key={session.id} session={session} gradingSystems={gradingSystems} />
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

// ─── Mock Manager ────────────────────────────────────────────────────────────
function MockManager({ term, sessionId, gradingSystems }: { term: any; sessionId: string; gradingSystems: any[] }) {
    const [loading, setLoading] = useState(false);

    const handleAddMock = async () => {
        setLoading(true);
        const res = await createMock(term.id, sessionId);
        if (res?.error) alert(res.error);
        setLoading(false);
    };

    const mocks: any[] = term.mockExams || [];
    const canAdd = mocks.length < 4;

    return (
        <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between">
                <p className="text-[8px] font-black uppercase tracking-[0.15em] text-slate-400 flex items-center gap-1">
                    <FlaskConical className="h-2.5 w-2.5" /> Mock Exams
                </p>
                {canAdd && (
                    <button
                        onClick={handleAddMock}
                        disabled={loading}
                        className="flex items-center gap-0.5 text-[8px] font-black uppercase tracking-widest text-primary hover:text-indigo-700 disabled:opacity-40"
                    >
                        {loading ? "..." : <><Plus className="h-2.5 w-2.5" />Add</>}
                    </button>
                )}
            </div>

            {mocks.length === 0 && (
                <p className="text-[8px] text-slate-300 italic">No mocks yet</p>
            )}

            {mocks.map((mock: any) => (
                <MockBadge key={mock.id} mock={mock} />
            ))}
        </div>
    );
}

function MockBadge({ mock }: { mock: any }) {
    const [deleteOpen, setDeleteOpen] = useState(false);

    return (
        <div className="bg-white border border-slate-100 rounded-xl px-2 py-1.5 shadow-sm">
            <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                    <div className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        mock.isActive ? "bg-primary/100 animate-pulse" : "bg-slate-200"
                    )} />
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-700">{mock.name}</span>
                    {mock.isActive && (
                        <span className="text-[7px] font-black bg-primary/20 text-primary px-1 rounded uppercase tracking-widest">Active</span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => toggleMockStatus(mock.id, !mock.isActive)}
                        className={cn(
                            "text-[7px] font-black uppercase px-1.5 py-0.5 rounded-md transition-all",
                            mock.isActive
                                ? "bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-500"
                                : "bg-primary/10 text-primary hover:bg-primary/20"
                        )}
                    >
                        {mock.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                        onClick={() => setDeleteOpen(true)}
                        className="h-4 w-4 rounded flex items-center justify-center text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-all"
                    >
                        <Trash2 className="h-2.5 w-2.5" />
                    </button>
                </div>
            </div>

            <ConfirmDeleteDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                onConfirm={() => deleteMock(mock.id)}
                title="Delete Mock Exam"
                description={`Delete "${mock.name}"? All scores recorded for this mock will be permanently removed.`}
            />
        </div>
    );
}
// ─────────────────────────────────────────────────────────────────────────────

function TermBadge({ term }: { term: any }) {
    const [deleteOpen, setDeleteOpen] = useState(false);
    return (
        <div className="flex items-center gap-1 group w-full max-w-[200px]">
            <div className="relative flex-1">
                <Badge variant="secondary" className={cn("w-full justify-center text-[9px] uppercase tracking-wider transition-all", term.isActive ? "bg-emerald-100 border-emerald-200 text-emerald-700 shadow-sm" : "bg-slate-50 border border-slate-100 text-slate-500")}>
                    {term.name} {term.isActive && "✓"}
                </Badge>
                {!term.isActive && (
                    <button
                        onClick={() => toggleTermStatus(term.id, true)}
                        className="absolute inset-0 z-10 w-full h-full opacity-0 group-hover:opacity-100 bg-primary/95 text-white text-[9px] font-bold uppercase tracking-widest rounded-full transition-opacity flex items-center justify-center shadow-md cursor-pointer"
                    >
                        Activate
                    </button>
                )}
            </div>
            <button
                onClick={() => setDeleteOpen(true)}
                className="opacity-0 group-hover:opacity-100 flex-shrink-0 h-4 w-4 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-500 flex items-center justify-center transition-all"
                title="Delete term"
            >
                <Trash2 className="h-2.5 w-2.5" />
            </button>
            <ConfirmDeleteDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                onConfirm={() => deleteTerm(term.id)}
                title="Delete Term"
                description={`Are you sure you want to delete "${term.name}"? This cannot be undone.`}
            />
        </div>
    );
}

function SessionRow({ session, gradingSystems }: { session: any; gradingSystems: any[] }) {
    const [openEdit, setOpenEdit] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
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
                <div className="flex flex-col items-center gap-1.5">
                    {session.terms.map((t: any) => (
                        <div key={t.id} className="w-full space-y-1">
                            <TermBadge term={t} />
                            <MockManager term={t} sessionId={session.id} gradingSystems={gradingSystems} />
                        </div>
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
                        <Button onClick={() => setDeleteOpen(true)} variant="outline" size="sm" className="h-7 w-7 p-0 rounded-md bg-white text-rose-500 border-rose-100 hover:bg-rose-50">
                            <Trash2 className="h-3 w-3" />
                        </Button>
                    </div>
                    <div className="bg-slate-100 p-2 rounded-xl">
                        <AddTermForm sessionId={session.id} />
                    </div>
                </div>
            </TableCell>

            <ConfirmDeleteDialog 
                open={deleteOpen} 
                onOpenChange={setDeleteOpen} 
                onConfirm={() => deleteSession(session.id)} 
                title="Delete Academic Session" 
                description={`Are you sure you want to delete ${session.name}? This will attempt to remove all associated terms and structural logs.`} 
            />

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

const TERM_LABELS: Record<string, string> = {
    FIRST: "First Term",
    SECOND: "Second Term",
    THIRD: "Third Term",
};

function AddTermForm({ sessionId }: { sessionId: string }) {
    const [open, setOpen] = useState(false);
    // Step 1: term label (FIRST/SECOND/THIRD)
    const [termLabel, setTermLabel] = useState("");
    // Step 2: sub-type (MID/MAIN/BOTH) — only shown after label is selected
    const [subType, setSubType] = useState<"" | "MID" | "MAIN" | "BOTH">("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(false);

    const reset = () => {
        setTermLabel(""); setSubType(""); setStartDate(""); setEndDate("");
    };

    const handleAdd = async () => {
        if (!termLabel || !subType || !startDate || !endDate) return;
        setLoading(true);
        await createTerm(
            TERM_LABELS[termLabel] ?? termLabel,
            sessionId,
            new Date(startDate),
            new Date(endDate),
            subType as "MID" | "MAIN" | "BOTH"
        );
        reset();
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
        <div className="flex flex-col gap-2.5 p-3 bg-white rounded-xl border border-slate-200 shadow-sm min-w-[280px]">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">New Term</p>

            {/* Step 1: Pick term number */}
            <div className="space-y-1">
                <p className="text-[9px] font-bold uppercase text-slate-400">Term</p>
                <select
                    value={termLabel}
                    onChange={e => { setTermLabel(e.target.value); setSubType(""); }}
                    className="h-8 w-full text-xs px-2 rounded-lg border border-slate-200 bg-white"
                >
                    <option value="" disabled>Select Term</option>
                    <option value="FIRST">First Term</option>
                    <option value="SECOND">Second Term</option>
                    <option value="THIRD">Third Term</option>
                </select>
            </div>

            {/* Step 2: Pick sub-type — revealed after term is picked */}
            {termLabel && (
                <div className="space-y-1 animate-in fade-in slide-in-from-top-2 duration-200">
                    <p className="text-[9px] font-bold uppercase text-slate-400">Type</p>
                    <div className="grid grid-cols-3 gap-1.5">
                        {(["MID", "MAIN", "BOTH"] as const).map(opt => (
                            <button
                                key={opt}
                                type="button"
                                onClick={() => setSubType(opt)}
                                className={cn(
                                    "h-8 rounded-lg border text-[9px] font-black uppercase tracking-wider transition-all",
                                    subType === opt
                                        ? "bg-primary text-white border-primary shadow-sm"
                                        : "bg-slate-50 text-slate-500 border-slate-200 hover:border-primary/50 hover:text-primary"
                                )}
                            >
                                {opt === "MID" ? "Mid-Term" : opt === "MAIN" ? "Main" : "Both"}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Step 3: Dates — revealed after sub-type is picked */}
            {termLabel && subType && (
                <div className="grid grid-cols-2 gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="space-y-1">
                        <p className="text-[9px] font-bold uppercase text-slate-400">Start Date</p>
                        <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-7 text-[10px] px-2" />
                    </div>
                    <div className="space-y-1">
                        <p className="text-[9px] font-bold uppercase text-slate-400">End Date</p>
                        <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-7 text-[10px] px-2" />
                    </div>
                </div>
            )}

            <div className="flex gap-2 pt-1">
                <Button onClick={() => { reset(); setOpen(false); }} variant="ghost" size="sm" className="h-7 flex-1 text-[10px] text-slate-400">Cancel</Button>
                <Button onClick={handleAdd} disabled={loading || !termLabel || !subType || !startDate || !endDate} size="sm" className="h-7 flex-1 text-[10px] bg-slate-800 text-white">
                    {loading ? "Saving..." : subType === "BOTH" ? "Create Both" : "Save Term"}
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
    const [error, setError] = useState<string | null>(null);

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
        setError(null);
        const validArms = arms.filter(a => a.trim() !== "");
        const res = await createClass(className.trim(), validArms);
        setLoading(false);
        if (res?.error) {
            setError(res.error);
            return;
        }
        setClassName("");
        setNumArms("");
        setArms([]);
        setOpen(false);
    };

    return (
        <div className="space-y-6">
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Add New Class</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {error && (
                            <div className="flex items-center gap-2 p-3 text-sm bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
                                <XCircle className="h-4 w-4 shrink-0" />{error}
                            </div>
                        )}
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
    const [deleteClassOpen, setDeleteClassOpen] = useState(false);
    const [armToDelete, setArmToDelete] = useState<string | null>(null);
    const [editName, setEditName] = useState(cls.name);
    
    const [armEdits, setArmEdits] = useState<Record<string, string>>({});
    
    const [newArmName, setNewArmName] = useState("");
    const [addingArm, setAddingArm] = useState(false);
    const [updateError, setUpdateError] = useState<string | null>(null);

    const handleUpdateClass = async () => {
        if (!editName.trim()) return;
        setUpdateError(null);
        const res = await updateClass(cls.id, editName.trim());
        if (res?.error) {
            setUpdateError(res.error);
            return;
        }
        setOpenEdit(false);
    };

    const handleUpdateArmName = async (armId: string) => {
        const newName = armEdits[armId];
        if (!newName || !newName.trim()) return;
        await updateClassArm(armId, newName.trim());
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
                    <Button onClick={() => setDeleteClassOpen(true)} variant="outline" size="sm" className="h-8 w-8 p-0 rounded-md bg-white text-rose-500 border-rose-100 hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </TableCell>

            <ConfirmDeleteDialog 
                open={deleteClassOpen} 
                onOpenChange={setDeleteClassOpen} 
                onConfirm={() => deleteClass(cls.id)} 
                title="Delete Class Structure" 
                description={`Are you sure you want to delete ${cls.name}? This will permanently remove all embedded arms.`} 
            />
            
            <ConfirmDeleteDialog 
                open={!!armToDelete} 
                onOpenChange={(v: boolean) => { if (!v) setArmToDelete(null) }} 
                onConfirm={() => { if (armToDelete) deleteClassArm(armToDelete); setArmToDelete(null); }} 
                title="Delete Class Arm" 
                description="Are you sure you want to delete this specific arm? Bound entities will be permanently removed." 
            />

            <Dialog open={openEdit} onOpenChange={setOpenEdit}>
                <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black">Edit Class</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        {updateError && (
                            <div className="flex items-center gap-2 p-3 text-sm bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
                                <XCircle className="h-4 w-4 shrink-0" />{updateError}
                            </div>
                        )}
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
                                    <Button size="sm" variant="ghost" onClick={() => setArmToDelete(arm.id)} className="h-8 w-8 p-0 text-rose-400 hover:text-rose-600">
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
    const [open, setOpen] = useState(false);
    
    // Checkbox tree state for multi-target selection
    // mapping classId -> { allArms: boolean, specificArms: string[] }
    const [selectedTargets, setSelectedTargets] = useState<Record<string, { allArms: boolean, specificArms: string[] }>>({});
    
    const [numSubjects, setNumSubjects] = useState<number | "">("");
    const [subjectNames, setSubjectNames] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("ALL");
    const [formError, setFormError] = useState<string | null>(null);

    const handleClassToggle = (classId: string, checked: boolean) => {
        setSelectedTargets(prev => {
            const next = { ...prev };
            if (checked) {
                next[classId] = { allArms: true, specificArms: [] };
            } else {
                delete next[classId];
            }
            return next;
        });
    };

    const handleArmToggle = (classId: string, armId: string, checked: boolean) => {
        setSelectedTargets(prev => {
            const clsTarget = prev[classId] || { allArms: false, specificArms: [] };
            let newSpecificArms = [...clsTarget.specificArms];
            
            if (checked) {
                if (!newSpecificArms.includes(armId)) newSpecificArms.push(armId);
            } else {
                newSpecificArms = newSpecificArms.filter(id => id !== armId);
            }
            
            return {
                ...prev,
                [classId]: {
                    ...clsTarget,
                    allArms: false, // Turn off "all arms" when specific arm is checked
                    specificArms: newSpecificArms
                }
            };
        });
    };

    const handleAllArmsToggle = (classId: string, checked: boolean) => {
        setSelectedTargets(prev => ({
            ...prev,
            [classId]: {
                allArms: checked,
                specificArms: []
            }
        }));
    };

    const handleNumSubjectsChange = (val: string) => {
        const count = parseInt(val);
        if (isNaN(count) || count < 0) {
            setNumSubjects("");
            setSubjectNames([]);
            return;
        }
        setNumSubjects(count);
        
        setSubjectNames(prev => {
            const newNames = [...prev];
            if (count > newNames.length) {
                while (newNames.length < count) newNames.push("");
            } else if (count < newNames.length) {
                newNames.length = count;
            }
            return newNames;
        });
    };

    const handleSubjectNameChange = (index: number, val: string) => {
        setSubjectNames(prev => {
            const newNames = [...prev];
            newNames[index] = val;
            return newNames;
        });
    };

    const handleCreate = async () => {
        setLoading(true);
        setFormError(null);
        const validNames = subjectNames.filter(a => a.trim() !== "");
        
        // Flatten selections into DB objects
        const payload: { name: string, classId: string, classArmId: string | null }[] = [];
        
        for (const name of validNames) {
            for (const classId in selectedTargets) {
                const target = selectedTargets[classId];
                if (!target) continue;
                
                if (target.allArms) {
                    payload.push({ name: name.trim(), classId, classArmId: null });
                } else if (target.specificArms.length > 0) {
                    for (const armId of target.specificArms) {
                        payload.push({ name: name.trim(), classId, classArmId: armId });
                    }
                } else {
                    payload.push({ name: name.trim(), classId, classArmId: null });
                }
            }
        }
        if (payload.length > 0) {
            const res = await createSubjects(payload);
            if (res?.error) {
                setFormError(res.error);
                setLoading(false);
                return;
            }
        }
        
        setNumSubjects("");
        setSubjectNames([]);
        setSelectedTargets({});
        setLoading(false);
        setOpen(false);
    };

    const groupedSubjectsMap = subjects.reduce((acc: any, sub: any) => {
        const key = sub.name.toLowerCase().trim();
        if (!acc[key]) acc[key] = { name: sub.name, instances: [], status: sub.status };
        acc[key].instances.push(sub);
        return acc;
    }, {});
    const groupedSubjects = Object.values(groupedSubjectsMap);
    
    const filteredGroups = groupedSubjects.filter((g: any) => {
        const matchSearch = g.name.toLowerCase().includes(searchTerm.toLowerCase());
        if (!matchSearch) return false;
        
        if (categoryFilter === "ALL") return true;
        
        const hasJSS = g.instances.some((sub: any) => {
            const cname = sub.class?.name?.toUpperCase() || "";
            return cname.includes("JSS") || cname.includes("J.S.S") || cname.includes("JUNIOR");
        });
        
        const hasSS = g.instances.some((sub: any) => {
            const cname = sub.class?.name?.toUpperCase() || "";
            const isJuniorContext = cname.includes("JSS") || cname.includes("J.S.S") || cname.includes("JUNIOR");
            return !isJuniorContext && (cname.includes("SS") || cname.includes("S.S") || cname.includes("SENIOR"));
        });

        if (categoryFilter === "JSS") return hasJSS;
        if (categoryFilter === "SS") return hasSS;
        
        return true;
    });

    return (
        <div className="space-y-6">
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Add Subjects</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 py-2">
                        {formError && (
                            <div className="flex items-center gap-2 p-3 text-sm bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
                                <XCircle className="h-4 w-4 shrink-0" />{formError}
                            </div>
                        )}
                        <div className="space-y-3">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Target Classes & Arms</Label>
                            <div className="border border-slate-200 rounded-xl max-h-[250px] overflow-y-auto bg-slate-50 p-3 space-y-3">
                                {classes.map((cls: any) => {
                                    const isClassSelected = !!selectedTargets[cls.id];
                                    const targetState = selectedTargets[cls.id] || { allArms: false, specificArms: [] };
                                    
                                    return (
                                        <div key={cls.id} className="bg-white p-3 rounded-lg border border-slate-100 shadow-sm">
                                            <div className="flex items-center gap-2 font-bold text-sm">
                                                <input 
                                                    type="checkbox" 
                                                    checked={isClassSelected}
                                                    onChange={e => handleClassToggle(cls.id, e.target.checked)}
                                                    className="w-4 h-4 text-primary rounded outline-none accent-primary" 
                                                />
                                                <label>{cls.name}</label>
                                            </div>
                                            
                                            {isClassSelected && cls.arms && cls.arms.length > 0 && (
                                                <div className="ml-6 mt-3 space-y-2 border-l-2 border-slate-100 pl-4">
                                                    <div className="flex items-center gap-2 text-xs">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={targetState.allArms}
                                                            onChange={e => handleAllArmsToggle(cls.id, e.target.checked)}
                                                            className="w-3.5 h-3.5 rounded outline-none accent-primary" 
                                                        />
                                                        <label className="text-slate-600 font-semibold italic">Bind to All Arms</label>
                                                    </div>
                                                    
                                                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1.5">
                                                        {cls.arms.map((arm: any) => (
                                                            <div key={arm.id} className="flex items-center gap-1.5 text-xs">
                                                                <input 
                                                                    type="checkbox" 
                                                                    disabled={targetState.allArms}
                                                                    checked={targetState.specificArms.includes(arm.id)}
                                                                    onChange={e => handleArmToggle(cls.id, arm.id, e.target.checked)}
                                                                    className="w-3.5 h-3.5 rounded outline-none accent-slate-800 disabled:opacity-40" 
                                                                />
                                                                <label className={targetState.allArms ? "text-slate-400" : "text-slate-700"}>{arm.name}</label>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                        
                        <div className="space-y-1.5 pt-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Number of Subjects</Label>
                            <Input
                                type="number"
                                min="0"
                                placeholder="e.g. 5"
                                value={numSubjects}
                                onChange={e => handleNumSubjectsChange(e.target.value)}
                                className="h-10"
                            />
                        </div>
                        {subjectNames.length > 0 && (
                            <div className="space-y-3 pt-2 p-4 bg-slate-50 rounded-xl border border-slate-100 mt-2 max-h-[300px] overflow-y-auto">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Subject Names</Label>
                                {subjectNames.map((name, idx) => (
                                    <div key={idx} className="flex items-center gap-3">
                                        <div className="h-7 w-7 rounded-full bg-slate-200 text-slate-500 text-[10px] flex items-center justify-center font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <Input
                                            placeholder={`Subject ${idx + 1} (e.g. Math)`}
                                            value={name}
                                            onChange={e => handleSubjectNameChange(idx, e.target.value)}
                                            className="h-9 flex-1"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)} className="rounded-xl">Cancel</Button>
                        <Button onClick={handleCreate} disabled={loading || Object.keys(selectedTargets).length === 0 || subjectNames.filter(n=>n.trim()).length===0} className="rounded-xl font-bold bg-primary text-white">
                            {loading ? "Saving..." : "Save Subjects"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Card className="rounded-3xl border-slate-100 shadow-sm overflow-hidden text-slate-900">
                <CardHeader className="bg-white border-b px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                        <CardTitle className="text-xl font-black">Subjects</CardTitle>
                        <CardDescription className="font-semibold text-slate-500 italic">Manage subjects assigned to each class.</CardDescription>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input 
                                placeholder="Search subjects..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200"
                            />
                        </div>
                        <select
                            value={categoryFilter}
                            onChange={e => setCategoryFilter(e.target.value)}
                            className="h-10 rounded-xl bg-slate-50 border border-slate-200 text-sm px-3 outline-none text-slate-600 focus:ring-2 focus:ring-primary/20 shrink-0"
                        >
                            <option value="ALL">All Levels</option>
                            <option value="JSS">Junior Secondary (J.S.S)</option>
                            <option value="SS">Senior Secondary (S.S)</option>
                        </select>
                        <Button onClick={() => setOpen(true)} className="rounded-xl font-bold bg-primary hover:bg-primary/95 text-white h-10 px-5 transition-all hover:scale-[1.02] shrink-0">
                            <Plus className="h-4 w-4 mr-2" /> Add Subjects
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b border-slate-100 text-slate-600">
                                <TableHead className="font-bold px-8 py-4 uppercase text-xs tracking-wider">Subject Name</TableHead>
                                <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Class</TableHead>
                                <TableHead className="font-bold px-4 py-4 uppercase text-xs tracking-wider text-center">Status</TableHead>
                                <TableHead className="text-right font-bold px-8 py-4 uppercase text-xs tracking-wider">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredGroups.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-slate-500 italic font-medium">
                                        {groupedSubjects.length === 0 ? "No subjects configured. Add your first subject to a class." : "No subjects match your search."}
                                    </TableCell>
                                </TableRow>
                            ) : filteredGroups.map((group: any, idx: number) => (
                                <GroupedSubjectRow key={idx} group={group} classes={classes} />
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

function GroupedSubjectRow({ group, classes }: any) {
    const [openEdit, setOpenEdit] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [editName, setEditName] = useState(group.name);
    const [loading, setLoading] = useState(false);

    const getInitialTargets = () => {
        const initialTargets: Record<string, { allArms: boolean, specificArms: string[] }> = {};
        group.instances.forEach((sub: any) => {
            if (!initialTargets[sub.classId]) {
                initialTargets[sub.classId] = { allArms: false, specificArms: [] };
            }
            
            const target = initialTargets[sub.classId];
            if (target) {
                if (sub.classArmId === null) {
                    target.allArms = true;
                } else {
                    if (!target.specificArms.includes(sub.classArmId)) {
                        target.specificArms.push(sub.classArmId);
                    }
                }
            }
        });
        return initialTargets;
    };

    const [selectedTargets, setSelectedTargets] = useState<Record<string, { allArms: boolean, specificArms: string[] }>>(getInitialTargets());

    // When toggling open the edit modal, refresh targets to match reality cleanly
    const handleOpenEdit = (open: boolean) => {
        setOpenEdit(open);
        if (open) {
            setEditName(group.name);
            setSelectedTargets(getInitialTargets());
        }
    };

    const handleClassToggle = (classId: string, checked: boolean) => {
        setSelectedTargets(prev => {
            const next = { ...prev };
            if (checked) {
                next[classId] = { allArms: true, specificArms: [] };
            } else {
                delete next[classId];
            }
            return next;
        });
    };

    const handleArmToggle = (classId: string, armId: string, checked: boolean) => {
        setSelectedTargets(prev => {
            const clsTarget = prev[classId] || { allArms: false, specificArms: [] };
            let newSpecificArms = [...clsTarget.specificArms];
            
            if (checked) {
                if (!newSpecificArms.includes(armId)) newSpecificArms.push(armId);
            } else {
                newSpecificArms = newSpecificArms.filter(id => id !== armId);
            }
            
            return {
                ...prev,
                [classId]: {
                    ...clsTarget,
                    allArms: false, 
                    specificArms: newSpecificArms
                }
            };
        });
    };

    const handleAllArmsToggle = (classId: string, checked: boolean) => {
        setSelectedTargets(prev => ({
            ...prev,
            [classId]: {
                allArms: checked,
                specificArms: []
            }
        }));
    };

    const handleUpdate = async () => {
        if (!editName.trim()) return;
        setLoading(true);
        const payload: { classId: string, classArmId: string | null }[] = [];
        
        for (const classId in selectedTargets) {
            const target = selectedTargets[classId];
            if (!target) continue;
            
            if (target.allArms) {
                payload.push({ classId, classArmId: null });
            } else if (target.specificArms.length > 0) {
                for (const armId of target.specificArms) {
                    payload.push({ classId, classArmId: armId });
                }
            } else {
                payload.push({ classId, classArmId: null });
            }
        }
        
        const res = await syncSubjectGroup(group.name, editName.trim(), payload);
        if (res?.error) {
             alert(res.error);
             setLoading(false);
             return;
        }
        
        setLoading(false);
        setOpenEdit(false);
    };

    return (
        <TableRow className="hover:bg-slate-50 border-b border-slate-100 transition-all duration-300 group">
            <TableCell className="font-extrabold px-8 py-4">
                <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-slate-100 rounded-2xl group-hover:bg-secondary/10 transition-colors duration-500">
                        <BookOpen className="h-5 w-5 text-slate-500 group-hover:text-secondary" />
                    </div>
                    <span>{group.name}</span>
                </div>
            </TableCell>
            <TableCell className="text-center px-4 py-4">
                <div className="flex flex-wrap justify-center items-center gap-2 max-w-sm mx-auto">
                    {Object.values(group.instances.reduce((acc: any, sub: any) => {
                        if (!acc[sub.classId]) acc[sub.classId] = { class: sub.class, allArms: false, arms: [] };
                        if (sub.classArmId === null) acc[sub.classId].allArms = true;
                        else if (sub.classArm) acc[sub.classId].arms.push(sub.classArm.name);
                        return acc;
                    }, {})).map((cg: any) => (
                        <div key={cg.class?.id || Math.random()} className="flex flex-col items-center gap-1.5 p-1.5 bg-slate-50 rounded-lg border border-slate-100 shadow-sm">
                            <Badge variant="outline" className="bg-white border-slate-200 text-slate-700 font-bold px-2.5 text-[10px]">
                                <Layers className="h-3 w-3 mr-1.5 text-slate-400"/> {cg.class?.name || "Unknown"}
                            </Badge>
                            {cg.allArms ? (
                                <span className="text-[8px] uppercase tracking-widest font-bold text-slate-400 italic leading-none">All Arms</span>
                            ) : (
                                <span className="text-[9px] text-slate-600 font-black leading-none uppercase tracking-wider">{cg.arms.join(', ')}</span>
                            )}
                        </div>
                    ))}
                </div>
            </TableCell>
            <TableCell className="text-center px-4 py-4">
                <button 
                    onClick={() => toggleSubjectGroupStatus(group.name, group.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE')}
                    className={cn(
                        "flex items-center gap-2 mx-auto px-4 py-1.5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all duration-500",
                        group.status === 'ACTIVE' 
                            ? "text-primary bg-primary/5 ring-1 ring-primary/20" 
                            : "text-slate-400 bg-slate-100 ring-1 ring-slate-200 grayscale opacity-60"
                    )}
                >
                    {group.status === 'ACTIVE' ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {group.status}
                </button>
            </TableCell>
            <TableCell className="text-right px-8 py-4">
                <div className="flex justify-end gap-2">
                    <Button onClick={() => handleOpenEdit(true)} variant="outline" size="sm" className="h-8 px-3 rounded-md font-bold text-[10px] uppercase text-slate-500 hover:text-slate-900 border-slate-200">
                        Edit
                    </Button>
                    <Button onClick={() => setDeleteOpen(true)} variant="outline" size="sm" className="h-8 w-8 p-0 rounded-md bg-white text-rose-500 border-rose-100 hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </TableCell>

            <ConfirmDeleteDialog 
                open={deleteOpen} 
                onOpenChange={setDeleteOpen} 
                onConfirm={() => deleteSubjectGroup(group.name)} 
                title="Delete Subject Group" 
                description={`Are you sure you want to completely remove ${group.name}? This will delete the subject across ALL currently assigned classes and arms.`} 
            />

            <Dialog open={openEdit} onOpenChange={handleOpenEdit}>
                <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Edit Subject Group</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 py-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Subject Name</Label>
                            <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-10" />
                        </div>
                        
                        <div className="space-y-3">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Sync Target Classes & Arms</Label>
                            <div className="border border-slate-200 rounded-xl max-h-[250px] overflow-y-auto bg-slate-50 p-3 space-y-3">
                                {classes.map((cls: any) => {
                                    const isClassSelected = !!selectedTargets[cls.id];
                                    const targetState = selectedTargets[cls.id] || { allArms: false, specificArms: [] };
                                    
                                    return (
                                        <div key={cls.id} className="bg-white p-3 rounded-lg border border-slate-100 shadow-sm">
                                            <div className="flex items-center gap-2 font-bold text-sm">
                                                <input 
                                                    type="checkbox" 
                                                    checked={isClassSelected}
                                                    onChange={e => handleClassToggle(cls.id, e.target.checked)}
                                                    className="w-4 h-4 text-primary rounded outline-none accent-primary" 
                                                />
                                                <label>{cls.name}</label>
                                            </div>
                                            
                                            {isClassSelected && cls.arms && cls.arms.length > 0 && (
                                                <div className="ml-6 mt-3 space-y-2 border-l-2 border-slate-100 pl-4">
                                                    <div className="flex items-center gap-2 text-xs">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={targetState.allArms}
                                                            onChange={e => handleAllArmsToggle(cls.id, e.target.checked)}
                                                            className="w-3.5 h-3.5 rounded outline-none accent-primary" 
                                                        />
                                                        <label className="text-slate-600 font-semibold italic">Bind to All Arms</label>
                                                    </div>
                                                    
                                                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1.5">
                                                        {cls.arms.map((arm: any) => (
                                                            <div key={arm.id} className="flex items-center gap-1.5 text-xs">
                                                                <input 
                                                                    type="checkbox" 
                                                                    disabled={targetState.allArms}
                                                                    checked={targetState.specificArms.includes(arm.id)}
                                                                    onChange={e => handleArmToggle(cls.id, arm.id, e.target.checked)}
                                                                    className="w-3.5 h-3.5 rounded outline-none accent-slate-800 disabled:opacity-40" 
                                                                />
                                                                <label className={targetState.allArms ? "text-slate-400" : "text-slate-700"}>{arm.name}</label>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => handleOpenEdit(false)} className="rounded-xl">Cancel</Button>
                        <Button 
                            onClick={handleUpdate} 
                            disabled={loading || !editName.trim() || Object.keys(selectedTargets).length === 0} 
                            className="rounded-xl font-bold bg-primary text-white"
                        >
                            {loading ? "Syncing..." : "Sync Allocations"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </TableRow>
    );
}
