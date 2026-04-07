"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { addStudent } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, AlertCircle, Loader2, ArrowLeft, RefreshCw, UserPlus } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ClassOption = { id: string; name: string };

export function StudentRegistrationForm({ classes }: { classes: ClassOption[] }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    // Smart Defaults
    const [admissionId, setAdmissionId] = useState("");
    const [enrollDate, setEnrollDate] = useState("");

    // Section headers
    const SectionHeader = ({ title, desc }: { title: string, desc?: string }) => (
        <div className="mb-4 border-b border-slate-100 pb-2">
            <h3 className="text-lg font-bold text-slate-800">{title}</h3>
            {desc && <p className="text-xs text-slate-500 font-medium">{desc}</p>}
        </div>
    );

    useEffect(() => {
        // Generate random default Admission ID (User can edit)
        const year = new Date().getFullYear().toString().substring(2);
        const rand = Math.floor(1000 + Math.random() * 9000);
        setAdmissionId(`STD/${year}/${rand}`);
        
        // Default Enrollment Date to Today
        const today = new Date().toISOString().split('T')[0];
        setEnrollDate(today);
    }, []);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setSuccess(false);

        const formData = new FormData(e.currentTarget);
        
        try {
            const res = await addStudent(formData);
            
            if (res?.error) {
                setError(res.error as string);
            } else if (res?.success) {
                setSuccess(true);
            }
        } catch (err: any) {
            setError("A critical error occurred connecting to the backend.");
        } finally {
            setLoading(false);
        }
    }

    if (success) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-500">
                <div className="h-20 w-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6 ring-8 ring-emerald-50">
                    <CheckCircle2 className="h-10 w-10" />
                </div>
                <h2 className="text-3xl font-extrabold text-slate-900 mb-2">Student Added Successfully!</h2>
                <p className="text-slate-500 max-w-md mb-8">The student has been fully enrolled, given an auto-generated login email, and bound to the class records.</p>
                
                <div className="flex gap-4">
                    <Button onClick={() => {
                        setSuccess(false);
                        const rand = Math.floor(1000 + Math.random() * 9000);
                        setAdmissionId(`STD/${new Date().getFullYear().toString().substring(2)}/${rand}`);
                    }} className="font-bold">
                        <UserPlus className="mr-2 h-4 w-4"/> Add Another
                    </Button>
                    <Button variant="outline" asChild className="font-bold border-slate-200">
                        <Link href="/admin/students">View Student List</Link>
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-10">
            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-center gap-3 animate-in fade-in">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span className="font-semibold text-sm">{error}</span>
                </div>
            )}

            {/* SECTION 1: Basic Information */}
            <section className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                <SectionHeader title="1. Basic Information" desc="Identify the student" />
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="firstName" className="text-slate-700 font-semibold">First Name <span className="text-rose-500">*</span></Label>
                        <Input id="firstName" name="firstName" required placeholder="e.g. Samuel" className="bg-white" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="lastName" className="text-slate-700 font-semibold">Last Name <span className="text-rose-500">*</span></Label>
                        <Input id="lastName" name="lastName" required placeholder="e.g. Jackson" className="bg-white" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="middleName" className="text-slate-700 font-semibold">Middle Name</Label>
                        <Input id="middleName" name="middleName" placeholder="Optional" className="bg-white" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="gender" className="text-slate-700 font-semibold">Gender <span className="text-rose-500">*</span></Label>
                            <select name="gender" required className="w-full h-10 px-3 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-sm">
                                <option value="">Select...</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="dateOfBirth" className="text-slate-700 font-semibold">Date of Birth <span className="text-rose-500">*</span></Label>
                            <Input id="dateOfBirth" name="dateOfBirth" type="date" required className="bg-white" />
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 2: Academic Information */}
            <section className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                <SectionHeader title="2. Academic Information" desc="Core system logic and placement" />
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="classId" className="text-slate-700 font-semibold">Class <span className="text-rose-500">*</span></Label>
                        <select name="classId" required defaultValue="" className="w-full h-10 px-3 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-sm">
                            <option value="" disabled>Select a class</option>
                            {classes.map((cls) => (
                                <option key={cls.id} value={cls.id}>{cls.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="classArm" className="text-slate-700 font-semibold">Class Arm</Label>
                        <Input id="classArm" name="classArm" placeholder="e.g. Science, Art, A, B (Optional)" className="bg-white" />
                    </div>
                    <div className="space-y-1.5 relative">
                        <Label htmlFor="admissionNumber" className="text-slate-700 font-semibold flex justify-between">
                            <span>Admission Number <span className="text-rose-500">*</span></span>
                            <span className="text-[10px] text-slate-400 font-normal uppercase tracking-wider">Auto-generated</span>
                        </Label>
                        <Input id="admissionNumber" name="admissionNumber" required value={admissionId} onChange={e => setAdmissionId(e.target.value)} className="bg-white font-mono" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="enrollmentDate" className="text-slate-700 font-semibold">Enrollment Date <span className="text-rose-500">*</span></Label>
                        <Input id="enrollmentDate" name="enrollmentDate" type="date" required value={enrollDate} onChange={e => setEnrollDate(e.target.value)} className="bg-white" />
                    </div>
                </div>
            </section>

            {/* SECTION 3: Parent / Guardian Info */}
            <section className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                <SectionHeader title="3. Parent / Guardian Info" desc="Emergency contact and future parent portal access" />
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="parentName" className="text-slate-700 font-semibold">Parent/Guardian Name <span className="text-rose-500">*</span></Label>
                        <Input id="parentName" name="parentName" required placeholder="Full Name" className="bg-white" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="parentPhone" className="text-slate-700 font-semibold">Phone Number <span className="text-rose-500">*</span></Label>
                        <Input id="parentPhone" name="parentPhone" required placeholder="e.g. +1 555 1234" className="bg-white" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="parentEmail" className="text-slate-700 font-semibold">Email Address</Label>
                        <Input id="parentEmail" name="parentEmail" type="email" placeholder="Optional" className="bg-white" />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="parentAddress" className="text-slate-700 font-semibold">Home Address</Label>
                        <Input id="parentAddress" name="parentAddress" placeholder="Optional" className="bg-white" />
                    </div>
                </div>
            </section>

            {/* SECTION 4: Student Profile Photo */}
            <section className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
                <SectionHeader title="4. Student Profile (Optional)" desc="Biometric or passport photo upload" />
                <div className="space-y-1.5">
                    <Input id="passportPhoto" name="passportPhoto" type="file" accept="image/*" className="bg-white cursor-pointer w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 transition-all" />
                </div>
            </section>

            {/* Hidden System Fields handled implicitly by Action Logic + DB defaults */}

            <div className="flex bg-white items-center sticky bottom-0 p-4 border-t border-slate-200 mt-6 justify-between rounded-xl shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.05)] z-10">
                <p className="text-xs text-slate-500 font-medium hidden sm:block">Status will default to Active.</p>
                <div className="flex gap-3">
                    <Button type="button" variant="ghost" className="font-semibold text-slate-600 hover:bg-slate-100" asChild>
                        <Link href="/admin/students">Cancel</Link>
                    </Button>
                    <Button type="submit" disabled={loading} className="bg-primary text-white shadow-md font-bold px-8">
                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Register Student"}
                    </Button>
                </div>
            </div>
        </form>
    );
}
