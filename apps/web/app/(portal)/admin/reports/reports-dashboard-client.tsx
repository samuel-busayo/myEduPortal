"use client";

import { useState } from "react";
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
    ChevronRight,
    Search,
    ArrowUpRight,
    Trophy,
    GraduationCap,
    Lock,
    Unlock,
    UploadCloud,
    Layout,
    Plus,
    MoreVertical,
    Settings2,
    Eye
} from "lucide-react";
import { Input } from "@/components/ui/input";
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
    DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";
import { 
    Dialog, 
    DialogContent, 
    DialogHeader, 
    DialogTitle, 
    DialogDescription 
} from "@/components/ui/dialog";
import { Loader2, Download } from "lucide-react";

interface ReportsDashboardClientProps {
    classes: any[];
    activeSession: any;
    gradingSystems: any[];
    reportSettings: any;
}

export function ReportsDashboardClient({ 
    classes, 
    activeSession, 
    gradingSystems,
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

    const fetchSubmissions = async () => {
        try {
            const res = await fetch("/api/admin/reports/publishing");
            const data = await res.json();
            setSubmissions(data);
        } catch (error) {
            toast.error("Failed to fetch submissions");
        }
    };

    useState(() => {
        fetchSubmissions();
    });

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
        } catch (error) {
            toast.error("An error occurred");
        } finally {
            setIsLoading(false);
        }
    };

    const handleLoadPreset = async (type: "WAEC" | "NIGERIAN_STANDARD") => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/admin/reports/grading-systems", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: type === "WAEC" ? "WAEC Standard" : "Nigerian Secondary Standard",
                    type,
                    isDefault: true
                })
            });
            if (res.ok) {
                toast.success(`${type} Preset Loaded Successfully`);
                window.location.reload(); // Quick refresh to show new data
            } else {
                toast.error("Failed to load preset");
            }
        } catch (error) {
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
        } catch (error) {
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
        } catch (error) {
            toast.error("Generation failed");
        } finally {
            setIsExporting(null);
        }
    };

    const filteredClasses = classes.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const activeTerm = activeSession?.terms?.find((t: any) => t.isActive);

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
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

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <div className="bg-white/60 backdrop-blur-xl border rounded-2xl p-1.5 shadow-sm inline-flex">
                    <TabsList className="bg-transparent border-none p-0 h-auto gap-1">
                        <TabsTrigger 
                            value="overview" 
                            className="px-8 py-2.5 rounded-xl data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all font-bold text-slate-500"
                        >
                            Overview
                        </TabsTrigger>
                        <TabsTrigger 
                            value="grading" 
                            className="px-8 py-2.5 rounded-xl data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all font-bold text-slate-500"
                        >
                            Grading Logic
                        </TabsTrigger>
                        <TabsTrigger 
                            value="settings" 
                            className="px-8 py-2.5 rounded-xl data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all font-bold text-slate-500"
                        >
                            System Rules
                        </TabsTrigger>
                        <TabsTrigger 
                            value="publishing" 
                            className="px-8 py-2.5 rounded-xl data-[state=active]:bg-slate-900 data-[state=active]:text-white transition-all font-bold text-slate-500"
                        >
                            Publishing
                        </TabsTrigger>
                    </TabsList>
                </div>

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
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className="bg-white border-2 border-amber-100 text-amber-700 font-black uppercase tracking-widest text-[10px] px-2 py-0.5 rounded-lg shadow-sm">
                                                            Pending
                                                        </Badge>
                                                    </div>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200">
                                                                <MoreVertical className="h-4 w-4 text-slate-400" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-xl shadow-xl border-slate-200">
                                                            <DropdownMenuItem className="font-bold py-2.5 rounded-lg cursor-pointer">
                                                                <Award className="mr-2 h-4 w-4" /> View Broadsheet
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem className="font-bold py-2.5 rounded-lg cursor-pointer">
                                                                <UploadCloud className="mr-2 h-4 w-4" /> Export Report (Draft)
                                                            </DropdownMenuItem>
                                                            <Separator className="my-1" />
                                                            <DropdownMenuItem className="font-bold py-2.5 rounded-lg cursor-pointer text-rose-600 focus:text-rose-600 focus:bg-rose-50">
                                                                <Lock className="mr-2 h-4 w-4" /> Lock Submission
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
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
                                        <ArrowUpRight className="h-4 w-4" />
                                        TERM STATISTICS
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

                <TabsContent value="grading" className="space-y-6 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-2xl font-black tracking-tighter uppercase italic flex items-center gap-3">
                                <Trophy className="h-7 w-7 text-amber-500" />
                                Grading Logic Engine
                            </h2>
                            <p className="text-slate-500 font-bold text-sm">Define how numerical scores translate to performance letters.</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" className="border-2 font-black shadow-sm rounded-xl h-11 px-6 uppercase text-xs tracking-widest" disabled={isLoading}>
                                        <Plus className="mr-2 h-4 w-4" /> Load Presets
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56 p-2 rounded-xl shadow-xl mt-2">
                                    <DropdownMenuItem className="font-bold py-3 rounded-lg cursor-pointer" onClick={() => handleLoadPreset("WAEC")}>
                                        WAEC Standard
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="font-bold py-3 rounded-lg cursor-pointer" onClick={() => handleLoadPreset("NIGERIAN_STANDARD")}>
                                        Nigerian Standard
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <Button className="bg-slate-900 hover:bg-slate-800 text-white font-black shadow-lg rounded-xl h-11 px-6 uppercase text-xs tracking-widest">
                                <Plus className="mr-2 h-4 w-4" /> Add Custom
                            </Button>
                        </div>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {gradingSystems.map((sys) => (
                            <Card key={sys.id} className="border-2 border-slate-100 bg-white hover:border-primary/40 transition-all group rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1">
                                <div className="p-5 border-b bg-slate-50/30 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 bg-white rounded-xl shadow-sm flex items-center justify-center group-hover:rotate-6 transition-all border border-slate-100">
                                            <Award className="h-5 w-5 text-primary" />
                                        </div>
                                        <div>
                                            <h5 className="font-black text-slate-900 tracking-tight uppercase text-sm leading-none mb-1">{sys.name}</h5>
                                            {sys.isDefault && <Badge className="bg-primary/10 text-primary text-[9px] font-black h-4 uppercase tracking-[0.1em]">Default</Badge>}
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                        <MoreVertical className="h-4 w-4 text-slate-400" />
                                    </Button>
                                </div>
                                <CardContent className="p-6">
                                    <div className="grid grid-cols-2 gap-y-3 gap-x-4">
                                        {sys.rules?.slice(0, 4).sort((a: any, b: any) => b.minScore - a.minScore).map((rule: any, i: number) => (
                                            <div key={i} className="flex flex-col p-2 bg-slate-50/50 rounded-xl border border-slate-100 group-hover:bg-white transition-colors">
                                                <div className="flex items-center justify-between mb-1">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase leading-none">{rule.grade}</span>
                                                    <span className="text-[10px] font-bold text-primary italic leading-none">{rule.remark}</span>
                                                </div>
                                                <span className="text-sm font-black text-slate-800 tracking-tighter">{rule.minScore}-{rule.maxScore}%</span>
                                            </div>
                                        ))}
                                    </div>
                                    <Button variant="outline" className="w-full mt-6 font-black uppercase text-[10px] tracking-[0.15em] h-10 rounded-xl border-dashed hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all">
                                        Edit Logic Parameters
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </TabsContent>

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
                                            <p className="text-xs text-slate-500 font-bold leading-relaxed">Calculate class positions automatically. If disabled, ranks (e.g., 1st of 30) will not appear on report sheets.</p>
                                        </div>
                                        <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                            <Button 
                                                variant={reportSettings?.showRanking ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.showRanking ? "bg-slate-900 shadow-md" : "text-slate-400 hover:text-slate-600"}`}
                                                onClick={() => toast.info("Settings update requires API integration")}
                                            >
                                                Active
                                            </Button>
                                            <Button 
                                                variant={!reportSettings?.showRanking ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.showRanking ? "bg-slate-900 shadow-md text-white" : "text-slate-400 hover:text-slate-600"}`}
                                                onClick={() => toast.info("Settings update requires API integration")}
                                            >
                                                Off
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex items-start justify-between gap-6 group">
                                        <div className="flex-1 space-y-1">
                                            <h5 className="font-black text-slate-900 uppercase tracking-tight text-base group-hover:text-primary transition-colors">Auto-Publish Cycle</h5>
                                            <p className="text-xs text-slate-500 font-bold leading-relaxed">Enable zero-touch publishing. Reports are made visible to parents immediately after teachers finalize their data.</p>
                                        </div>
                                        <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                            <Button 
                                                variant={reportSettings?.autoPublish ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.autoPublish ? "bg-emerald-600 shadow-md" : "text-slate-400 hover:text-slate-600"}`}
                                            >
                                                Dynamic
                                            </Button>
                                            <Button 
                                                variant={!reportSettings?.autoPublish ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.autoPublish ? "bg-slate-900 shadow-md text-white" : "text-slate-400 hover:text-slate-600"}`}
                                            >
                                                Manual
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-8">
                                    <div className="flex items-start justify-between gap-6 group">
                                        <div className="flex-1 space-y-1">
                                            <h5 className="font-black text-slate-900 uppercase tracking-tight text-base group-hover:text-primary transition-colors">Principal Endorsement</h5>
                                            <p className="text-xs text-slate-500 font-bold leading-relaxed">Require a digital signature and personalized remark from the secondary principal for every broadsheet.</p>
                                        </div>
                                        <div className="flex h-8 items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                                            <Button 
                                                variant={reportSettings?.principalComments ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${reportSettings?.principalComments ? "bg-slate-900 shadow-md" : "text-slate-400 hover:text-slate-600"}`}
                                            >
                                                On
                                            </Button>
                                            <Button 
                                                variant={!reportSettings?.principalComments ? "default" : "ghost"} 
                                                size="sm" 
                                                className={`h-6 text-[10px] font-black uppercase tracking-[0.1em] px-3 rounded-lg ${!reportSettings?.principalComments ? "bg-slate-400 shadow-md text-white" : "text-slate-400 hover:text-slate-600"}`}
                                            >
                                                Skip
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="bg-slate-900 rounded-2xl p-6 relative overflow-hidden group shadow-xl">
                                        <div className="absolute -right-4 -top-4 opacity-10 rotate-12 transition-transform group-hover:scale-150">
                                            <Lock className="h-20 w-20 text-white" />
                                        </div>
                                        <div className="relative z-10 space-y-3">
                                            <div className="flex items-center gap-2">
                                                <Badge className="bg-amber-500 text-black font-black text-[9px] uppercase tracking-widest px-2 rounded-sm shadow-sm ring-2 ring-amber-500/20">Critical Instruction</Badge>
                                            </div>
                                            <p className="text-white text-sm font-black italic tracking-tight">System behavior is locked for the current active term. Only global administrators can modify these rules mid-session.</p>
                                            <div className="flex items-center gap-2 pt-2">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Settings are persistent across sessions</p>
                                            </div>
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
                <TabsContent value="publishing" className="space-y-6 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h2 className="text-2xl font-black tracking-tighter uppercase italic flex items-center gap-3">
                                <UploadCloud className="h-7 w-7 text-indigo-600" />
                                Report Publishing Queue
                            </h2>
                            <p className="text-slate-500 font-bold text-sm">Review and release termly reports to students and parents.</p>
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
                                                    sub.status === 'PUBLISHED' ? 'bg-emerald-100 text-emerald-700' :
                                                    sub.status === 'APPROVED' ? 'bg-indigo-100 text-indigo-700' :
                                                    sub.status === 'SUBMITTED' ? 'bg-amber-100 text-amber-700' :
                                                    'bg-slate-100 text-slate-400'
                                                }`}>
                                                    {sub.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-center font-bold text-slate-500 text-sm">
                                                {sub.term.name} • {sub.session.name}
                                            </TableCell>
                                            <TableCell className="px-6 text-right">
                                                <div className="flex items-center justify-end gap-2 text-right">
                                                    {sub.status === "SUBMITTED" && (
                                                        <Button 
                                                            variant="outline" 
                                                            size="sm" 
                                                            className="font-black uppercase text-[10px] tracking-widest rounded-lg border-2"
                                                            onClick={() => handleUpdateStatus(sub.id, "APPROVED")}
                                                            disabled={isLoading}
                                                        >
                                                            Approve
                                                        </Button>
                                                    )}
                                                    {sub.status === "APPROVED" && (
                                                        <Button 
                                                            size="sm" 
                                                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[10px] tracking-widest rounded-lg"
                                                            onClick={() => handleUpdateStatus(sub.id, "PUBLISHED")}
                                                            disabled={isLoading}
                                                        >
                                                            Publish
                                                        </Button>
                                                    )}
                                                    <Button 
                                                        variant="ghost" 
                                                        size="icon" 
                                                        className="h-8 w-8 text-slate-400 hover:text-primary transition-colors"
                                                        onClick={() => handleViewBatchDetails(sub)}
                                                    >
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
                                        {isExporting === student.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <>
                                                <Download className="h-4 w-4 mr-2" />
                                                Download PDF
                                            </>
                                        )}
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
    );
}
