"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { classTeacherUpdateStudent } from "@/app/actions/class-teacher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    CheckCircle2,
    AlertCircle,
    Loader2,
    Save,
    UserCircle2,
    Users,
    Info,
    Camera,
    X,
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

export function StudentEditForm({ student }: { student: any }) {
    const router = useRouter();

    // Biodata form state
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Photo state
    const [photoPreview, setPhotoPreview] = useState<string | null>(student.passportPhoto || null);
    const [photoMessage, setPhotoMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ── Biodata Submit ────────────────────────────────────────────────────────
    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setMessage(null);

        const formData = new FormData(e.currentTarget);
        
        // Add photo to formData if it has changed
        if (hasNewPhoto && photoPreview) {
            formData.append("passportPhoto", photoPreview);
        }

        const res = await classTeacherUpdateStudent(student.id, formData);

        if (res?.error) {
            setMessage({ type: "error", text: res.error });
        } else {
            setMessage({ type: "success", text: "Student record updated successfully. Redirecting..." });
            setTimeout(() => {
                router.push("/class/students");
                router.refresh();
            }, 1000);
        }
        setLoading(false);
    }

    // ── Photo Upload ──────────────────────────────────────────────────────────
    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setPhotoMessage({ type: "error", text: "Only image files are allowed." });
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setPhotoMessage({ type: "error", text: "Image exceeds 2 MB limit. Please compress or choose a smaller file." });
            return;
        }

        // Compress via canvas: max 800×800, JPEG 75% quality → keeps base64 well under 300KB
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
            setPhotoMessage({ type: "error", text: "Failed to load image. Please try a different file." });
        };
        img.src = objectUrl;
    }


    function handleClearPhoto() {
        setPhotoPreview(student.passportPhoto || null);
        setPhotoMessage(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    const SectionHeader = ({ icon: Icon, title, desc }: { icon: any; title: string; desc?: string }) => (
        <div className="mb-6 flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-xl">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">{title}</h3>
                {desc && <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight italic">{desc}</p>}
            </div>
        </div>
    );

    const hasNewPhoto = photoPreview && photoPreview !== student.passportPhoto;

    return (
        <div className="space-y-6">
            {/* ── Passport Photo Card ─────────────────────────────────────── */}
            <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-6">
                <SectionHeader icon={Camera} title="Passport Photograph" desc="Max 2MB · JPG, PNG, WEBP accepted" />

                <div className="flex flex-col sm:flex-row items-center gap-6">
                    {/* Photo Preview */}
                    <div className="relative shrink-0">
                        <div className="relative h-28 w-28 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 shadow-inner flex items-center justify-center">
                            {photoPreview ? (
                                <Image
                                    src={photoPreview}
                                    alt="Passport preview"
                                    fill
                                    className="object-cover"
                                    sizes="112px"
                                    unoptimized={photoPreview.startsWith("data:")}
                                />
                            ) : (
                                <UserCircle2 className="h-16 w-16 text-slate-300" />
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
                                <>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleClearPhoto}
                                        className="h-9 px-3 rounded-xl text-slate-400 hover:text-rose-500"
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </>
                            )}
                        </div>

                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                            {hasNewPhoto
                                ? "Photo selected. It will be saved when you click Save Changes below."
                                : "Select a new image to replace the current photo."
                            }
                        </p>

                        {photoMessage && (
                            <div className={cn(
                                "flex items-center gap-2 text-xs font-bold rounded-xl px-3 py-2",
                                photoMessage.type === "success"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-rose-50 text-rose-600"
                            )}>
                                {photoMessage.type === "success"
                                    ? <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    : <AlertCircle className="h-4 w-4 shrink-0" />
                                }
                                {photoMessage.text}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Biodata Form ────────────────────────────────────────────── */}
            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Success / Error Banner */}
                {message && (
                    <div className={cn(
                        "flex items-center gap-3 p-4 rounded-2xl border-2 text-sm font-bold animate-in slide-in-from-top-2",
                        message.type === "success"
                            ? "bg-emerald-50 border-emerald-100 text-emerald-700"
                            : "bg-rose-50 border-rose-100 text-rose-600"
                    )}>
                        {message.type === "success"
                            ? <CheckCircle2 className="h-5 w-5 shrink-0" />
                            : <AlertCircle className="h-5 w-5 shrink-0" />
                        }
                        {message.text}
                    </div>
                )}

                {/* Personal Information */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-6">
                    <SectionHeader icon={Users} title="Personal Information" desc="Core identity details" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">First Name *</Label>
                            <Input name="firstName" defaultValue={student.firstName} required className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Last Name *</Label>
                            <Input name="lastName" defaultValue={student.lastName} required className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Middle Name</Label>
                            <Input name="middleName" defaultValue={student.middleName || ""} className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Date of Birth</Label>
                            <Input
                                name="dateOfBirth"
                                type="date"
                                defaultValue={student.dateOfBirth ? new Date(student.dateOfBirth).toISOString().split("T")[0] : ""}
                                className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Gender *</Label>
                            <select
                                name="gender"
                                defaultValue={student.gender}
                                className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 focus:bg-white"
                            >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Home Address</Label>
                            <Input name="address" defaultValue={student.address || ""} className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                    </div>
                </div>

                {/* Parent / Guardian */}
                <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-6">
                    <SectionHeader icon={Info} title="Parent / Guardian" desc="Contact & support details" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Name *</Label>
                            <Input name="parentName" defaultValue={student.parentName} required className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Phone *</Label>
                            <Input name="parentPhone" defaultValue={student.parentPhone} required className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Email</Label>
                            <Input name="parentEmail" type="email" defaultValue={student.parentEmail || ""} className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                        <div className="sm:col-span-2 space-y-2">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Guardian Home Address</Label>
                            <Input name="parentAddress" defaultValue={student.parentAddress || ""} className="h-12 bg-slate-50 rounded-xl border-slate-200 focus:bg-white" />
                        </div>
                    </div>
                </div>

                {/* Locked Fields */}
                <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-5">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                        <span className="h-2 w-2 bg-slate-300 rounded-full" /> Read-Only Fields (admin managed)
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Admission No.</p>
                            <p className="font-mono font-black text-slate-700 text-sm">{student.admissionNumber}</p>
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Portal Email</p>
                            <p className="font-medium text-slate-600 text-xs truncate">{student.user?.email || "—"}</p>
                        </div>
                    </div>
                </div>

                {/* Sticky Footer */}
                <div className="sticky bottom-6 flex flex-col-reverse sm:flex-row justify-end gap-3 p-4 bg-white/95 backdrop-blur-md border border-slate-200 rounded-3xl shadow-2xl z-20">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => router.back()}
                        className="font-bold text-slate-500 hover:bg-slate-100 h-12 rounded-2xl px-6 w-full sm:w-auto"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={loading}
                        className="bg-primary hover:bg-primary/90 text-white font-black h-12 rounded-2xl px-10 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 w-full sm:w-auto"
                    >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Save Changes
                    </Button>
                </div>
            </form>
        </div>
    );
}
