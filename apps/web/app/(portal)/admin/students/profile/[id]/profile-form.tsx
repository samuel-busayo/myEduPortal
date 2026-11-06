"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { updateStudent, resetStudentPassword } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type ClassOption = { id: string; name: string };
type ArmOption = { id: string; name: string; classId: string };

interface StudentFormProps {
    student: any;
    classes: ClassOption[];
    allArms: ArmOption[];
    themePrimary?: string;
}

export function StudentProfileForm({
    student,
    classes,
    allArms,
    themePrimary = "#1d4ed8",
}: StudentFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [resetDialogOpen, setResetDialogOpen] = useState(false);
    const [newResetPassword, setNewResetPassword] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    // Passport photo states
    const [photoPreview, setPhotoPreview] = useState<string | null>(
        student.passportPhoto || null
    );
    const [photoError, setPhotoError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Dependent placement states
    const [selectedClassId, setSelectedClassId] = useState(student.classId);
    const [selectedArmId, setSelectedArmId] = useState(student.classArmId || "NONE");

    const filteredArms = allArms.filter((arm) => arm.classId === selectedClassId);

    const firstInitial = (student.firstName || "s").charAt(0).toLowerCase();
    const defaultPwdHint = `${firstInitial}.${(student.lastName || "student")
        .toLowerCase()
        .replace(/\s+/g, "")}`;

    const hasNewPhoto = Boolean(photoPreview && photoPreview !== student.passportPhoto);
    const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setPhotoError("Only JPG, PNG, or WEBP image files are accepted.");
            return;
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setPhotoError("Image exceeds the 2 MB file size limit.");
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
            const compressed = canvas.toDataURL("image/jpeg", 0.78);
            URL.revokeObjectURL(objectUrl);
            setPhotoPreview(compressed);
            setPhotoError(null);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            setPhotoError("Could not process selected image file.");
        };
        img.src = objectUrl;
    }

    function handleClearPhoto() {
        setPhotoPreview(student.passportPhoto || null);
        setPhotoError(null);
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
                setMessage({ type: "success", text: "Student profile record saved." });
                toast.success("Student profile record updated.");
                router.refresh();
            }
        } catch {
            setError("An unexpected error occurred while saving the student record.");
        } finally {
            setLoading(false);
        }
    }

    async function confirmResetPassword() {
        setResetLoading(true);
        setError(null);

        try {
            const res = await resetStudentPassword(student.id);
            if (res.error) {
                setError(res.error);
                setResetDialogOpen(false);
            } else {
                setNewResetPassword(res.newPassword || defaultPwdHint);
                toast.success("Student password reset to default.");
            }
        } catch {
            setError("Failed to reset student password.");
            setResetDialogOpen(false);
        } finally {
            setResetLoading(false);
        }
    }

    const copyText = (value: string, label: string) => {
        navigator.clipboard.writeText(value);
        toast.success(`${label} copied to clipboard.`);
    };

    const initials = `${student.firstName?.[0] || ""}${student.lastName?.[0] || ""}`.toUpperCase();

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Passport, Record Metadata & Credentials */}
            <div className="lg:col-span-4 space-y-6">
                {/* Passport & Summary Card */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="flex items-start gap-4">
                        <div className="h-24 w-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                            {photoPreview ? (
                                <img
                                    src={photoPreview}
                                    alt={`${student.firstName} ${student.lastName}`}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <span className="text-xl font-bold text-slate-500">
                                    {initials}
                                </span>
                            )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Passport Photograph
                            </p>
                            <p className="text-xs text-slate-500 leading-relaxed">
                                {hasNewPhoto
                                    ? "Unsaved photo staged. Click Save Record below to apply."
                                    : "JPG, PNG, or WEBP up to 2 MB."}
                            </p>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleFileSelect}
                                id="student-passport-upload"
                            />
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                <label
                                    htmlFor="student-passport-upload"
                                    className="cursor-pointer inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                                >
                                    Choose Photo
                                </label>
                                {hasNewPhoto && (
                                    <button
                                        type="button"
                                        onClick={handleClearPhoto}
                                        className="text-xs font-medium text-rose-600 hover:underline px-1.5 py-1"
                                    >
                                        Revert
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {photoError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                            {photoError}
                        </div>
                    )}

                    <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Portal Email</span>
                            <span className="font-medium text-slate-800 truncate max-w-[200px]">
                                {student.user?.email || "Not assigned"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Date Registered</span>
                            <span className="font-medium text-slate-800">
                                {student.createdAt
                                    ? new Date(student.createdAt).toLocaleDateString()
                                    : "—"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Parent Account</span>
                            <span className="font-medium text-slate-800 truncate max-w-[200px]">
                                {student.parent?.user?.name || "Unlinked"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Portal Access & Password Card */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">Portal Login Access</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Students sign in to the web portal and CBT app using their Admission ID.
                        </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500">Login ID</span>
                            <div className="flex items-center gap-2">
                                <span className="font-mono font-semibold text-slate-900">
                                    {student.admissionNumber}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        copyText(student.admissionNumber, "Admission ID")
                                    }
                                    className="text-[11px] font-semibold text-primary hover:underline"
                                >
                                    Copy
                                </button>
                            </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                            <span className="text-slate-500">Default Password</span>
                            <span className="font-mono font-medium text-slate-700">
                                {defaultPwdHint}
                            </span>
                        </div>
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setNewResetPassword(null);
                            setResetDialogOpen(true);
                        }}
                        disabled={resetLoading}
                        className="w-full h-9 rounded-lg text-xs font-semibold border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        Reset to Default Password
                    </Button>
                </div>
            </div>

            {/* Right Main Column: Editable Student Record Form */}
            <div className="lg:col-span-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {message && (
                        <div
                            className={cn(
                                "rounded-xl border px-4 py-3 text-sm font-medium",
                                message.type === "success"
                                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                    : "bg-rose-50 border-rose-200 text-rose-800"
                            )}
                        >
                            {message.text}
                        </div>
                    )}

                    {error && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                            {error}
                        </div>
                    )}

                    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                        {/* Section 1: Personal Information */}
                        <div className="p-6 space-y-5">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Personal Information
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Official student name, demographics, and enrollment status.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        First Name <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        name="firstName"
                                        defaultValue={student.firstName}
                                        required
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Last Name (Surname) <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        name="lastName"
                                        defaultValue={student.lastName}
                                        required
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Middle Name
                                    </Label>
                                    <Input
                                        name="middleName"
                                        defaultValue={student.middleName || ""}
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Date of Birth
                                    </Label>
                                    <Input
                                        name="dateOfBirth"
                                        type="date"
                                        defaultValue={
                                            student.dateOfBirth
                                                ? new Date(student.dateOfBirth)
                                                      .toISOString()
                                                      .split("T")[0]
                                                : ""
                                        }
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Gender <span className="text-rose-500">*</span>
                                    </Label>
                                    <select
                                        name="gender"
                                        defaultValue={student.gender}
                                        className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Enrollment Status <span className="text-rose-500">*</span>
                                    </Label>
                                    <select
                                        name="status"
                                        defaultValue={student.status}
                                        className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        <option value="ACTIVE">Active</option>
                                        <option value="INACTIVE">Inactive</option>
                                        <option value="GRADUATED">Graduated</option>
                                        <option value="EXPELLED">Expelled</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Academic Placement */}
                        <div className="p-6 space-y-5">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Academic Placement
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Assigned class level, class arm, and admission date.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-semibold text-slate-700">
                                            Admission Number
                                        </Label>
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            Read-only
                                        </span>
                                    </div>
                                    <Input
                                        value={student.admissionNumber}
                                        disabled
                                        className="h-10 bg-slate-50 border-slate-200 rounded-lg text-slate-500 font-mono text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Enrollment Date
                                    </Label>
                                    <Input
                                        name="enrollmentDate"
                                        type="date"
                                        defaultValue={
                                            student.enrollmentDate
                                                ? new Date(student.enrollmentDate)
                                                      .toISOString()
                                                      .split("T")[0]
                                                : ""
                                        }
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Class Level <span className="text-rose-500">*</span>
                                    </Label>
                                    <select
                                        name="classId"
                                        value={selectedClassId}
                                        onChange={(e) => {
                                            setSelectedClassId(e.target.value);
                                            setSelectedArmId("NONE");
                                        }}
                                        className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        {classes.map((cls) => (
                                            <option key={cls.id} value={cls.id}>
                                                {cls.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Class Arm
                                    </Label>
                                    <select
                                        name="classArmId"
                                        value={selectedArmId}
                                        onChange={(e) => setSelectedArmId(e.target.value)}
                                        className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    >
                                        <option value="NONE">General / None</option>
                                        {filteredArms.map((arm) => (
                                            <option key={arm.id} value={arm.id}>
                                                {arm.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Guardian & Residential Details */}
                        <div className="p-6 space-y-5">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Guardian &amp; Contact Information
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Primary parent/guardian contact details and home addresses.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Guardian Full Name <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        name="parentName"
                                        defaultValue={student.parentName}
                                        required
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Guardian Phone <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        name="parentPhone"
                                        defaultValue={student.parentPhone}
                                        required
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Guardian Email
                                    </Label>
                                    <Input
                                        name="parentEmail"
                                        type="email"
                                        defaultValue={student.parentEmail || ""}
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Student Residential Address
                                    </Label>
                                    <Input
                                        name="address"
                                        defaultValue={student.address || ""}
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>

                                <div className="sm:col-span-2 space-y-1.5">
                                    <Label className="text-xs font-semibold text-slate-700">
                                        Guardian Home / Office Address
                                    </Label>
                                    <Input
                                        name="parentAddress"
                                        defaultValue={student.parentAddress || ""}
                                        className="h-10 bg-white border-slate-200 rounded-lg text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Form Footer */}
                        <div className="px-6 py-4 bg-slate-50/70 flex items-center justify-end gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.push("/admin/students")}
                                className="h-10 px-4 rounded-lg text-xs font-semibold border-slate-200 bg-white text-slate-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={loading}
                                className="h-10 px-6 rounded-lg text-xs font-semibold text-white shadow-xs"
                                style={{ backgroundColor: themePrimary }}
                            >
                                {loading ? "Saving..." : "Save Record"}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>

            {/* Password Reset Dialog */}
            <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
                <DialogContent className="sm:max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900">
                            {newResetPassword ? "Password Reset Complete" : "Reset Student Password"}
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-500 pt-1">
                            {newResetPassword
                                ? "Share the temporary password below with the student."
                                : `This will reset ${student.firstName} ${student.lastName}'s password back to the school's default formula (${defaultPwdHint}).`}
                        </DialogDescription>
                    </DialogHeader>

                    {newResetPassword && (
                        <div className="my-2 rounded-lg bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-medium text-slate-500">
                                    New Password
                                </p>
                                <p className="text-base font-mono font-bold text-slate-900 mt-0.5">
                                    {newResetPassword}
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => copyText(newResetPassword, "Password")}
                                className="h-8 px-3 text-xs font-semibold rounded-lg border-slate-200"
                            >
                                Copy Password
                            </Button>
                        </div>
                    )}

                    <DialogFooter className="pt-2 flex flex-row justify-end gap-2.5">
                        {newResetPassword ? (
                            <Button
                                type="button"
                                onClick={() => setResetDialogOpen(false)}
                                className="h-9 px-5 rounded-lg text-xs font-semibold text-white"
                                style={{ backgroundColor: themePrimary }}
                            >
                                Done
                            </Button>
                        ) : (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setResetDialogOpen(false)}
                                    className="h-9 px-4 rounded-lg text-xs font-semibold border-slate-200"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    disabled={resetLoading}
                                    onClick={confirmResetPassword}
                                    className="h-9 px-4 rounded-lg text-xs font-semibold text-white"
                                    style={{ backgroundColor: themePrimary }}
                                >
                                    {resetLoading ? "Resetting..." : "Confirm Reset"}
                                </Button>
                            </>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
