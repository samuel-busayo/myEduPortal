"use client";

import { useState } from "react";
import { bulkEnrollStudents } from "@/app/actions/admin";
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
import { 
    Upload, 
    FileText, 
    Download, 
    Loader2, 
    CheckCircle2, 
    AlertCircle,
    Users,
    XCircle,
    FileSpreadsheet
} from "lucide-react";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

function normalizeRow(row: Record<string, any>): Record<string, any> {
    const normalized: Record<string, any> = {};

    for (const [key, val] of Object.entries(row)) {
        if (!key) continue;
        const cleanKey = key.trim().toLowerCase().replace(/[\s_\-]+/g, "");

        let value = val;
        if (typeof value === "string") {
            value = value.trim();
        } else if (value instanceof Date) {
            // Format to YYYY-MM-DD
            const y = value.getFullYear();
            const m = String(value.getMonth() + 1).padStart(2, "0");
            const d = String(value.getDate()).padStart(2, "0");
            value = `${y}-${m}-${d}`;
        }

        switch (cleanKey) {
            case "firstname":
            case "fname":
                normalized.firstName = value;
                break;
            case "lastname":
            case "lname":
            case "surname":
                normalized.lastName = value;
                break;
            case "middlename":
            case "mname":
            case "othername":
            case "othernames":
                normalized.middleName = value;
                break;
            case "gender":
            case "sex": {
                let g = String(value || "").trim();
                if (g.toLowerCase() === "m" || g.toLowerCase() === "male") g = "Male";
                else if (g.toLowerCase() === "f" || g.toLowerCase() === "female") g = "Female";
                normalized.gender = g;
                break;
            }
            case "class":
            case "classname":
            case "grade":
            case "classlevel":
                normalized.class = String(value || "").trim();
                break;
            case "classarm":
            case "arm":
            case "section":
                normalized.classArm = String(value || "").trim();
                break;
            case "parentname":
            case "guardianname":
            case "parent":
            case "guardian":
                normalized.parentName = value;
                break;
            case "parentphone":
            case "guardianphone":
            case "phone":
            case "parentphonenumber": {
                let phone = String(value || "").trim();
                // Add leading 0 if 10-digit Nigerian number stripped by spreadsheet
                if (/^[789][01]\d{8}$/.test(phone)) {
                    phone = "0" + phone;
                }
                normalized.parentPhone = phone;
                break;
            }
            case "parentemail":
            case "guardianemail":
            case "email":
                normalized.parentEmail = value;
                break;
            case "address":
            case "studentaddress":
            case "homeaddress":
                normalized.address = value;
                break;
            case "parentaddress":
            case "guardianaddress":
                normalized.parentAddress = value;
                break;
            case "dateofbirth":
            case "dob":
            case "birthdate":
                normalized.dateOfBirth = value;
                break;
            case "enrollmentdate":
            case "admissiondate":
            case "enrolldate":
                normalized.enrollmentDate = value;
                break;
            default:
                normalized[key.trim()] = value;
                break;
        }
    }

    return normalized;
}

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

    const downloadSampleXlsx = () => {
        const sampleData = [
            {
                "First Name": "John",
                "Last Name": "Doe",
                "Middle Name": "Junior",
                "Gender": "Male",
                "Class": "J.S.S. 1",
                "Class Arm": "Green",
                "Parent Name": "Mr. Doe",
                "Parent Phone": "08012345678",
                "Parent Email": "parent@example.com",
                "Address": "123 School Road",
                "Parent Address": "456 Home Street",
                "Date of Birth": "2012-05-15",
                "Enrollment Date": "2026-04-08"
            },
            {
                "First Name": "Jane",
                "Last Name": "Smith",
                "Middle Name": "Ada",
                "Gender": "Female",
                "Class": "J.S.S. 1",
                "Class Arm": "Gold",
                "Parent Name": "Mrs. Smith",
                "Parent Phone": "08098765432",
                "Parent Email": "smith.guardian@example.com",
                "Address": "14 Palm Avenue",
                "Parent Address": "14 Palm Avenue",
                "Date of Birth": "2012-09-22",
                "Enrollment Date": "2026-04-08"
            }
        ];

        const worksheet = XLSX.utils.json_to_sheet(sampleData);
        worksheet["!cols"] = [
            { wch: 14 }, // First Name
            { wch: 14 }, // Last Name
            { wch: 14 }, // Middle Name
            { wch: 10 }, // Gender
            { wch: 12 }, // Class
            { wch: 12 }, // Class Arm
            { wch: 18 }, // Parent Name
            { wch: 16 }, // Parent Phone
            { wch: 28 }, // Parent Email
            { wch: 24 }, // Address
            { wch: 24 }, // Parent Address
            { wch: 14 }, // Date of Birth
            { wch: 16 }, // Enrollment Date
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Student Roster");
        XLSX.writeFile(workbook, "student_enrollment_template.xlsx");
    };

    const downloadSampleCsv = () => {
        const headers = "firstName,lastName,middleName,gender,class,classArm,parentName,parentPhone,parentEmail,address,parentAddress,dateOfBirth,enrollmentDate";
        const sampleRow = "John,Doe,Junior,Male,J.S.S. 1,Green,Mr. Doe,08012345678,parent@example.com,123 School Road,456 Home Street,2012-05-15,2026-04-08";
        const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + sampleRow;
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "student_enrollment_sample.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const processUpload = async () => {
        if (!file) return;
        setLoading(true);
        setResult(null);

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
            
            const firstSheetName = workbook.SheetNames[0];
            if (!firstSheetName || !workbook.Sheets[firstSheetName]) {
                setResult({ 
                    success: false, 
                    countSucceeded: 0, 
                    countFailed: 1, 
                    errors: [{ row: 0, name: "File", error: "Spreadsheet contains no sheets or readable data." }] 
                });
                return;
            }

            const worksheet = workbook.Sheets[firstSheetName];
            const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
                defval: "",
                raw: true
            });
            
            if (rawRows.length === 0) {
                setResult({ 
                    success: false, 
                    countSucceeded: 0, 
                    countFailed: 1, 
                    errors: [{ row: 0, name: "File", error: "Spreadsheet file is empty or missing data rows." }] 
                });
                return;
            }

            // Normalize fields across varied naming conventions (casing, spaces)
            const students = rawRows
                .map(row => normalizeRow(row))
                .filter(s => s.firstName || s.lastName || s.class);

            if (students.length === 0) {
                setResult({ 
                    success: false, 
                    countSucceeded: 0, 
                    countFailed: 1, 
                    errors: [{ row: 0, name: "File", error: "No recognizable student records found in file." }] 
                });
                return;
            }

            const res = await bulkEnrollStudents(students);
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
                errors: [{ row: 0, name: "System", error: err.message || "Failed to process file" }] 
            });
        } finally {
            setLoading(false);
        }
    };

    const isExcelFile = file?.name?.toLowerCase().endsWith(".xlsx") || file?.name?.toLowerCase().endsWith(".xls");

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="h-11 rounded-xl border-dashed border-slate-300 hover:border-indigo-500 hover:bg-primary/10 text-slate-600 font-bold transition-all px-6">
                    <Upload className="mr-2 h-4 w-4" /> Bulk Enroll
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto rounded-3xl p-6 md:p-8 shadow-2xl bg-white border border-slate-200">
                <DialogHeader className="relative z-10">
                    <DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        <div className="p-2.5 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20">
                            <FileSpreadsheet className="h-5 w-5" />
                        </div>
                        Bulk Student Enrollment
                    </DialogTitle>
                    <DialogDescription className="text-slate-500 font-medium pt-1.5 text-xs sm:text-sm">
                        Upload an <strong>Excel (.xlsx, .xls)</strong> or <strong>CSV (.csv)</strong> file to enroll multiple students at once.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-6 relative z-10">
                    {/* Template Downloads */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="h-9 w-9 bg-white rounded-xl flex items-center justify-center text-primary shadow-sm border border-slate-200/60">
                                    <Download className="h-4 w-4" />
                                </div>
                                <div>
                                    <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Need a template?</p>
                                    <p className="text-[11px] text-slate-500 font-medium">Download a sample workbook ready for data entry.</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <Button 
                                type="button" 
                                variant="outline" 
                                size="sm" 
                                onClick={downloadSampleXlsx} 
                                className="h-9 font-bold text-xs rounded-xl bg-white hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors border-slate-200"
                            >
                                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                                Excel Template (.xlsx)
                            </Button>
                            <Button 
                                type="button" 
                                variant="outline" 
                                size="sm" 
                                onClick={downloadSampleCsv} 
                                className="h-9 font-bold text-xs rounded-xl bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors border-slate-200"
                            >
                                <FileText className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
                                CSV Template (.csv)
                            </Button>
                        </div>
                    </div>

                    {!result ? (
                        <div className="space-y-4">
                            <Label 
                                htmlFor="file-upload" 
                                className={cn(
                                    "flex flex-col items-center justify-center w-full h-44 border-2 border-dashed rounded-3xl cursor-pointer transition-all group",
                                    file 
                                        ? "border-emerald-400 bg-emerald-50/40" 
                                        : "border-slate-200 hover:border-indigo-400 hover:bg-primary/5"
                                )}
                            >
                                <div className="flex flex-col items-center justify-center pt-5 pb-6 px-4 text-center">
                                    <div className={cn(
                                        "p-3 rounded-2xl transition-colors mb-3",
                                        file 
                                            ? "bg-emerald-100 text-emerald-700" 
                                            : "bg-slate-100 text-slate-600 group-hover:bg-primary/10 group-hover:text-primary"
                                    )}>
                                        {isExcelFile ? (
                                            <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                                        ) : (
                                            <Upload className="w-6 h-6" />
                                        )}
                                    </div>
                                    <p className="text-sm font-bold text-slate-800 line-clamp-1 max-w-[320px]">
                                        {file ? file.name : "Select Excel (.xlsx) or CSV File"}
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-1 uppercase font-semibold tracking-wider">
                                        {file ? `${(file.size / 1024).toFixed(1)} KB — Click to change` : "Supports .xlsx, .xls, and .csv files"}
                                    </p>
                                </div>
                                <input 
                                    id="file-upload" 
                                    type="file" 
                                    accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv" 
                                    className="hidden" 
                                    onChange={handleFileChange} 
                                />
                            </Label>

                            <Button 
                                onClick={processUpload} 
                                disabled={!file || loading}
                                className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-bold rounded-2xl shadow-lg shadow-primary/20 disabled:opacity-50 transition-all mt-4"
                            >
                                {loading ? (
                                    <> <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing Roster...</>
                                ) : (
                                    <> <Users className="mr-2 h-4 w-4" /> Start Enrollment Process</>
                                )}
                            </Button>
                        </div>
                    ) : (
                        <div className="animate-in fade-in zoom-in-95 duration-300">
                            <div className={cn(
                                "p-6 rounded-3xl border flex flex-col items-center text-center",
                                result.countFailed === 0 ? "bg-emerald-50/70 border-emerald-200" : "bg-amber-50/70 border-amber-200"
                            )}>
                                <div className={cn(
                                    "h-14 w-14 rounded-2xl flex items-center justify-center mb-3 shadow-md",
                                    result.countFailed === 0 ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"
                                    )}>
                                    {result.countFailed === 0 ? <CheckCircle2 className="h-7 w-7" /> : <AlertCircle className="h-7 w-7" />}
                                </div>
                                <h4 className="text-base font-extrabold text-slate-900">Upload Processed</h4>
                                <div className="grid grid-cols-2 gap-3 w-full mt-4">
                                    <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-100">
                                        <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wider mb-0.5">Enrolled</p>
                                        <p className="text-xl font-extrabold text-slate-900">{result.countSucceeded}</p>
                                    </div>
                                    <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-100">
                                        <p className="text-[10px] font-black uppercase text-rose-500 tracking-wider mb-0.5">Failed</p>
                                        <p className="text-xl font-extrabold text-slate-900">{result.countFailed}</p>
                                    </div>
                                </div>
                            </div>

                            {result.errors.length > 0 && (
                                <div className="mt-4 max-h-40 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                                    {result.errors.map((err, idx) => (
                                        <div key={idx} className="flex items-start gap-2.5 p-3 bg-rose-50 text-rose-800 rounded-xl border border-rose-100 text-xs">
                                            <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                                            <div>
                                                <p className="font-bold">Row {err.row}: {err.name}</p>
                                                <p className="text-[11px] text-rose-700/90 leading-tight mt-0.5">{err.error}</p>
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
                                className="w-full mt-5 bg-slate-900 hover:bg-slate-800 text-white font-bold h-11 rounded-2xl transition-all"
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
