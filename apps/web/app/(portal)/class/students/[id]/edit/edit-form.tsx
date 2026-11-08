"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { classTeacherUpdateStudent } from "@/app/actions/class-teacher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

function SectionHeading({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="pb-4 mb-5 border-b border-slate-200">
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">{title}</h2>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">{subtitle}</p>
        </div>
    );
}

export function StudentEditForm({ student }: { student: any }) {
    const router = useRouter();

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const [photoPreview, setPhotoPreview] = useState<string | null>(student.passportPhoto || null);
    const [photoMessage, setPhotoMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const hasNewPhoto = photoPreview && photoPreview !== student.passportPhoto;

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setMessage(null);

        const formData = new FormData(e.currentTarget);

        if (hasNewPhoto && photoPreview) {
            formData.append("passportPhoto", photoPreview);
        }

        const res = await classTeacherUpdateStudent(student.id, formData);

        if (res?.error) {
            setMessage({ type: "error", text: res.error });
        } else {
            setMessage({ type: "success", text: "Student record updated successfully. Redirecting to roster..." });
            setTimeout(() => {
                router.push("/class/students");
                router.refresh();
            }, 900);
        }
        setLoading(false);
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setPhotoMessage({ type: "error", text: "Only image files are allowed." });
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setPhotoMessage({ type: "error", text: "Image exceeds 2 MB limit. Choose a smaller file." });
            return;
        }

        const img = new window.Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
            const MAX = 800;
            let { width, height } = img;
            if (width > MAX || height > MAX) {
                if (width > height) {
                    height = Math.round((height * MAX) / width);
                    width = MAX;
                } else {
                    width = Math.round((width * MAX) / height);
                    height = MAX;
                }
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
            setPhotoMessage({ type: "error", text: "Failed to load image. Please try another file." });
        };
        img.src = objectUrl;
    }

    function handleClearPhoto() {
        setPhotoPreview(student.passportPhoto || null);
        setPhotoMessage(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    return (
        <div className="space-y-6">
            {/* Passport Photograph Card */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6">
                <SectionHeading
                    title="Passport Photograph"
                    subtitle="Upload a clear square or portrait photo (JPG, PNG, or WEBP up to 2 MB)."
                />

                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                    <div className="relative h-28 w-28 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                        {photoPreview ? (
                            <Image
                                src={photoPreview}
                                alt="Student passport preview"
                                fill
                                className="object-cover"
                                sizes="112px"
                                unoptimized={photoPreview.startsWith("data:")}
                            />
                        ) : (
                            <span className="text-2xl font-black text-slate-500 uppercase">
                                {student.firstName?.[0]}
                                {student.lastName?.[0]}
                            </span>
                        )}
                    </div>

                    <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleFileSelect}
                            id="photo-upload-input"
                        />

                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                            <label
                                htmlFor="photo-upload-input"
                                className="cursor-pointer inline-flex items-center justify-center h-10 px-4 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary/90 transition-colors shadow-sm"
                            >
                                Choose New Photo
                            </label>

                            {hasNewPhoto && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleClearPhoto}
                                    className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    Revert Photo
                                </Button>
                            )}
                        </div>

                        <p className="text-xs font-semibold text-slate-600">
                            {hasNewPhoto ? (
                                <span className="text-amber-700">
                                    New photograph staged. Click Save Changes below to apply it.
                                </span>
                            ) : (
                                "Current passport photo will remain unchanged unless replaced."
                            )}
                        </p>

                        {photoMessage && (
                            <div
                                className={cn(
                                    "text-xs font-bold rounded-xl px-3.5 py-2.5 border",
                                    photoMessage.type === "success"
                                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                        : "bg-rose-50 border-rose-200 text-rose-700"
                                )}
                            >
                                {photoMessage.text}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Biodata & Guardian Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
                {message && (
                    <div
                        className={cn(
                            "p-4 rounded-2xl border text-sm font-bold",
                            message.type === "success"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-rose-50 border-rose-200 text-rose-700"
                        )}
                    >
                        {message.text}
                    </div>
                )}

                {/* Personal Information */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6">
                    <SectionHeading
                        title="Personal Information"
                        subtitle="Legal student identity, gender, date of birth, and home address."
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">
                                First Name <span className="text-rose-600">*</span>
                            </Label>
                            <Input
                                name="firstName"
                                defaultValue={student.firstName}
                                required
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">
                                Last Name <span className="text-rose-600">*</span>
                            </Label>
                            <Input
                                name="lastName"
                                defaultValue={student.lastName}
                                required
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Middle Name</Label>
                            <Input
                                name="middleName"
                                defaultValue={student.middleName || ""}
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Date of Birth</Label>
                            <Input
                                name="dateOfBirth"
                                type="date"
                                defaultValue={
                                    student.dateOfBirth
                                        ? new Date(student.dateOfBirth).toISOString().split("T")[0]
                                        : ""
                                }
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">
                                Gender <span className="text-rose-600">*</span>
                            </Label>
                            <select
                                name="gender"
                                defaultValue={student.gender}
                                className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                            >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Home Address</Label>
                            <Input
                                name="address"
                                defaultValue={student.address || ""}
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                    </div>
                </div>

                {/* Parent / Guardian */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6">
                    <SectionHeading
                        title="Parent & Guardian Contact"
                        subtitle="Primary emergency and communication details for this student's guardian."
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">
                                Guardian Full Name <span className="text-rose-600">*</span>
                            </Label>
                            <Input
                                name="parentName"
                                defaultValue={student.parentName}
                                required
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">
                                Guardian Phone <span className="text-rose-600">*</span>
                            </Label>
                            <Input
                                name="parentPhone"
                                defaultValue={student.parentPhone}
                                required
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Guardian Email</Label>
                            <Input
                                name="parentEmail"
                                type="email"
                                defaultValue={student.parentEmail || ""}
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                        <div className="sm:col-span-2 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">Guardian Address</Label>
                            <Input
                                name="parentAddress"
                                defaultValue={student.parentAddress || ""}
                                className="h-11 bg-white rounded-xl border-slate-300 text-sm font-semibold text-slate-900"
                            />
                        </div>
                    </div>
                </div>

                {/* Admin-Managed Fields */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                        System-Managed Identifiers (Read Only)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="bg-white border border-slate-200 rounded-xl p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Admission Number
                            </p>
                            <p className="font-mono font-black text-slate-900 text-sm mt-0.5">
                                {student.admissionNumber}
                            </p>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Student Portal Email
                            </p>
                            <p className="font-semibold text-slate-800 text-sm mt-0.5 truncate">
                                {student.user?.email || "Not assigned"}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Sticky Footer Actions */}
                <div className="sticky bottom-3 sm:bottom-5 flex flex-col-reverse sm:flex-row justify-end gap-2.5 p-4 bg-white border border-slate-200 rounded-2xl shadow-lg z-20">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.back()}
                        className="h-10 px-5 rounded-xl border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 w-full sm:w-auto"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={loading}
                        className="bg-primary hover:bg-primary/90 text-white font-bold h-10 px-8 rounded-xl shadow-sm text-xs flex items-center justify-center gap-2 w-full sm:w-auto"
                    >
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {loading ? "Saving Changes..." : "Save Changes"}
                    </Button>
                </div>
            </form>
        </div>
    );
}
