"use client";

import { useState, useEffect } from "react";
import { 
    Tabs, 
    TabsContent, 
    TabsList, 
    TabsTrigger 
} from "@/components/ui/tabs";
import { 
    Card, 
    CardContent, 
    CardHeader, 
    CardTitle, 
    CardDescription 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
    Award, 
    CheckCircle, 
    AlertCircle, 
    Search,
    ArrowUpRight,
    Trophy,
    GraduationCap,
    Lock,
    UploadCloud,
    Layout,
    Plus,
    MoreVertical,
    Settings2,
    Eye,
    Pencil,
    Trash2,
    Star,
    StarOff,
    X,
    FlaskConical,
    Zap,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table";
import { 
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";
import { updateMockGradingSystem } from "@/app/actions/admin-academics";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription 
} from "@/components/ui/dialog";
import { Loader2, Download } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface GradingRule {
    id?: string;
    minScore: number | string;
    maxScore: number | string;
    grade: string;
    remark: string;
}

interface GradingSystem {
    id: string;
    name: string;
    isDefault: boolean;
    rules: GradingRule[];
}

interface ReportsDashboardClientProps {
    classes: any[];
    activeSession: any;
    gradingSystems: any[];
    reportSettings: any;
}

// ─── Empty Rule Template ───────────────────────────────────────────────────────
const emptyRule = (): GradingRule => ({ minScore: "", maxScore: "", grade: "", remark: "" });

// ─── Grading System Form Modal ─────────────────────────────────────────────────
function GradingSystemModal({
    open,
    onClose,
    onSaved,
    initial,
}: {
    open: boolean;
    onClose: () => void;
    onSaved: (system: GradingSystem) => void;
    initial?: GradingSystem | null;
}) {
    const isEdit = !!initial;
    const [name, setName] = useState(initial?.name ?? "");
    const [rules, setRules] = useState<GradingRule[]>(
        initial?.rules.length ? initial.rules.map(r => ({ ...r })) : [emptyRule()]
    );
    const [saving, setSaving] = useState(false);

    // Sync state whenever the modal opens or switches to a different system
    useEffect(() => {
        if (open) {
            setName(initial?.name ?? "");
            setRules(
                initial?.rules?.length
                    ? initial.rules.map((r: GradingRule) => ({ ...r }))
                    : [emptyRule()]
            );
        }
    }, [open, initial]);

    const handleOpenChange = (v: boolean) => {
        if (!v) { onClose(); }
    };

    const addRule = () => setRules(prev => [...prev, emptyRule()]);
    const removeRule = (i: number) => setRules(prev => prev.filter((_, idx) => idx !== i));
    const updateRule = (i: number, field: keyof GradingRule, value: string) => {
        setRules(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
    };

    const handleSave = async () => {
        if (!name.trim()) { toast.error("System name is required."); return; }
        const hasBlank = rules.some(r => r.grade.trim() === "" || r.remark.trim() === "" || r.minScore === "" || r.maxScore === "");
        if (hasBlank) { toast.error("All rule fields must be filled in."); return; }

        setSaving(true);
        try {
            const url = isEdit
                ? `/api/admin/reports/grading-systems/${initial!.id}`
                : "/api/admin/reports/grading-systems";
            const method = isEdit ? "PUT" : "POST";

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                    rules: rules.map(r => ({
                        minScore: Number(r.minScore),
                        maxScore: Number(r.maxScore),
                        grade: r.grade.trim().toUpperCase(),
                        remark: r.remark.trim().toUpperCase(),
                    })),
                }),
            });

            if (!res.ok) throw new Error("Server error");
            const saved: GradingSystem = await res.json();
            toast.success(isEdit ? "Grading system updated!" : "Grading system created!");
            onSaved(saved);
            onClose();
        } catch {
            toast.error("Failed to save grading system.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="max-w-2xl rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden my-6">
                {/* Header */}
                <div className="bg-slate-900 text-white px-8 pt-8 pb-6">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-3">
                            <div className="p-2 bg-amber-500 rounded-xl shadow-lg">
                                <Trophy className="h-5 w-5 text-slate-900" />
                            </div>
                            {isEdit ? "Edit Grading System" : "Create Grading System"}
                        </DialogTitle>
                        <DialogDescription className="text-slate-400 font-semibold text-sm pt-1">
                            {isEdit
                                ? "Modify the name and scoring rules for this grading system."
                                : "Define a custom grading system for your school's report sheets."}
                        </DialogDescription>
                    </DialogHeader>
                </div>

                {/* Body */}
                <div className="px-8 py-6 space-y-6 bg-white max-h-[70vh] overflow-y-auto">
                    {/* Name */}
                    <div className="space-y-2">
                        <Label className="text-xs font-black uppercase tracking-widest text-slate-500">
                            System Name
                        </Label>
                        <Input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. Junior School Standard"
                            className="h-11 rounded-xl border-slate-200 bg-slate-50 font-semibold focus-visible:ring-primary/30"
                        />
                    </div>

                    {/* Rules */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-black uppercase tracking-widest text-slate-500">
                                Scoring Rules
                            </Label>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={addRule}
                                className="h-8 text-xs font-black uppercase tracking-widest rounded-lg border-dashed border-slate-300 hover:border-primary hover:text-primary"
                            >
                                <Plus className="h-3.5 w-3.5 mr-1" /> Add Rule
                            </Button>
                        </div>

                        {/* Column headers */}
                        <div className="grid grid-cols-[1fr_1fr_80px_1fr_36px] gap-2 px-1">
                            {["Min Score", "Max Score", "Grade", "Remark", ""].map((h, i) => (
                                <span key={i} className="text-[10px] font-black uppercase tracking-widest text-slate-400">{h}</span>
                            ))}
                        </div>

                        {rules.map((rule, i) => (
                            <div key={i} className="grid grid-cols-[1fr_1fr_80px_1fr_36px] gap-2 items-center">
                                <Input
                                    type="number"
                                    value={rule.minScore}
                                    onChange={e => updateRule(i, "minScore", e.target.value)}
                                    placeholder="0"
                                    className="h-10 rounded-xl border-slate-200 bg-slate-50 font-bold text-center"
                                />
                                <Input
                                    type="number"
                                    value={rule.maxScore}
                                    onChange={e => updateRule(i, "maxScore", e.target.value)}
                                    placeholder="100"
                                    className="h-10 rounded-xl border-slate-200 bg-slate-50 font-bold text-center"
                                />
                                <Input
                                    value={rule.grade}
                                    onChange={e => updateRule(i, "grade", e.target.value)}
                                    placeholder="A"
                                    maxLength={4}
                                    className="h-10 rounded-xl border-slate-200 bg-slate-50 font-black text-center"
                                />
                                <Input
                                    value={rule.remark}
                                    onChange={e => updateRule(i, "remark", e.target.value)}
                                    placeholder="Excellent"
                                    className="h-10 rounded-xl border-slate-200 bg-slate-50 font-semibold"
                                />
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => removeRule(i)}
                                    disabled={rules.length === 1}
                                    className="h-10 w-10 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-8 py-5 bg-slate-50 border-t flex items-center justify-end gap-3">
                    <Button variant="ghost" onClick={onClose} className="font-bold rounded-xl">
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSave}
                        disabled={saving}
                        className="h-11 px-8 rounded-xl font-black bg-slate-900 hover:bg-slate-800 text-white shadow-lg"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        {isEdit ? "Save Changes" : "Create System"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// ─── Mock Grading Card ─────────────────────────────────────────────────────────
function MockGradingCard({ mock, systems }: { mock: any; systems: any[] }) {
    const [saving, setSaving] = useState(false);
    const [selectedId, setSelectedId] = useState<string>(mock.gradingSystemId ?? "__default__");

    const handleChange = async (val: string) => {
        setSaving(true);
        setSelectedId(val);
        await updateMockGradingSystem(mock.id, val === "__default__" ? null : val);
        toast.success(`Grading updated for ${mock.name}`);
        setSaving(false);
    };

    const selectedSystem = systems.find(s => s.id === selectedId);

    return (
        <div className={`relative border-2 rounded-2xl overflow-hidden bg-white shadow-sm transition-all hover:shadow-md ${
            mock.isActive ? "border-indigo-200 ring-1 ring-indigo-100" : "border-slate-100"
        }`}>
            {/* Header */}
            <div className={`px-4 pt-4 pb-3 flex items-center gap-2.5 ${mock.isActive ? "bg-indigo-50/50" : "bg-slate-50/50"}`}>
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center shadow-sm ${mock.isActive ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400"}`}>
                    <FlaskConical className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-black uppercase tracking-widest text-slate-900 leading-none truncate">{mock.name}</p>
                    {mock.isActive && (
                        <span className="text-[8px] font-black uppercase tracking-widest text-indigo-500">● Active</span>
                    )}
                </div>
            </div>

            {/* Grading Picker */}
            <div className="px-4 pb-4 pt-3 space-y-2">
                <div className="flex items-center gap-1.5 mb-1">
                    <Zap className="h-3 w-3 text-amber-500 shrink-0" />
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Grading System</p>
                </div>

                <div className="relative">
                    <select
                        value={selectedId}
                        onChange={e => handleChange(e.target.value)}
                        disabled={saving}
                        className="w-full h-9 text-xs font-bold px-3 pr-8 rounded-xl border border-slate-200 bg-white text-slate-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all disabled:opacity-50"
                    >
                        <option value="__default__">— School Default —</option>
                        {systems.map(gs => (
                            <option key={gs.id} value={gs.id}>
                                {gs.name}{gs.isDefault ? " ★" : ""}
                            </option>
                        ))}
                    </select>
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                        {saving
                            ? <Loader2 className="h-3 w-3 text-indigo-400 animate-spin" />
                            : <span className="text-slate-400 text-[10px]">▾</span>
                        }
                    </div>
                </div>

                {selectedSystem && (
                    <p className="text-[9px] font-semibold text-slate-400 truncate">
                        {selectedSystem.rules.length} rules · {selectedSystem.isDefault ? "School Default" : "Custom"}
                    </p>
                )}
                {selectedId === "__default__" && (
                    <p className="text-[9px] font-semibold text-slate-400">Uses the school's default grading</p>
                )}
            </div>
        </div>
    );
}

// ─── Main Dashboard ────────────────────────────────────────────────────────────
export function ReportsDashboardClient({ 
    classes, 
    activeSession, 
    gradingSystems: initialSystems,
    reportSettings 
}: ReportsDashboardClientProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [activeTab, setActiveTab] = useState("overview");
    const [isLoading, setIsLoading] = useState(false);
    const [submissions, setSubmissions] = useState<any[]>([]);
    const [selectedBatch, setSelectedBatch] = useState<any>(null);
    const [batchStudents, setBatchStudents] = useState<any[]>([]);
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [isExporting, setIsExporting] = useState<string | null>(null);

    // Grading systems local state
    const [systems, setSystems] = useState<GradingSystem[]>(initialSystems);
    const [gradingModalOpen, setGradingModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<GradingSystem | null>(null);

    // ── Submissions ───────────────────────────────────────────────────────────
    const fetchSubmissions = async () => {
        try {
            const res = await fetch("/api/admin/reports/publishing");
            const data = await res.json();
            setSubmissions(data);
        } catch {
            toast.error("Failed to fetch submissions");
        }
    };

    useState(() => { fetchSubmissions(); });

    const handleUpdateStatus = async (submissionId: string, status: string) => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/admin/reports/publishing", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ submissionId, status })
            });
            if (res.ok) {
                toast.success(`Report ${status.toLowerCase()} successfully`);
                fetchSubmissions();
            } else {
                toast.error("Failed to update status");
            }
        } catch {
            toast.error("An error occurred");
        } finally {
            setIsLoading(false);
        }
    };

    const handleViewBatchDetails = async (batch: any) => {
        setIsLoading(true);
        setSelectedBatch(batch);
        try {
            const res = await fetch(`/api/admin/reports/publishing/students?classId=${batch.classId}&classArmId=${batch.classArmId || ""}`);
            const students = await res.json();
            setBatchStudents(students);
            setIsPreviewModalOpen(true);
        } catch {
            toast.error("Failed to fetch students");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownloadStudentReport = async (student: any) => {
        if (!selectedBatch) return;
        setIsExporting(student.id);
        try {
            const res = await fetch(`/api/student/reports/details?studentId=${student.id}&termId=${selectedBatch.termId}&sessionId=${selectedBatch.sessionId}`);
            const data = await res.json();
            await generateTermlyReportPDF(data);
            toast.success("PDF Generated");
        } catch {
            toast.error("Generation failed");
        } finally {
            setIsExporting(null);
        }
    };

    // ── Grading System Actions ─────────────────────────────────────────────────
    const handleSetDefault = async (system: GradingSystem) => {
        try {
            const res = await fetch(`/api/admin/reports/grading-systems/${system.id}`, { method: "PATCH" });
            if (!res.ok) throw new Error();
            setSystems(prev => prev.map(s => ({ ...s, isDefault: s.id === system.id })));
            toast.success(`"${system.name}" is now the default grading system.`);
        } catch {
            toast.error("Failed to set default.");
        }
    };

    const handleDelete = async (system: GradingSystem) => {
        if (!confirm(`Delete "${system.name}"? This cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/admin/reports/grading-systems/${system.id}`, { method: "DELETE" });
            if (!res.ok) throw new Error();
            setSystems(prev => prev.filter(s => s.id !== system.id));
            toast.success("Grading system deleted.");
        } catch {
            toast.error("Failed to delete.");
        }
    };

    const handleGradingSaved = (saved: GradingSystem) => {
        setSystems(prev => {
            const exists = prev.find(s => s.id === saved.id);
            if (exists) return prev.map(s => s.id === saved.id ? saved : s);
            return [...prev, saved];
        });
    };

    const openAdd = () => { setEditTarget(null); setGradingModalOpen(true); };
    const openEdit = (s: GradingSystem) => { setEditTarget(s); setGradingModalOpen(true); };

    // ── Misc ──────────────────────────────────────────────────────────────────
    const filteredClasses = classes.filter(c =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const activeTerm = activeSession?.terms?.find((t: any) => t.isActive);

    return (
        <>
            {/* Grading System Modal */}
            <GradingSystemModal
                open={gradingModalOpen}
                onClose={() => { setGradingModalOpen(false); setEditTarget(null); }}
                onSaved={handleGradingSaved}
                initial={editTarget}
            />

            <div className="space-y-6 animate-in fade-in duration-700">
                {/* Page Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
                            <div className="p-2 bg-primary rounded-xl shadow-lg shadow-primary/20">
                                <Layout className="h-6 w-6 text-white" />
                            </div>
                            Report Sheet Management
                        </h1>
                        <p className="text-slate-500 mt-1 font-medium flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Session: <span className="text-slate-900 font-bold">{activeSession?.name || "No Active Session"}</span>
                            <Separator orientation="vertical" className="h-4 mx-1" />
                            Term: <span className="text-slate-900 font-bold">{activeTerm?.name || "N/A"}</span>
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button variant="outline" className="shadow-sm border-2 font-bold hover:bg-slate-50">
                            <Settings2 className="mr-2 h-4 w-4" /> Assessment Setup
                        </Button>
                        <Button className="shadow-lg shadow-primary/20 font-black transition-all hover:scale-[1.02] bg-primary hover:bg-primary/90">
                            <UploadCloud className="mr-2 h-4 w-4" /> Export All Broadsheets
                        </Button>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                    <div className="bg-white/60 backdrop-blur-xl border rounded-2xl p-1.5 shadow-sm inline-flex">
                        <TabsList className="bg-transparent border-none p-0 h-auto gap-1">
                            {["overview", "grading", "settings", "publishing"].map(tab => (
                                <TabsTrigger
                                    key={tab}
                                    value={tab}
                                    className="px-8 py-2.5 rounded-xl data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all font-bold text-slate-500 capitalize"
                                >
                                    {tab === "grading" ? "Grading Logic" : tab === "publishing" ? "Publishing" : tab === "settings" ? "System Rules" : "Overview"}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </div>

                    {/* ═══ OVERVIEW TAB ═══ */}
                    <TabsContent value="overview" className="space-y-6 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="grid lg:grid-cols-3 gap-6">
                            <Card className="lg:col-span-2 shadow-sm border-slate-200 rounded-2xl overflow-hidden">
                                <CardHeader className="flex flex-row items-center justify-between pb-6 border-b px-6 py-5">
                                    <div>
                                        <CardTitle className="text-lg font-black tracking-tight flex items-center gap-2">
                                            <GraduationCap className="h-5 w-5 text-primary" />
                                            CLASS SUBMISSION STATUS
                                        </CardTitle>
                                        <CardDescription className="font-semibold text-slate-400">Track finalizations for {activeTerm?.name || "this term"}.</CardDescription>
                                    </div>
                                    <div className="relative w-64">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                        <Input
                                            placeholder="Search by class name..."
                                            className="pl-10 bg-slate-50/50 border-none rounded-xl font-medium focus-visible:ring-primary/20"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    {filteredClasses.length === 0 ? (
                                        <div className="p-20 text-center">
                                            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-50 mb-4 border-2 border-dashed">
                                                <AlertCircle className="h-8 w-8 text-slate-300" />
                                            </div>
                                            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">No matching classes found</p>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-slate-100">
                                            {filteredClasses.map((cls: any) => (
                                                <div key={cls.id} className="p-4 hover:bg-slate-50/80 transition-all flex items-center justify-between group cursor-pointer">
                                                    <div className="flex items-center gap-5">
                                                        <div className="h-12 w-12 rounded-2xl bg-white border-2 border-slate-100 flex items-center justify-center font-black text-slate-600 group-hover:border-primary/30 group-hover:text-primary transition-all shadow-sm">
                                                            {cls.name.substring(0, 2).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <h4 className="font-black text-slate-900 group-hover:text-primary transition-colors tracking-tight text-base">{cls.name}</h4>
                                                            <div className="flex items-center gap-3 mt-1">
                                                                <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-tighter">
                                                                    <Award className="h-3 w-3" />
                                                                    {cls._count.students} Students
                                                                </span>
                                                                <Separator orientation="vertical" className="h-3" />
                                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Awaiting Submission</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <Badge variant="outline" className="bg-white border-2 border-amber-100 text-amber-700 font-black uppercase tracking-widest text-[10px] px-2 py-0.5 rounded-lg shadow-sm">
                                                            Pending
                                                        </Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <div className="space-y-6">
                                <Card className="shadow-lg border-primary/20 bg-gradient-to-br from-primary/5 via-white to-primary/5 rounded-2xl overflow-hidden relative group">
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform">
                                        <Trophy className="h-24 w-24 text-primary" />
                                    </div>
                                    <CardHeader className="pb-4 border-b border-primary/10">
                                        <CardTitle className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2 text-primary">
                                            <ArrowUpRight className="h-4 w-4" /> TERM STATISTICS
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-6 space-y-6">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Finalized</p>
                                                <p className="text-3xl font-black text-slate-900 tracking-tighter">0%</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ready to Pub</p>
                                                <p className="text-3xl font-black text-emerald-600 tracking-tighter">0</p>
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-500 tracking-wider">
                                                <span>Overall Completion</span>
                                                <span>0 / {classes.length} Classes</span>
                                            </div>
                                            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                                <div className="h-full bg-primary w-0 transition-all duration-1000 ease-out" />
                                            </div>
                                        </div>
                                        <Button className="w-full font-black uppercase text-xs tracking-[0.15em] h-12 rounded-xl shadow-md hover:scale-[1.01] active:scale-95 transition-all" disabled>
                                            <CheckCircle className="mr-2 h-4 w-4" /> Publish All Ready
                                        </Button>
                                    </CardContent>
                                </Card>

                                <Card className="shadow-sm border-slate-200 rounded-2xl bg-slate-900 text-white overflow-hidden">
                                    <CardHeader className="pb-4">
                                        <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Global Overrides</h5>
                                        <CardTitle className="text-lg font-bold tracking-tight italic">MASTER CONTROL</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3 pb-6">
                                        <Button variant="secondary" className="w-full font-black uppercase text-xs tracking-widest h-11 rounded-xl bg-white/10 hover:bg-white/20 border-white/5 text-white" disabled>
                                            <Lock className="mr-2 h-4 w-4" /> Lock All Terms
                                        </Button>
                                        <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-tight">Requires absolute administrative clearance</p>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </TabsContent>

                    {/* ═══ GRADING LOGIC TAB ═══ */}
                    <TabsContent value="grading" className="space-y-6 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-2xl font-black tracking-tighter flex items-center gap-3 text-slate-900">
                                    <div className="p-2 bg-amber-500/10 rounded-xl">
                                        <Trophy className="h-6 w-6 text-amber-600" />
                                    </div>
                                    Grading Logic Engine
                                </h2>
                                <p className="text-slate-500 font-semibold text-sm mt-1 ml-14">
                                    Define how numerical scores translate to performance letters.
                                </p>
                            </div>
                            <Button
                                onClick={openAdd}
                                className="bg-slate-900 hover:bg-slate-800 text-white font-black shadow-lg rounded-xl h-11 px-6 uppercase text-xs tracking-widest transition-all hover:scale-[1.02]"
                            >
                                <Plus className="mr-2 h-4 w-4" /> Add Custom
                            </Button>
                        </div>

                        {systems.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50">
                                <div className="h-16 w-16 rounded-2xl bg-white border-2 border-slate-200 flex items-center justify-center mb-4 shadow-sm">
                                    <Trophy className="h-8 w-8 text-slate-300" />
                                </div>
                                <p className="font-black text-slate-500 uppercase tracking-widest text-sm">No grading systems yet</p>
                                <p className="text-slate-400 font-medium text-xs mt-1">Click "Add Custom" to create your first grading system.</p>
                                <Button onClick={openAdd} variant="outline" className="mt-6 font-black rounded-xl border-dashed hover:border-primary hover:text-primary">
                                    <Plus className="mr-2 h-4 w-4" /> Create Grading System
                                </Button>
                            </div>
                        ) : (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {systems.map((sys) => (
                                    <Card
                                        key={sys.id}
                                        className={`relative border-2 bg-white transition-all group rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 ${
                                            sys.isDefault
                                                ? "border-primary/40 ring-2 ring-primary/10"
                                                : "border-slate-100 hover:border-primary/30"
                                        }`}
                                    >
                                        {/* Default ribbon */}
                                        {sys.isDefault && (
                                            <div className="absolute top-0 right-0">
                                                <div className="bg-primary text-white text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-bl-xl shadow-md flex items-center gap-1">
                                                    <Star className="h-2.5 w-2.5 fill-current" /> Default
                                                </div>
                                            </div>
                                        )}

                                        {/* Card Header */}
                                        <div className="p-5 border-b bg-slate-50/50 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 bg-white rounded-xl shadow-sm flex items-center justify-center group-hover:rotate-6 transition-all border border-slate-100">
                                                    <Award className={`h-5 w-5 ${sys.isDefault ? "text-primary" : "text-slate-400"}`} />
                                                </div>
                                                <div>
                                                    <h5 className="font-black text-slate-900 tracking-tight uppercase text-sm leading-none">{sys.name}</h5>
                                                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{sys.rules.length} rules defined</p>
                                                </div>
                                            </div>

                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-700">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-52 p-2 rounded-xl shadow-xl border-slate-200">
                                                    <DropdownMenuItem
                                                        className="font-bold py-2.5 rounded-lg cursor-pointer gap-2"
                                                        onClick={() => openEdit(sys)}
                                                    >
                                                        <Pencil className="h-4 w-4 text-slate-400" /> Edit Grading System
                                                    </DropdownMenuItem>
                                                    {!sys.isDefault && (
                                                        <DropdownMenuItem
                                                            className="font-bold py-2.5 rounded-lg cursor-pointer gap-2"
                                                            onClick={() => handleSetDefault(sys)}
                                                        >
                                                            <Star className="h-4 w-4 text-amber-500" /> Set as Default
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuSeparator className="my-1" />
                                                    <DropdownMenuItem
                                                        className="font-bold py-2.5 rounded-lg cursor-pointer gap-2 text-rose-600 focus:text-rose-600 focus:bg-rose-50"
                                                        onClick={() => handleDelete(sys)}
                                                    >
                                                        <Trash2 className="h-4 w-4" /> Delete System
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>

                                        {/* Rules preview */}
                                        <CardContent className="p-5">
                                            <div className="grid grid-cols-2 gap-2">
                                                {[...sys.rules]
                                                    .sort((a, b) => Number(b.minScore) - Number(a.minScore))
                                                    .slice(0, 4)
                                                    .map((rule, i) => (
                                                        <div key={i} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 group-hover:bg-white transition-colors">
                                                            <div className="flex items-center justify-between mb-0.5">
                                                                <span className="text-[10px] font-black text-slate-500 uppercase leading-none">{rule.grade}</span>
                                                                <span className="text-[10px] font-bold text-primary italic leading-none">{rule.remark}</span>
                                                            </div>
                                                            <span className="text-sm font-black text-slate-800 tracking-tighter">
                                                                {rule.minScore}–{rule.maxScore}%
                                                            </span>
                                                        </div>
                                                    ))}
                                                {sys.rules.length > 4 && (
                                                    <div className="col-span-2 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest pt-1">
                                                        +{sys.rules.length - 4} more rules
                                                    </div>
                                                )}
                                            </div>

                                            {/* Action row */}
                                            <div className="flex items-center gap-2 mt-4">
                                                <Button
                                                    variant="outline"
                                                    className="flex-1 font-black uppercase text-[10px] tracking-[0.15em] h-10 rounded-xl border-dashed hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all"
                                                    onClick={() => openEdit(sys)}
                                                >
                                                    <Pencil className="h-3.5 w-3.5 mr-1.5" />
                                                    Edit Grading System
                                                </Button>
                                                {!sys.isDefault && (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-10 w-10 rounded-xl border-amber-200 text-amber-600 hover:bg-amber-50 hover:border-amber-400 shrink-0"
                                                        title="Set as Default"
                                                        onClick={() => handleSetDefault(sys)}
                                                    >
                                                        <StarOff className="h-4 w-4" />
                                                    </Button>
                                                )}
                                                {sys.isDefault && (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-10 w-10 rounded-xl border-primary/30 text-primary bg-primary/5 shrink-0 cursor-default"
                                                        title="Current Default"
                                                        disabled
                                                    >
                                                        <Star className="h-4 w-4 fill-current" />
                                                    </Button>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        )}

                        {/* ── Mock Exam Grading Section ──────────────────────── */}
                        {(() => {
                            const activeTerm = activeSession?.terms?.find((t: any) => t.isActive);
                            const mocks: any[] = activeTerm?.mockExams ?? [];
                            if (mocks.length === 0) return null;
                            return (
                                <div className="mt-8 pt-8 border-t border-slate-100">
                                    <div className="flex items-center gap-3 mb-5">
                                        <div className="p-2 bg-indigo-500/10 rounded-xl">
                                            <FlaskConical className="h-5 w-5 text-indigo-600" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black tracking-tight text-slate-900">Mock Exam Grading</h3>
                                            <p className="text-xs font-semibold text-slate-500 mt-0.5">Assign a specific grading system per mock exam, or use the school default.</p>
                                        </div>
                                    </div>
                                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                        {mocks.map((mock: any) => (
                                            <MockGradingCard key={mock.id} mock={mock} systems={systems} />
                                        ))}
                                    </div>
                                </div>
                            );
                        })()}
                    </TabsContent>

                    {/* ═══ SETTINGS TAB ═══ */}
                    <TabsContent value="settings" className="outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <Card className="shadow-smooth border-slate-200 rounded-3xl overflow-hidden bg-white/50 backdrop-blur-sm">
                            <CardHeader className="border-b bg-white/80 p-8">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 bg-primary/10 rounded-2xl">
                                        <Settings2 className="h-8 w-8 text-primary" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-2xl font-black tracking-tighter uppercase italic">
                                            System Rules & Behaviors
                                        </CardTitle>
                                        <CardDescription className="text-slate-500 font-bold">Enforce institutional policies for report sheet computation.</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-8 space-y-12">
                                <div className="grid md:grid-cols-2 gap-16">
                                    <div className="space-y-8">
                                        <div className="flex items-start justify-between gap-6 group">
                                            <div className="flex-1 space-y-1">
                                                <h5 className="font-black text-slate-900 uppercase tracking-tight text-base group-hover:text-primary transition-colors">Student Ranking Mode</h5>
                                                <p className="text-xs text-slate-500 font-bold leading-relaxed">Calculate class positions automatically.</p>
                                            </div>
                                            <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                                <Button variant={reportSettings?.showRanking ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.showRanking ? "bg-slate-900 shadow-md" : "text-slate-400"}`} onClick={() => toast.info("Settings update requires API integration")}>Active</Button>
                                                <Button variant={!reportSettings?.showRanking ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.showRanking ? "bg-slate-900 shadow-md text-white" : "text-slate-400"}`} onClick={() => toast.info("Settings update requires API integration")}>Off</Button>
                                            </div>
                                        </div>
                                        <div className="flex items-start justify-between gap-6 group">
                                            <div className="flex-1 space-y-1">
                                                <h5 className="font-black text-slate-900 uppercase tracking-tight text-base group-hover:text-primary transition-colors">Auto-Publish Cycle</h5>
                                                <p className="text-xs text-slate-500 font-bold leading-relaxed">Enable zero-touch publishing after teacher finalization.</p>
                                            </div>
                                            <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                                <Button variant={reportSettings?.autoPublish ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.autoPublish ? "bg-emerald-600 shadow-md" : "text-slate-400"}`}>Dynamic</Button>
                                                <Button variant={!reportSettings?.autoPublish ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.autoPublish ? "bg-slate-900 shadow-md text-white" : "text-slate-400"}`}>Manual</Button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-8">
                                        <div className="flex items-start justify-between gap-6 group">
                                            <div className="flex-1 space-y-1">
                                                <h5 className="font-black text-slate-900 uppercase tracking-tight text-base group-hover:text-primary transition-colors">Principal Endorsement</h5>
                                                <p className="text-xs text-slate-500 font-bold leading-relaxed">Require principal remark for every broadsheet.</p>
                                            </div>
                                            <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                                <Button variant={reportSettings?.principalComments ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.principalComments ? "bg-slate-900 shadow-md" : "text-slate-400"}`}>On</Button>
                                                <Button variant={!reportSettings?.principalComments ? "default" : "ghost"} size="sm" className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.principalComments ? "bg-slate-400 shadow-md text-white" : "text-slate-400"}`}>Skip</Button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-8 border-t border-slate-100 flex items-center justify-center">
                                    <Button className="h-12 px-10 rounded-xl font-black uppercase text-xs tracking-[0.2em] shadow-lg shadow-primary/25 bg-primary hover:bg-primary/90 hover:scale-[1.02] transition-all">
                                        Commit Changes
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ═══ PUBLISHING TAB ═══ */}
                    <TabsContent value="publishing" className="space-y-6 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex items-center justify-between mb-2">
                            <div>
                                <h2 className="text-2xl font-black tracking-tighter flex items-center gap-3 text-slate-900">
                                    <div className="p-2 bg-indigo-500/10 rounded-xl">
                                        <UploadCloud className="h-6 w-6 text-indigo-600" />
                                    </div>
                                    Report Publishing Queue
                                </h2>
                                <p className="text-slate-500 font-semibold text-sm mt-1 ml-14">Review and release termly reports to students and parents.</p>
                            </div>
                        </div>

                        <Card className="border-2 border-slate-100 shadow-xl rounded-3xl overflow-hidden bg-white">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b">
                                        <TableHead className="px-6 py-4 font-black text-[10px] uppercase tracking-widest w-[250px]">Class / Arm</TableHead>
                                        <TableHead className="font-black text-[10px] uppercase tracking-widest text-center">Current Status</TableHead>
                                        <TableHead className="font-black text-[10px] uppercase tracking-widest text-center">Term / Session</TableHead>
                                        <TableHead className="font-black text-[10px] uppercase tracking-widest text-right px-6">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {submissions.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="h-32 text-center text-slate-400 font-bold uppercase tracking-widest text-xs">
                                                No report submissions in the queue
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        submissions.map((sub: any) => (
                                            <TableRow key={sub.id} className="hover:bg-slate-50/50 transition-colors border-b last:border-none">
                                                <TableCell className="px-6 py-6">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black">
                                                            {sub.class.name.substring(0, 2).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <h4 className="font-black text-slate-900 tracking-tight">{sub.class.name} {sub.classArm?.name || ""}</h4>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter italic">Class Report Batch</p>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className={`rounded-lg px-3 py-1 font-black text-[10px] uppercase tracking-widest ${
                                                        sub.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" :
                                                        sub.status === "APPROVED" ? "bg-indigo-100 text-indigo-700" :
                                                        sub.status === "SUBMITTED" ? "bg-amber-100 text-amber-700" :
                                                        "bg-slate-100 text-slate-400"
                                                    }`}>
                                                        {sub.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center font-bold text-slate-500 text-sm">
                                                    {sub.term.name} • {sub.session.name}
                                                </TableCell>
                                                <TableCell className="px-6 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {sub.status === "SUBMITTED" && (
                                                            <Button variant="outline" size="sm" className="font-black uppercase text-[10px] tracking-widest rounded-lg border-2" onClick={() => handleUpdateStatus(sub.id, "APPROVED")} disabled={isLoading}>Approve</Button>
                                                        )}
                                                        {sub.status === "APPROVED" && (
                                                            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[10px] tracking-widest rounded-lg" onClick={() => handleUpdateStatus(sub.id, "PUBLISHED")} disabled={isLoading}>Publish</Button>
                                                        )}
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary transition-colors" onClick={() => handleViewBatchDetails(sub)}>
                                                            <Eye size={16} />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </Card>
                    </TabsContent>
                </Tabs>

                {/* Batch Preview Dialog */}
                <Dialog open={isPreviewModalOpen} onOpenChange={setIsPreviewModalOpen}>
                    <DialogContent className="max-w-3xl rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden">
                        <div className="p-8 bg-slate-900 text-white">
                            <DialogHeader>
                                <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-3">
                                    <Search className="h-6 w-6 text-indigo-400" />
                                    Review Reports: {selectedBatch?.class.name} {selectedBatch?.classArm?.name || ""}
                                </DialogTitle>
                                <DialogDescription className="text-slate-400 font-bold tracking-widest uppercase text-[10px] pt-1">
                                    {selectedBatch?.term.name} • {selectedBatch?.session.name}
                                </DialogDescription>
                            </DialogHeader>
                        </div>

                        <div className="p-8 max-h-[60vh] overflow-y-auto bg-white">
                            <div className="space-y-4">
                                {batchStudents.map((student) => (
                                    <div key={student.id} className="flex items-center justify-between p-4 rounded-2xl border-2 border-slate-50 hover:border-slate-100 transition-all group">
                                        <div className="flex items-center gap-4">
                                            <div className="h-10 w-10 rounded-xl bg-slate-50 border flex items-center justify-center font-black text-slate-400 text-xs">
                                                {student.user.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div>
                                                <h4 className="font-black text-slate-900 group-hover:text-primary transition-colors">{student.user.name}</h4>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.admissionNumber}</p>
                                            </div>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="rounded-xl font-bold border-slate-200 hover:bg-slate-900 hover:text-white transition-all px-4"
                                            onClick={() => handleDownloadStudentReport(student)}
                                            disabled={isExporting === student.id}
                                        >
                                            {isExporting === student.id
                                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                                : <><Download className="h-4 w-4 mr-2" />Download PDF</>
                                            }
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-6 bg-slate-50 border-t flex justify-end">
                            <Button variant="ghost" className="rounded-xl font-bold" onClick={() => setIsPreviewModalOpen(false)}>
                                Close Review
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}
