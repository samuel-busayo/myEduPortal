"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateStudent, resetStudentPassword } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
    CheckCircle2, 
    AlertCircle, 
    Loader2, 
    UserCircle, 
    ShieldCheck, 
    GraduationCap, 
    Users, 
    Info, 
    Key, 
    RefreshCcw,
    Mail,
    Phone,
    MapPin,
    Calendar,
    Save,
    Camera,
    X
} from "lucide-react";
import { cn } from "@/lib/utils";

type ClassOption = { id: string; name: string };
type ArmOption = { id: string; name: string; classId: string };

interface StudentFormProps {
    student: any;
    classes: ClassOption[];
    allArms: ArmOption[];
    themePrimary?: string;
}

export function StudentProfileForm({ student, classes, allArms, themePrimary = "#1d4ed8" }: StudentFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Photo upload states
    const [photoPreview, setPhotoPreview] = useState<string | null>(student.passportPhoto || null);
    const [photoMessage, setPhotoMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Form State (initialized from student data)
    const [selectedClassId, setSelectedClassId] = useState(student.classId);
    const [selectedArmId, setSelectedArmId] = useState(student.classArmId || "NONE");

    // Filter arms based on selected class
    const filteredArms = allArms.filter(arm => arm.classId === selectedClassId);

    // Calculate default password formula for display safely
    const firstInitial = (student.firstName || "s").charAt(0).toLowerCase();
    const defaultPwdHint = `${firstInitial}.${(student.lastName || "student").toLowerCase().replace(/\s+/g, '')}`;

    const hasNewPhoto = photoPreview && photoPreview !== student.passportPhoto;
    const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setPhotoMessage({ type: "error", text: "Only image files are allowed." });
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setPhotoMessage({ type: "error", text: "Image exceeds 2 MB limit." });
            return;
        }

        const img = new window.Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
            const MAX = 800;
            let { width, height } = img;
            if (width > MAX || height > MAX) {
                if (width > height) { height = Math.round((height * MAX) / width); width = MAX; }
                else { width = Math.round((width * MAX) / height); height = MAX; }
            }
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL("image/jpeg", 0.75);
            URL.revokeObjectURL(objectUrl);
            setPhotoPreview(compressed);
            setPhotoMessage(null);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            setPhotoMessage({ type: "error", text: "Failed to load image." });
        };
        img.src = objectUrl;
    }

    function handleClearPhoto() {
        setPhotoPreview(student.passportPhoto || null);
        setPhotoMessage(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setMessage(null);

        const formData = new FormData(e.currentTarget);
        if (hasNewPhoto && photoPreview) {
            formData.append("passportPhoto", photoPreview);
        }
        
        try {
            const res = await updateStudent(student.id, formData);
            if (res?.error) {
                setError(res.error);
            } else if (res?.success) {
                setMessage({ type: 'success', text: 'Student profile updated successfully.' });
                router.refresh();
            }
        } catch (err: any) {
            setError("Critical error updating profile.");
        } finally {
            setLoading(false);
        }
    }

    async function handleResetPassword() {
        if (!confirm("Are you sure you want to reset this student's password to the default formula?")) return;
        setResetLoading(true);
        setMessage(null);
        
        try {
            const res = await resetStudentPassword(student.id);
            if (res.error) {
                setError(res.error);
            } else {
                setMessage({ 
                    type: 'success', 
                    text: `Password successfully reset to: ${res.newPassword}` 
                });
            }
        } catch (err) {
            setError("Failed to reset password.");
        } finally {
            setResetLoading(false);
        }
    }

    const SectionHeader = ({ icon: Icon, title, desc }: { icon: any, title: string, desc?: string }) => (
        <div className="mb-6 flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">{title}</h3>
                {desc && <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight italic">{desc}</p>}
            </div>
        </div>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sidebar / Quick Info */}
            <div className="lg:col-span-4 space-y-6">
                <div className="bg-slate-900 text-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] relative overflow-hidden shadow-2xl">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-3xl -ml-16 -mb-16" />
                    
                    <div className="relative z-10 flex flex-col items-center text-center">
                        <div className="h-24 w-24 bg-primary rounded-3xl flex items-center justify-center text-3xl font-black mb-4 border-2 border-white/20 shadow-xl overflow-hidden relative shrink-0">
                            {student.passportPhoto ? (
                                <img src={student.passportPhoto} alt={`${student.firstName} ${student.lastName} Passport`} className="h-full w-full object-cover" />
                            ) : (
                                <span>{student.firstName[0]}{student.lastName[0]}</span>
                            )}
                        </div>
                        <h2 className="text-2xl font-black">{student.firstName} {student.lastName}</h2>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest mt-2 border border-white/5">
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                            {student.status}
                        </div>
                        
                        <div className="w-full mt-8 pt-6 border-t border-white/10 space-y-4">
                            <div className="flex flex-col items-center">
                                <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest leading-normal mb-1">Student/Portal ID</span>
                                <span className="text-xl font-mono font-black text-indigo-400 tracking-tighter">{student.admissionNumber}</span>
                            </div>
                            <div className="flex flex-col items-center">
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-normal">Default Password Hint</span>
                                <span className="text-sm font-medium text-slate-300 italic">{defaultPwdHint}</span>
                            </div>
                        </div>

                        <Button 
                            onClick={handleResetPassword}
                            disabled={resetLoading}
                            variant="outline" 
                            className="w-full mt-8 bg-white/5 border-white/10 hover:bg-white/10 text-white font-black h-12 rounded-2xl"
                        >
                            {resetLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCcw className="h-4 w-4 mr-2" />}
                            Reset to Default PWD
                        </Button>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 text-slate-600">
                            <Mail className="h-4 w-4 shrink-0" />
                            <span className="text-xs font-medium truncate">{student.user?.email || "No email assigned"}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600">
                            <Phone className="h-4 w-4 shrink-0" />
                            <span className="text-xs font-medium">{student.parentPhone || "No parent phone listed"}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-600">
                            <Calendar className="h-4 w-4 shrink-0" />
                            <span className="text-xs font-medium">Joined {student.createdAt ? new Date(student.createdAt).toLocaleDateString() : "N/A"}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Form */}
            <div className="lg:col-span-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {message && (
                        <div className={cn(
                            "p-4 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-2 border-2",
                            message.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"
                        )}>
                            <div className={cn(
                                "h-10 w-10 rounded-full flex items-center justify-center shrink-0",
                                message.type === 'success' ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"
                            )}>
                                {message.type === 'success' ? <CheckCircle2 className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
                            </div>
                            <span className="font-bold text-sm tracking-tight">{message.text}</span>
                        </div>
                    )}
                    {error && (
                        <div className="bg-rose-50 border-2 border-rose-100 text-rose-700 p-4 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-2">
                             <div className="h-10 w-10 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center shrink-0">
                                <AlertCircle className="h-6 w-6" />
                            </div>
                            <span className="font-bold text-sm">{error}</span>
                        </div>
                    )}

                    {/* Passport Photograph Section */}
                    <div className="bg-white border border-slate-200/60 shadow-sm rounded-3xl p-6 sm:p-8">
                        <SectionHeader icon={Camera} title="Passport Photograph" desc="Max 2MB · JPG, PNG, WEBP accepted" />

                        <div className="flex flex-col sm:flex-row items-center gap-6">
                            {/* Photo Preview */}
                            <div className="relative shrink-0">
                                <div className="relative h-28 w-28 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 shadow-inner flex items-center justify-center">
                                    {photoPreview ? (
                                        <img
                                            src={photoPreview}
                                            alt="Passport preview"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <UserCircle className="h-16 w-16 text-slate-300" />
                                    )}
                                </div>
                                {photoPreview && (
                                    <div className={cn(
                                        "absolute -top-1 -right-1 h-4 w-4 rounded-full border-2 border-white",
                                        hasNewPhoto ? "bg-amber-400" : "bg-emerald-400"
                                    )} />
                                )}
                            </div>

                            {/* Upload Controls */}
                            <div className="flex-1 w-full space-y-3">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleFileSelect}
                                    id="photo-upload-input"
                                />

                                <div className="flex flex-wrap gap-2">
                                    <label
                                        htmlFor="photo-upload-input"
                                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-primary transition-colors"
                                    >
                                        <Camera className="h-3.5 w-3.5" /> Choose Photo
                                    </label>

                                    {hasNewPhoto && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleClearPhoto}
                                            className="h-9 px-3 rounded-xl text-slate-400 hover:text-rose-500"
                                        >
                                            <X className="h-4 w-4" /> Reset
                                        </Button>
                                    )}
                                </div>

                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-normal">
                                    {hasNewPhoto
                                        ? "New photo selected. It will be uploaded and synced when you click Update Profile."
                                        : "Select a new photograph file to replace the current student passport."
                                    }
                                </p>

                                {photoMessage && (
                                    <div className={cn(
                                        "flex items-center gap-2 text-xs font-bold rounded-xl px-3 py-2",
                                        photoMessage.type === "success"
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-rose-50 text-rose-650"
                                    )}>
                                        <AlertCircle className="h-4 w-4 shrink-0" />
                                        {photoMessage.text}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Section 1: Core Identity */}
                    <div className="bg-slate-50/50 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-200/60 shadow-inner">
                        <SectionHeader icon={Users} title="Core Identity" desc="Primary Personal Details" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">First Name *</Label>
                                <Input name="firstName" defaultValue={student.firstName} required className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Last Name *</Label>
                                <Input name="lastName" defaultValue={student.lastName} required className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Middle Name</Label>
                                <Input name="middleName" defaultValue={student.middleName || ""} className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Date of Birth</Label>
                                <Input 
                                    name="dateOfBirth" 
                                    type="date" 
                                    defaultValue={student.dateOfBirth ? new Date(student.dateOfBirth).toISOString().split('T')[0] : ""} 
                                    className="h-12 bg-white rounded-xl" 
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Gender *</Label>
                                    <select name="gender" defaultValue={student.gender} className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm font-medium">
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Status *</Label>
                                    <select name="status" defaultValue={student.status} className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm font-medium">
                                        <option value="ACTIVE">Active</option>
                                        <option value="INACTIVE">Inactive</option>
                                        <option value="GRADUATED">Graduated</option>
                                        <option value="EXPELLED">Expelled</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Academic Placement (READ ONLY ID) */}
                    <div className="bg-slate-50/50 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-200/60 shadow-inner">
                        <SectionHeader icon={GraduationCap} title="Academic Placement" desc="Course & Systematic Assignment" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex justify-between">
                                    <span>Student/Portal ID (Locked)</span>
                                    <ShieldCheck className="h-3 w-3 text-primary/70" />
                                </Label>
                                <Input value={student.admissionNumber} disabled className="h-12 bg-slate-100 rounded-xl text-slate-500 font-mono font-bold" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Enrollment Date</Label>
                                <Input name="enrollmentDate" type="date" defaultValue={student.enrollmentDate ? new Date(student.enrollmentDate).toISOString().split('T')[0] : ""} className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Class *</Label>
                                <select 
                                    name="classId" 
                                    value={selectedClassId}
                                    onChange={(e) => {
                                        setSelectedClassId(e.target.value);
                                        setSelectedArmId("NONE");
                                    }}
                                    className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm font-bold shadow-sm"
                                >
                                    {classes.map((cls) => (
                                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Class Arm</Label>
                                <select 
                                    name="classArmId"
                                    value={selectedArmId}
                                    onChange={(e) => setSelectedArmId(e.target.value)}
                                    className="w-full h-12 px-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm font-bold shadow-sm"
                                >
                                    <option value="NONE">General / None</option>
                                    {filteredArms.map((arm) => (
                                        <option key={arm.id} value={arm.id}>{arm.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Contact Details */}
                    <div className="bg-slate-50/50 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-200/60 shadow-inner">
                        <SectionHeader icon={Info} title="Contact & Guardian" desc="Residential & Support Info" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Name *</Label>
                                <Input name="parentName" defaultValue={student.parentName} required className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Phone *</Label>
                                <Input name="parentPhone" defaultValue={student.parentPhone} required className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Email</Label>
                                <Input name="parentEmail" type="email" defaultValue={student.parentEmail || ""} className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Student Residential Address</Label>
                                <Input name="address" defaultValue={student.address || ""} className="h-12 bg-white rounded-xl" />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian/Parent Home Address</Label>
                                <Input name="parentAddress" defaultValue={student.parentAddress || ""} className="h-12 bg-white rounded-xl" />
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="sticky bottom-6 flex justify-end gap-4 p-4 bg-white/80 backdrop-blur-md border border-slate-200 rounded-3xl shadow-2xl z-20">
                         <Button type="button" variant="ghost" onClick={() => router.back()} className="font-bold text-slate-500 hover:bg-slate-100 h-14 rounded-2xl px-8 transition-all">
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 text-white shadow-xl shadow-primary/20 font-black h-14 rounded-2xl px-12 border-b-4 border-primary/70 active:border-b-0 transition-all flex items-center">
                            {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
                            Update Profile
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
