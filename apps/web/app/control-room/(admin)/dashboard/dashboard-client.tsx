"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
    Building2, 
    Users, 
    GraduationCap, 
    Activity, 
    MoreHorizontal, 
    Ban, 
    Trash2, 
    CheckCircle2,
    ShieldAlert,
    Clock,
    FileDown,
    AlertOctagon,
    AlertOctagon,
    Loader2,
    Mail,
    Send
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { suspendSchool, unsuspendSchool, softDeleteSchool, purgeSchool, sendBulkEmail } from "@/app/actions/control-room";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

type SchoolData = {
    id: string;
    name: string;
    subdomain: string;
    registeredAt: Date;
    status: string;
    studentsCount: number;
    teachersCount: number;
};

interface DashboardClientProps {
    schools: SchoolData[];
    metrics: {
        totalSchools: number;
        totalStudents: number;
        totalTeachers: number;
    };
}

export function DashboardClient({ schools, metrics }: DashboardClientProps) {
    const [suspendModalOpen, setSuspendModalOpen] = useState(false);
    const [purgeModalOpen, setPurgeModalOpen] = useState(false);
    const [selectedSchool, setSelectedSchool] = useState<SchoolData | null>(null);
    const [suspensionReason, setSuspensionReason] = useState("");
    const [purgeConfirmText, setPurgeConfirmText] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [exportingId, setExportingId] = useState<string | null>(null);

    // Newsletter State
    const [newsletterModalOpen, setNewsletterModalOpen] = useState(false);
    const [newsletterSubject, setNewsletterSubject] = useState("");
    const [newsletterContent, setNewsletterContent] = useState("");
    const [newsletterAudience, setNewsletterAudience] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");

    const handleSuspendClick = (school: SchoolData) => {
        setSelectedSchool(school);
        setSuspendModalOpen(true);
    };

    const handleSuspendSubmit = async () => {
        if (!selectedSchool) return;
        setIsProcessing(true);
        const res = await suspendSchool(selectedSchool.id, suspensionReason);
        setIsProcessing(false);
        if (res.success) {
            toast.success(`${selectedSchool.name} has been suspended.`);
            setSuspendModalOpen(false);
            setSuspensionReason("");
        } else {
            toast.error(res.error || "Failed to suspend school.");
        }
    };

    const handleUnsuspend = async (school: SchoolData) => {
        setIsProcessing(true);
        const res = await unsuspendSchool(school.id);
        setIsProcessing(false);
        if (res.success) {
            toast.success(`${school.name} is now active.`);
        } else {
            toast.error(res.error || "Failed to unsuspend school.");
        }
    };

    const handleSoftDelete = async (school: SchoolData) => {
        if (!confirm(`Are you sure you want to logically delete ${school.name}? This removes them from active views.`)) return;
        setIsProcessing(true);
        const res = await softDeleteSchool(school.id);
        setIsProcessing(false);
        if (res.success) {
            toast.success(`${school.name} deleted.`);
        } else {
            toast.error(res.error || "Failed to delete school.");
        }
    };

    const handleExport = async (school: SchoolData) => {
        setExportingId(school.id);
        try {
            // Navigate to the export API route — browser triggers the download automatically
            const url = `/api/control-room/export/${school.id}`;
            const a = document.createElement("a");
            a.href = url;
            a.download = `${school.subdomain}-export.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success(`Export started for ${school.name}. Check your downloads.`);
        } catch {
            toast.error("Failed to start export.");
        } finally {
            // Give the browser a moment to start the download before resetting
            setTimeout(() => setExportingId(null), 3000);
        }
    };

    const handlePurgeClick = (school: SchoolData) => {
        setSelectedSchool(school);
        setPurgeConfirmText("");
        setPurgeModalOpen(true);
    };

    const handlePurgeConfirm = async () => {
        if (!selectedSchool) return;
        if (purgeConfirmText !== selectedSchool.subdomain) return;

        setIsProcessing(true);
        const res = await purgeSchool(selectedSchool.id);
        setIsProcessing(false);

        if (res.success) {
            toast.success(`${(res as any).schoolName} has been permanently purged from the platform.`);
            setPurgeModalOpen(false);
            setPurgeConfirmText("");
        } else {
            toast.error(res.error || "Purge failed. Check server logs.");
        }
    };

    const handleSendNewsletter = async () => {
        if (!newsletterSubject.trim() || !newsletterContent.trim()) return;
        setIsProcessing(true);
        const res = await sendBulkEmail(newsletterSubject, newsletterContent, newsletterAudience);
        setIsProcessing(false);
        if (res.success) {
            toast.success(`Newsletter dispatched to ${(res as any).count} school admins!`);
            setNewsletterModalOpen(false);
            setNewsletterSubject("");
            setNewsletterContent("");
        } else {
            toast.error(res.error || "Failed to send newsletter.");
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">
                        <span className="text-primary">SaaS</span> Overview
                    </h1>
                    <p className="text-slate-500 mt-1 font-medium italic">Monitor global system usage and manage distinct school instances.</p>
                </div>
                <Button onClick={() => setNewsletterModalOpen(true)} className="bg-primary hover:bg-primary/90 text-white font-bold shadow-lg shadow-primary/20 transition-all rounded-xl h-11 px-5">
                    <Mail className="h-5 w-5 mr-2" />
                    Send Newsletter
                </Button>
            </div>

            {/* Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="border-none shadow-md overflow-hidden group">
                    <div className="h-1 w-full bg-blue-500" />
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-600">Total Schools</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Building2 className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">{metrics.totalSchools}</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Active registered instances</p>
                    </CardContent>
                </Card>

                <Card className="border-none shadow-md overflow-hidden group">
                    <div className="h-1 w-full bg-emerald-500" />
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-600">Global Students</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <GraduationCap className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">{metrics.totalStudents.toLocaleString()}</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Across all instances</p>
                    </CardContent>
                </Card>

                <Card className="border-none shadow-md overflow-hidden group">
                    <div className="h-1 w-full bg-amber-500" />
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-600">Global Teachers</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Users className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">{metrics.totalTeachers.toLocaleString()}</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">Active educators</p>
                    </CardContent>
                </Card>

                <Card className="border-none shadow-md overflow-hidden group">
                    <div className="h-1 w-full bg-purple-500" />
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-600">System Health</CardTitle>
                        <div className="h-8 w-8 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                            <Activity className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">99.9%</div>
                        <p className="text-xs text-slate-500 font-medium mt-1">All systems nominal</p>
                    </CardContent>
                </Card>
            </div>

            {/* School Table */}
            <Card className="shadow-lg border-slate-200/60 overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-white/50 pb-4">
                    <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        Registered School Instances
                    </CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-slate-50/80">
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="w-[300px] font-bold text-slate-600">School Identity</TableHead>
                                <TableHead className="font-bold text-slate-600">Registration</TableHead>
                                <TableHead className="font-bold text-slate-600">Usage Duration</TableHead>
                                <TableHead className="font-bold text-slate-600">Users</TableHead>
                                <TableHead className="font-bold text-slate-600">Status</TableHead>
                                <TableHead className="text-right font-bold text-slate-600">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {schools.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                                        No registered schools found.
                                    </TableCell>
                                </TableRow>
                            ) : schools.map((school) => (
                                <TableRow key={school.id} className="hover:bg-slate-50/80 group">
                                    <TableCell className="py-4">
                                        <div className="flex flex-col">
                                            <span className="font-black text-slate-900">{school.name}</span>
                                            <span className="text-[11px] font-mono text-slate-500 lowercase mt-0.5">{school.subdomain}.schmgtportal.com</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                                <Activity className="h-4 w-4" />
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-sm font-semibold text-slate-700">
                                                    {new Date(school.registeredAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell className="py-4">
                                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                                            {formatDistanceToNow(new Date(school.registeredAt))}
                                        </div>
                                    </TableCell>
                                    <TableCell className="py-4">
                                        <div className="flex gap-3">
                                            <div className="flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-md" title={`${school.studentsCount} Students`}>
                                                <GraduationCap className="h-3.5 w-3.5" />
                                                {school.studentsCount}
                                            </div>
                                            <div className="flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-md" title={`${school.teachersCount} Teachers`}>
                                                <Users className="h-3.5 w-3.5" />
                                                {school.teachersCount}
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell className="py-4">
                                        {school.status === "ACTIVE" ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="h-3 w-3" />
                                                Active
                                            </span>
                                        ) : school.status === "SUSPENDED" ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-700 border border-amber-200">
                                                <Ban className="h-3 w-3" />
                                                Suspended
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-rose-100 text-rose-700 border border-rose-200">
                                                <Trash2 className="h-3 w-3" />
                                                Deleted
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right py-4">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-slate-200 data-[state=open]:bg-slate-200" disabled={isProcessing}>
                                                    <MoreHorizontal className="h-4 w-4 text-slate-600" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-[220px] font-medium shadow-xl rounded-xl border-slate-200 p-1">
                                                <DropdownMenuLabel className="text-xs uppercase tracking-widest text-slate-400 font-black">Management</DropdownMenuLabel>
                                                <DropdownMenuSeparator className="bg-slate-100" />

                                                <DropdownMenuItem className="text-[13px] py-2.5 px-3 cursor-pointer focus:bg-slate-100" asChild>
                                                    <Link href={`/control-room/analytics?search=${school.subdomain}`}>
                                                        <Activity className="mr-2 h-4 w-4 text-slate-400" /> View Analytics
                                                    </Link>
                                                </DropdownMenuItem>

                                                {/* Export Data */}
                                                <DropdownMenuItem
                                                    className="text-[13px] py-2.5 px-3 cursor-pointer text-blue-600 focus:bg-blue-50 focus:text-blue-700"
                                                    onClick={() => handleExport(school)}
                                                    disabled={exportingId === school.id}
                                                >
                                                    {exportingId === school.id ? (
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <FileDown className="mr-2 h-4 w-4" />
                                                    )}
                                                    {exportingId === school.id ? "Preparing Export..." : "Export Data (.zip)"}
                                                </DropdownMenuItem>

                                                <DropdownMenuSeparator className="bg-slate-100" />

                                                {school.status === "ACTIVE" ? (
                                                    <DropdownMenuItem
                                                        className="text-[13px] py-2.5 px-3 cursor-pointer text-amber-600 focus:bg-amber-50 focus:text-amber-700"
                                                        onClick={() => handleSuspendClick(school)}
                                                    >
                                                        <Ban className="mr-2 h-4 w-4" /> Suspend Portal
                                                    </DropdownMenuItem>
                                                ) : (
                                                    <DropdownMenuItem
                                                        className="text-[13px] py-2.5 px-3 cursor-pointer text-emerald-600 focus:bg-emerald-50 focus:text-emerald-700"
                                                        onClick={() => handleUnsuspend(school)}
                                                    >
                                                        <CheckCircle2 className="mr-2 h-4 w-4" /> Unsuspend Portal
                                                    </DropdownMenuItem>
                                                )}

                                                <DropdownMenuItem
                                                    className="text-[13px] py-2.5 px-3 cursor-pointer text-slate-500 focus:bg-slate-100"
                                                    onClick={() => handleSoftDelete(school)}
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" /> Soft Delete Record
                                                </DropdownMenuItem>

                                                <DropdownMenuSeparator className="bg-slate-100" />

                                                {/* Purge — most dangerous, visually distinct */}
                                                <DropdownMenuItem
                                                    className="text-[13px] py-2.5 px-3 cursor-pointer text-rose-700 focus:bg-rose-50 focus:text-rose-800 font-bold"
                                                    onClick={() => handlePurgeClick(school)}
                                                >
                                                    <AlertOctagon className="mr-2 h-4 w-4" /> Purge All Data
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* ── Suspension Modal ──────────────────────────────────────────────────── */}
            <Dialog open={suspendModalOpen} onOpenChange={setSuspendModalOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-rose-600">
                            <ShieldAlert className="h-6 w-6" />
                            Suspend Portal Action
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 font-medium pt-2">
                            You are about to suspend access for <strong className="text-slate-800">{selectedSchool?.name}</strong>. This will block all users from logging in until revoked.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="reason" className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Suspension Feedback Reason
                            </Label>
                            <Textarea
                                id="reason"
                                placeholder="e.g. Failure to pay subscription fees within 30 days."
                                className="resize-none h-24 bg-slate-50 border-slate-200"
                                value={suspensionReason}
                                onChange={(e) => setSuspensionReason(e.target.value)}
                            />
                            <p className="text-[11px] text-amber-600 font-medium">
                                * This specific reason will be visible to their School Admins upon login attempt.
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setSuspendModalOpen(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={handleSuspendSubmit} disabled={!suspensionReason.trim() || isProcessing} className="font-bold">
                            {isProcessing ? "Processing..." : "Confirm Suspension"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Purge Confirmation Modal ──────────────────────────────────────────── */}
            <Dialog open={purgeModalOpen} onOpenChange={(open) => { if (!isProcessing) setPurgeModalOpen(open); }}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-rose-700">
                            <AlertOctagon className="h-6 w-6" />
                            Permanently Purge School Data
                        </DialogTitle>
                        <DialogDescription asChild>
                            <div className="text-slate-600 font-medium pt-2 space-y-3">
                                <p>
                                    You are about to <strong className="text-rose-700">permanently and irreversibly delete</strong> all data for{" "}
                                    <strong className="text-slate-900">{selectedSchool?.name}</strong>.
                                </p>
                                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-[12px] text-rose-700 font-semibold space-y-1">
                                    <p className="font-black uppercase tracking-widest text-[10px] mb-2">The following will be permanently destroyed:</p>
                                    <p>• All user accounts (admins, teachers, students)</p>
                                    <p>• All student & teacher profiles</p>
                                    <p>• All classes, subjects, academic sessions & terms</p>
                                    <p>• All exams, questions, submissions & scores</p>
                                    <p>• All e-notes, report data, grading systems</p>
                                </div>
                                <p className="text-[12px] text-slate-500">
                                    Make sure you have already <strong>exported a data backup</strong> before proceeding.
                                </p>
                            </div>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-2">
                        <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">
                            Type <span className="font-mono text-rose-600 text-sm normal-case">{selectedSchool?.subdomain}</span> to confirm
                        </Label>
                        <Input
                            placeholder={`Type "${selectedSchool?.subdomain}" to unlock`}
                            value={purgeConfirmText}
                            onChange={(e) => setPurgeConfirmText(e.target.value)}
                            className="font-mono border-rose-200 focus-visible:ring-rose-400"
                            disabled={isProcessing}
                        />
                    </div>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setPurgeModalOpen(false)} disabled={isProcessing}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handlePurgeConfirm}
                            disabled={purgeConfirmText !== selectedSchool?.subdomain || isProcessing}
                            className="font-black bg-rose-700 hover:bg-rose-800"
                        >
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Purging...</>
                            ) : (
                                "Permanently Purge"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Newsletter Modal ──────────────────────────────────────────────────── */}
            <Dialog open={newsletterModalOpen} onOpenChange={setNewsletterModalOpen}>
                <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-slate-900">
                            <Mail className="h-6 w-6 text-primary" />
                            Send Global Newsletter
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 font-medium pt-1">
                            Send a bulk email to School Admins. This will not be sent to teachers or students.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Target Audience
                            </Label>
                            <Select value={newsletterAudience} onValueChange={(v: any) => setNewsletterAudience(v)} disabled={isProcessing}>
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select audience" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL" className="font-semibold text-slate-800">All Registered Schools</SelectItem>
                                    <SelectItem value="ACTIVE" className="font-semibold text-emerald-700">Active Schools Only</SelectItem>
                                    <SelectItem value="SUSPENDED" className="font-semibold text-amber-700">Suspended Schools Only</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="subject" className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Email Subject
                            </Label>
                            <Input
                                id="subject"
                                placeholder="e.g. Major Platform Update 🚀"
                                value={newsletterSubject}
                                onChange={(e) => setNewsletterSubject(e.target.value)}
                                disabled={isProcessing}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="content" className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Email Message
                            </Label>
                            <Textarea
                                id="content"
                                placeholder="Write your newsletter here... (Line breaks will be preserved)"
                                className="resize-none h-40 bg-slate-50 border-slate-200"
                                value={newsletterContent}
                                onChange={(e) => setNewsletterContent(e.target.value)}
                                disabled={isProcessing}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setNewsletterModalOpen(false)} disabled={isProcessing}>
                            Cancel
                        </Button>
                        <Button onClick={handleSendNewsletter} disabled={!newsletterSubject.trim() || !newsletterContent.trim() || isProcessing} className="font-bold">
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending...</>
                            ) : (
                                <><Send className="h-4 w-4 mr-2" /> Dispatch Email</>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
}
