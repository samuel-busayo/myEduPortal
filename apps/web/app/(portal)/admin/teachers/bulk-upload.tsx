"use client";

import { useState } from "react";
import { bulkHireTeachers } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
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
            const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");

            if (lines.length <= 1) {
                setResult({
                    success: false,
                    countSucceeded: 0,
                    countFailed: 1,
                    errors: [{ row: 0, name: "File", error: "CSV file is empty or missing data rows." }],
                });
                return;
            }

            const headerLine = lines[0] || "";
            const headers = headerLine.split(",");
            const teachers = lines.slice(1).map((line) => {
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
                errors: [{ row: 0, name: "System", error: err.message || "Failed to process CSV" }],
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    className="h-10 px-4 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold"
                >
                    Bulk Upload
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px] max-h-[85vh] overflow-y-auto rounded-2xl p-6 border border-slate-200 shadow-lg bg-white">
                <DialogHeader>
                    <DialogTitle className="text-lg font-bold text-slate-900">
                        Bulk Teacher Upload
                    </DialogTitle>
                    <DialogDescription className="text-slate-500 text-xs sm:text-sm pt-1">
                        Upload a CSV file to onboard multiple teachers simultaneously.
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs leading-relaxed">
                    <strong>Default Passwords:</strong> First-time logins are assigned using{" "}
                    <code className="font-mono font-semibold">firstinitial.lastname</code> (e.g.,{" "}
                    <code className="font-mono font-semibold">j.smith</code>). Staff are prompted to set a personal password on first sign-in.
                </div>

                <div className="space-y-4 mt-4">
                    {/* Sample Download */}
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                            <p className="text-xs font-semibold text-slate-800">Staff CSV Template</p>
                            <p className="text-[11px] text-slate-500">
                                Download the required header format before uploading.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={downloadSample}
                            className="h-8 px-3 rounded-lg bg-white border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold shrink-0"
                        >
                            Download CSV
                        </Button>
                    </div>

                    {!result ? (
                        <div className="space-y-4">
                            <Label
                                htmlFor="csv-upload"
                                className={cn(
                                    "flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-xl cursor-pointer transition-colors px-4 text-center",
                                    file
                                        ? "border-emerald-300 bg-emerald-50/50"
                                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                                )}
                            >
                                <p className="text-sm font-semibold text-slate-800">
                                    {file ? file.name : "Click to select a CSV file"}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    {file
                                        ? `${(file.size / 1024).toFixed(1)} KB — Click to replace`
                                        : "Standard comma-separated (.csv) roster"}
                                </p>
                                <input
                                    id="csv-upload"
                                    type="file"
                                    accept=".csv"
                                    className="hidden"
                                    onChange={handleFileChange}
                                />
                            </Label>

                            <Button
                                onClick={processUpload}
                                disabled={!file || loading}
                                className="w-full h-10 bg-primary hover:bg-primary/90 text-white font-semibold text-sm rounded-lg disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Batch...
                                    </>
                                ) : (
                                    "Start Upload"
                                )}
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div
                                className={cn(
                                    "p-5 rounded-xl border text-center",
                                    result.countFailed === 0
                                        ? "bg-emerald-50 border-emerald-200"
                                        : "bg-amber-50 border-amber-200"
                                )}
                            >
                                <h4 className="text-sm font-bold text-slate-900">Upload Processed</h4>
                                <div className="grid grid-cols-2 gap-3 w-full mt-3">
                                    <div className="bg-white p-3 rounded-lg border border-slate-200">
                                        <p className="text-[11px] font-semibold uppercase text-emerald-700">
                                            Succeeded
                                        </p>
                                        <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                                            {result.countSucceeded}
                                        </p>
                                    </div>
                                    <div className="bg-white p-3 rounded-lg border border-slate-200">
                                        <p className="text-[11px] font-semibold uppercase text-rose-600">
                                            Failed
                                        </p>
                                        <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                                            {result.countFailed}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {result.errors.length > 0 && (
                                <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                                    {result.errors.map((err, idx) => (
                                        <div
                                            key={idx}
                                            className="p-3 bg-rose-50 text-rose-800 rounded-lg border border-rose-200 text-xs"
                                        >
                                            <p className="font-semibold">
                                                Row {err.row}: {err.name}
                                            </p>
                                            <p className="text-[11px] text-rose-700 mt-0.5">{err.error}</p>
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
                                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold h-10 rounded-lg text-sm"
                            >
                                Close &amp; Refresh Roster
                            </Button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
