"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { addStudent } from "@/app/actions/admin";
import { optimizeClientImageFile } from "@/lib/client-image-optimizer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    CheckCircle2,
    AlertCircle,
    Loader2,
    RefreshCw,
    UserPlus,
    GraduationCap,
    Users,
    ShieldCheck,
    Info,
    ExternalLink,
    ListFilter
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ClassOption = { id: string; name: string };
type ArmOption = { id: string; name: string; classId: string };

interface FormProps {
    classes: ClassOption[];
    allArms: ArmOption[];
}

export function StudentRegistrationForm({ classes, allArms }: FormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successData, setSuccessData] = useState<{ studentId: string; admissionNumber: string } | null>(null);

    // Form State
    const [admissionId, setAdmissionId] = useState("");
    const [enrollDate, setEnrollDate] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("NONE");
    const [passportDataUrl, setPassportDataUrl] = useState<string | null>(null);
    const [passportNotice, setPassportNotice] = useState<string | null>(null);

    // Section headers
    const SectionHeader = ({ icon: Icon, title, desc }: { icon: any, title: string, desc?: string }) => (
        <div className="mb-6 border-b border-slate-100 pb-3 flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">{title}</h3>
                {desc && <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">{desc}</p>}
            </div>
        </div>
    );

    useEffect(() => {
        // Initial setup
        const today = new Date().toISOString().split('T')[0] || "";
        setEnrollDate(today);

        // We'll leave admissionId empty to let backend generate 0001 format 
        // unless the user starts typing. We'll show a placeholder.
    }, []);

    // Filter arms based on selected class
    const filteredArms = allArms.filter(arm => arm.classId === selectedClassId);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        if (passportDataUrl) {
            formData.set("passportPhoto", passportDataUrl);
        }

        try {
            const res = await addStudent(formData);

            if (res?.error) {
                setError(res.error as string);
                setLoading(false);
            } else if (res?.success) {
                setSuccessData({
                    studentId: res.studentId as string,
                    admissionNumber: res.admissionNumber as string
                });
                setLoading(false);
            }
        } catch (err: any) {
            setError("A critical error occurred connecting to the backend.");
            setLoading(false);
        }
    }

    const resetForNew = () => {
        setSuccessData(null);
        setError(null);
        // "Remember Last Selection": We do NOT reset selectedClassId or selectedArmId
    };

    if (successData) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-500 bg-emerald-50/20 rounded-3xl border-2 border-dashed border-emerald-100">
                <div className="h-20 w-20 bg-emerald-500 text-white rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-200 ring-8 ring-emerald-50">
                    <CheckCircle2 className="h-10 w-10" />
                </div>
                <h2 className="text-3xl font-black text-slate-900 mb-2">Registration Complete</h2>
                <p className="text-slate-500 max-w-md mb-8 font-medium">
                    Student <span className="text-primary font-bold">#{successData.admissionNumber}</span> has been enrolled.
                    They can now log in using this ID as their username.
                </p>

                <div className="grid sm:grid-cols-3 gap-3 w-full max-w-xl">
                    <Button onClick={resetForNew} className="bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-xl border-b-4 border-primary/70 active:border-b-0 transition-all">
                        <UserPlus className="mr-2 h-4 w-4" /> Add Another
                    </Button>
                    <Button variant="outline" asChild className="font-bold h-12 rounded-xl border-slate-200 bg-white">
                        <Link href={`/admin/students/profile/${successData.studentId}`}>
                            <ExternalLink className="mr-2 h-4 w-4" /> View Profile
                        </Link>
                    </Button>
                    <Button variant="outline" asChild className="font-bold h-12 rounded-xl border-slate-200 bg-white">
                        <Link href="/admin/students">
                            <ListFilter className="mr-2 h-4 w-4" /> Student List
                        </Link>
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
                <div className="bg-rose-50 border-2 border-rose-100 text-rose-700 p-4 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-2">
                    <div className="h-10 w-10 bg-rose-100 rounded-full flex items-center justify-center shrink-0">
                        <AlertCircle className="h-6 w-6 text-rose-600" />
                    </div>
                    <span className="font-bold text-sm">{error}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* SECTION A: Basic Information */}
                <div className="space-y-6 bg-slate-50/40 p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <SectionHeader icon={Users} title="Basic Information" desc="Personal Staff/Identity Details" />
                    <div className="grid gap-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="firstName" className="text-xs font-black text-slate-500 uppercase tracking-widest">First Name *</Label>
                                <Input id="firstName" name="firstName" required placeholder="Samuel" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="lastName" className="text-xs font-black text-slate-500 uppercase tracking-widest">Last Name *</Label>
                                <Input id="lastName" name="lastName" required placeholder="Jackson" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="middleName" className="text-xs font-black text-slate-500 uppercase tracking-widest">Middle Name (Optional)</Label>
                            <Input id="middleName" name="middleName" placeholder="Oluwaseun" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="gender" className="text-xs font-black text-slate-500 uppercase tracking-widest">Gender *</Label>
                                <select name="gender" required className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium shadow-sm cursor-pointer">
                                    <option value="">Select...</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="dateOfBirth" className="text-xs font-black text-slate-500 uppercase tracking-widest">Date of Birth</Label>
                                <Input id="dateOfBirth" name="dateOfBirth" type="date" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION B: Academic Placement */}
                <div className="space-y-6 bg-slate-50/40 p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <SectionHeader icon={GraduationCap} title="Academic Placement" desc="Course & Class Assignment" />
                    <div className="grid gap-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="classId" className="text-xs font-black text-slate-500 uppercase tracking-widest">Class *</Label>
                                <select
                                    name="classId"
                                    required
                                    value={selectedClassId}
                                    onChange={(e) => {
                                        setSelectedClassId(e.target.value);
                                        setSelectedArmId("NONE");
                                    }}
                                    className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold shadow-sm cursor-pointer"
                                >
                                    <option value="" disabled>Select Class</option>
                                    {classes.map((cls) => (
                                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="classArmId" className="text-xs font-black text-slate-500 uppercase tracking-widest">Class Arm</Label>
                                <select
                                    name="classArmId"
                                    value={selectedArmId}
                                    onChange={(e) => setSelectedArmId(e.target.value)}
                                    disabled={!selectedClassId}
                                    className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50 disabled:bg-slate-50"
                                >
                                    <option value="NONE">General / None</option>
                                    {filteredArms.map((arm) => (
                                        <option key={arm.id} value={arm.id}>{arm.name}</option>
                                    ))}
                                </select>
                                {!selectedClassId && <p className="text-[9px] text-amber-600 font-bold mt-1 uppercase tracking-tight">Select a class first</p>}
                            </div>
                        </div>

                        {/* SECTION C: Identification */}
                        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                            <div className="space-y-2">
                                <Label htmlFor="admissionNumber" className="text-xs font-black text-slate-500 uppercase tracking-widest flex justify-between">
                                    <span>Admission # *</span>
                                </Label>
                                <Input
                                    id="admissionNumber"
                                    name="admissionNumber"
                                    value={admissionId}
                                    onChange={e => setAdmissionId(e.target.value)}
                                    placeholder="Leave for AUTO"
                                    className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500 font-mono text-xs font-bold"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="enrollmentDate" className="text-xs font-black text-slate-500 uppercase tracking-widest">Enrollment Date *</Label>
                                <Input id="enrollmentDate" name="enrollmentDate" type="date" required value={enrollDate} onChange={e => setEnrollDate(e.target.value)} className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION D: Parent / Guardian */}
                <div className="space-y-6 bg-slate-50/40 p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <SectionHeader icon={Info} title="Parent / Guardian" desc="Primary Contact Information" />
                    <div className="grid gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="parentName" className="text-xs font-black text-slate-500 uppercase tracking-widest">Parent/Guardian Name *</Label>
                            <Input id="parentName" name="parentName" required placeholder="Mr & Mrs Jackson" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500 font-medium" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="parentPhone" className="text-xs font-black text-slate-500 uppercase tracking-widest">Phone Number *</Label>
                                <Input id="parentPhone" name="parentPhone" required placeholder="+234..." className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="parentEmail" className="text-xs font-black text-slate-500 uppercase tracking-widest">Email (Optional)</Label>
                                <Input id="parentEmail" name="parentEmail" type="email" placeholder="parent@example.com" className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION E: Optional Info */}
                <div className="space-y-6 bg-slate-50/40 p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <SectionHeader icon={ShieldCheck} title="Optional Details" desc="Biometrics & Residential Info" />
                    <div className="grid gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="address" className="text-xs font-black text-slate-500 uppercase tracking-widest">Home Address</Label>
                            <Input id="address" name="address" placeholder="Residential location..." className="h-12 bg-white rounded-xl border-slate-200 focus:ring-indigo-500" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="passportPhoto" className="text-xs font-black text-slate-500 uppercase tracking-widest">Passport Photo</Label>
                            <div className="flex items-center gap-4 group">
                                {passportDataUrl ? (
                                    <img
                                        src={passportDataUrl}
                                        alt="Passport preview"
                                        className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                                    />
                                ) : (
                                    <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-indigo-400 transition-colors shrink-0">
                                        <RefreshCw className="h-6 w-6" />
                                    </div>
                                )}
                                <Input
                                    id="passportPhoto"
                                    type="file"
                                    accept="image/*"
                                    className="bg-white cursor-pointer h-12 flex-1 pt-3.5 px-3 rounded-xl border-slate-200 text-xs text-slate-500 file:hidden"
                                    onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) {
                                            setPassportDataUrl(null);
                                            setPassportNotice(null);
                                            return;
                                        }
                                        try {
                                            const opt = await optimizeClientImageFile(f, "passport");
                                            setPassportDataUrl(opt.dataUrl);
                                            setPassportNotice(
                                                `Optimized (${Math.max(1, Math.round(opt.optimizedBytes / 1024))} KB)`
                                            );
                                        } catch (err: any) {
                                            setPassportDataUrl(null);
                                            setError(err?.message || "Invalid passport photo.");
                                        }
                                    }}
                                />
                            </div>
                            {passportNotice && (
                                <p className="text-[11px] font-semibold text-emerald-700">{passportNotice}</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* NDPA Section 31 Parental Consent Attestation */}
            <input type="hidden" name="consentFormSubmitted" value="1" />
            <div className="mt-6 rounded-3xl border border-emerald-200/80 bg-emerald-50/40 p-6 md:p-8 shadow-sm space-y-4">
                <div className="flex items-center gap-3 border-b border-emerald-200/70 pb-4">
                    <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-slate-900">
                            NDPA Section 31 Parental Consent &amp; Attestation
                        </h3>
                        <p className="text-xs text-slate-600">
                            Confirm guardian authorization before storing records for a child/minor. Parents can update these toggles at any time in the Parent Portal.
                        </p>
                    </div>
                </div>

                <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-4 cursor-pointer">
                    <input
                        type="checkbox"
                        name="consentCoreProcessing"
                        value="true"
                        defaultChecked
                        required
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-xs leading-relaxed text-slate-700">
                        <strong className="text-slate-900 block">
                            Core Educational &amp; Statutory Processing (Required)
                        </strong>
                        Parent or legal guardian has authorized storage and processing of student bio-data, enrollment, CBT exams, attendance, report sheets, and emergency welfare details.
                    </span>
                </label>

                <div className="grid gap-3 md:grid-cols-3">
                    <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 cursor-pointer">
                        <input
                            type="checkbox"
                            name="consentAcademicAnalytics"
                            value="true"
                            defaultChecked
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                        />
                        <span className="text-xs text-slate-600">
                            <strong className="text-slate-900 block">Academic Analytics</strong>
                            Automated subject trends &amp; progress diagnostics.
                        </span>
                    </label>
                    <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 cursor-pointer">
                        <input
                            type="checkbox"
                            name="consentMediaPublicity"
                            value="true"
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                        />
                        <span className="text-xs text-slate-600">
                            <strong className="text-slate-900 block">School Media &amp; Publicity</strong>
                            Optional photos in newsletters &amp; honours galleries.
                        </span>
                    </label>
                    <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 cursor-pointer">
                        <input
                            type="checkbox"
                            name="consentThirdPartyEdtech"
                            value="true"
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                        />
                        <span className="text-xs text-slate-600">
                            <strong className="text-slate-900 block">Third-Party EdTech</strong>
                            Vetted external learning integrations (optional).
                        </span>
                    </label>
                </div>
            </div>

            <div className="flex bg-white/80 backdrop-blur-md items-center sticky bottom-6 p-4 border border-slate-200 mt-10 justify-between rounded-2xl shadow-2xl z-20">
                <div className="flex items-center gap-2 px-2">
                    <div className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
                    <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Drafting active profile</p>
                </div>
                <div className="flex gap-4">
                    <Button type="button" variant="ghost" className="font-bold text-slate-500 hover:bg-slate-100 h-12 rounded-xl px-6" asChild>
                        <Link href="/admin/students">Cancel</Link>
                    </Button>
                    <Button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 text-white shadow-xl shadow-primary/30 font-black px-10 h-12 rounded-xl border-b-4 border-primary/70 active:border-b-0 transition-all flex items-center">
                        {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <><UserPlus className="mr-2 h-5 w-5" /> Enrol Student</>}
                    </Button>
                </div>
            </div>
        </form>
    );
}
