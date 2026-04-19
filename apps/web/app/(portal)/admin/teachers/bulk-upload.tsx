"use client";

import { useState } from "react";
import { bulkHireTeachers } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Upload,
    FileText,
    Download,
    Loader2,
    CheckCircle2,
    AlertCircle,
    Users,
    XCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

export function BulkUploadButton() {
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [result, setResult] = useState<{
        success: boolean;
        countSucceeded: number;
        countFailed: number;
        errors: { row: number; name: string; error: string }[];
    } | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            setFile(e.target.files[0]);
            setResult(null);
        }
    };

    const downloadSample = () => {
        const headers = "firstName,lastName,email,phone,gender,address";
        const sampleRow = "Jane,Smith,jane.smith@example.com,08011122233,Female,123 Educators Lane";
        const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + sampleRow;
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "teacher_hiring_sample.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const processUpload = async () => {
        if (!file) return;
        setLoading(true);
        setResult(null);

        try {
            const text = await file.text();
            const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");

            if (lines.length <= 1) {
                setResult({
                    success: false,
                    countSucceeded: 0,
                    countFailed: 1,
                    errors: [{ row: 0, name: "File", error: "CSV file is empty or missing data rows." }]
                });
                return;
            }

            const headerLine = lines[0] || "";
            const headers = headerLine.split(",");
            const teachers = lines.slice(1).map(line => {
                const values = line.split(",");
                const obj: any = {};
                headers.forEach((header, i) => {
                    obj[header.trim()] = values[i]?.trim();
                });
                return obj;
            });

            const res = await bulkHireTeachers(teachers);
            if (res) {
                setResult(res as any);
            } else {
                throw new Error("Empty response from server");
            }
        } catch (err: any) {
            setResult({
                success: false,
                countSucceeded: 0,
                countFailed: 1,
                errors: [{ row: 0, name: "System", error: err.message || "Failed to process CSV" }]
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="h-11 bg-white rounded-xl border-dashed border-slate-300 hover:border-primary hover:bg-primary/5 text-slate-600 font-bold transition-all px-6">
                    <Upload className="mr-2 h-4 w-4" /> Bulk Upload
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto rounded-[2rem] p-8 border-none shadow-2xl bg-white">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/100/5 rounded-full blur-3xl -mr-16 -mt-16" />

                <DialogHeader className="relative z-10">
                    <DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        <div className="p-2 bg-primary text-white rounded-xl shadow-lg shadow-primary/20">
                            <FileText className="h-5 w-5" />
                        </div>
                        Bulk Teacher Upload
                    </DialogTitle>
                    <DialogDescription className="text-slate-500 font-medium pt-2">
                        Upload a CSV file to enroll multiple teachers simultaneously. Ensure your file matches the system template.
                        <div className="mt-3 p-3 bg-amber-50 border border-amber-100 rounded-xl text-amber-800 text-xs text-left flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                            <p><strong>Note on Passwords:</strong> First-time logins are automatically assigned a default password using the formula: <em>first initial + dot + last name</em> (e.g., Jane Smith becomes <strong>j.smith</strong>). The system forces them to set a new password securely upon their very first login.</p>
                        </div>
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-6 relative z-10">
                    {/* Sample Download */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 bg-white rounded-xl flex items-center justify-center text-slate-400 group-hover:text-primary transition-colors shadow-sm">
                                <Download className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-xs font-black text-slate-700 uppercase tracking-tight">Need a template?</p>
                                <p className="text-[10px] text-slate-400 font-medium">Download the standard CSV format.</p>
                            </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={downloadSample} className="font-black text-primary hover:bg-primary/10 rounded-lg">
                            Download
                        </Button>
                    </div>

                    {!result ? (
                        <div className="space-y-4">
                            <Label
                                htmlFor="csv-upload"
                                className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-200 rounded-3xl cursor-pointer hover:border-primary hover:bg-primary/10/50 transition-all group"
                            >
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    <div className="p-3 bg-slate-100 rounded-2xl group-hover:bg-primary/20 group-hover:text-primary transition-colors mb-4">
                                        <Upload className="w-6 h-6" />
                                    </div>
                                    <p className="text-sm font-black text-slate-700">
                                        {file ? file.name : "Select CSV File"}
                                    </p>
                                    <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-widest">or drag and drop</p>
                                </div>
                                <input id="csv-upload" type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
                            </Label>

                            <Button
                                onClick={processUpload}
                                disabled={!file || loading}
                                className="w-full h-14 bg-primary hover:bg-primary/90 text-white font-black rounded-2xl shadow-xl shadow-primary/20 disabled:opacity-50 transition-all border-b-4 border-primary/70 active:border-b-0 mt-4"
                            >
                                {loading ? (
                                    <> <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Processing Batch...</>
                                ) : (
                                    <> <Users className="mr-2 h-5 w-5" /> Start Upload Process</>
                                )}
                            </Button>
                        </div>
                    ) : (
                        <div className="animate-in fade-in zoom-in-95 duration-300">
                            <div className={cn(
                                "p-6 rounded-3xl border-2 flex flex-col items-center text-center",
                                result.countFailed === 0 ? "bg-emerald-50 border-emerald-100" : "bg-primary/10/50 border-primary/20"
                            )}>
                                <div className={cn(
                                    "h-16 w-16 rounded-full flex items-center justify-center mb-4 shadow-lg",
                                    result.countFailed === 0 ? "bg-emerald-100 text-emerald-600" : "bg-primary/20 text-primary shadow-primary/10"
                                )}>
                                    {result.countFailed === 0 ? <CheckCircle2 className="h-8 w-8" /> : <AlertCircle className="h-8 w-8" />}
                                </div>
                                <h4 className="text-lg font-black text-slate-900">Upload Processed</h4>
                                <div className="grid grid-cols-2 gap-4 w-full mt-6">
                                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                        <p className="text-[10px] font-black uppercase text-emerald-600 tracking-widest mb-1">Success</p>
                                        <p className="text-2xl font-black text-slate-900">{result.countSucceeded}</p>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                        <p className="text-[10px] font-black uppercase text-rose-500 tracking-widest mb-1">Failed</p>
                                        <p className="text-2xl font-black text-slate-900">{result.countFailed}</p>
                                    </div>
                                </div>
                            </div>

                            {result.errors.length > 0 && (
                                <div className="mt-6 max-h-40 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                                    {result.errors.map((err, idx) => (
                                        <div key={idx} className="flex items-start gap-3 p-3 bg-rose-50 text-rose-700 rounded-xl border border-rose-100">
                                            <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-xs font-black uppercase">Row {err.row}: {err.name}</p>
                                                <p className="text-[10px] font-medium leading-relaxed opacity-80">{err.error}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <Button
                                onClick={() => {
                                    setIsOpen(false);
                                    setResult(null);
                                    setFile(null);
                                }}
                                className="w-full mt-6 bg-slate-900 hover:bg-slate-800 text-white font-black h-12 rounded-2xl transition-all"
                            >
                                Close & Refresh Roster
                            </Button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
