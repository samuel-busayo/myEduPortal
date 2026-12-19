import { useRef, useState } from "react";
import type { PortalSessionState } from "../../../lib/auth";
import { resolvePortalAssetUrl } from "../../../lib/config";
import { uniportSyncEngine } from "../../../lib/offlineSync";
import { mutateVaultSnapshot } from "../../../lib/portalQueryStore";
import {
    compressPassportPhotoFile,
    getStudentDefaultPasswordHint,
    studentStatusBadgeClass,
} from "../../../lib/studentUtils";

interface AdminStudentProfileViewProps {
    student: any;
    classes: any[];
    schoolName: string;
    session: PortalSessionState;
    campusId?: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onBack: () => void;
    onStudentUpdated: (updatedStudent: any) => void;
    onReloadBootstrap: () => void;
    onToast: (msg: string) => void;
}

export function AdminStudentProfileView({
    student,
    classes,
    schoolName,
    session,
    campusId,
    postAdmin,
    onBack,
    onStudentUpdated,
    onReloadBootstrap,
    onToast,
}: AdminStudentProfileViewProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const initialPhotoUrl = resolvePortalAssetUrl(student.passportPhoto);
    const [photoPreview, setPhotoPreview] = useState<string | null>(initialPhotoUrl);
    const [stagedPhotoDataUrl, setStagedPhotoDataUrl] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);

    const [firstName, setFirstName] = useState(student.firstName || "");
    const [lastName, setLastName] = useState(student.lastName || "");
    const [middleName, setMiddleName] = useState(student.middleName || "");
    const [dateOfBirth, setDateOfBirth] = useState(
        student.dateOfBirth ? new Date(student.dateOfBirth).toISOString().split("T")[0] : ""
    );
    const [gender, setGender] = useState(student.gender || "Male");
    const [status, setStatus] = useState(student.status || "ACTIVE");
    const [enrollmentDate, setEnrollmentDate] = useState(
        student.enrollmentDate
            ? new Date(student.enrollmentDate).toISOString().split("T")[0]
            : ""
    );
    const [selectedClassId, setSelectedClassId] = useState(student.classId || classes[0]?.id || "");
    const [selectedArmId, setSelectedArmId] = useState(student.classArmId || "NONE");
    const [parentName, setParentName] = useState(student.parentName || "");
    const [parentPhone, setParentPhone] = useState(student.parentPhone || "");
    const [parentEmail, setParentEmail] = useState(student.parentEmail || "");
    const [address, setAddress] = useState(student.address || "");
    const [parentAddress, setParentAddress] = useState(student.parentAddress || "");

    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Password reset dialog state matching Web profile-form.tsx
    const [resetDialogOpen, setResetDialogOpen] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [newResetPassword, setNewResetPassword] = useState<string | null>(null);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const filteredArms = selectedClass?.arms || [];
    const defaultPwdHint = getStudentDefaultPasswordHint(firstName || student.firstName, lastName || student.lastName);
    const initials = `${(firstName || student.firstName || "")[0] || ""}${(lastName || student.lastName || "")[0] || ""}`.toUpperCase();

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressPassportPhotoFile(file);
            setPhotoPreview(compressed);
            setStagedPhotoDataUrl(compressed);
            setPhotoError(null);
        } catch (err: any) {
            setPhotoError(err?.message || "Could not process selected image file.");
        }
    };

    const handleRevertPhoto = () => {
        setPhotoPreview(initialPhotoUrl);
        setStagedPhotoDataUrl(null);
        setPhotoError(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const copyText = (val: string, label: string) => {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
            void navigator.clipboard.writeText(val);
        }
        onToast(`${label} copied to clipboard.`);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setMessage(null);

        const payload = {
            studentId: student.id,
            firstName,
            lastName,
            middleName: middleName || null,
            gender,
            status,
            dateOfBirth: dateOfBirth || null,
            enrollmentDate: enrollmentDate || null,
            classId: selectedClassId,
            classArmId: selectedArmId === "NONE" ? null : selectedArmId,
            parentName,
            parentPhone,
            parentEmail: parentEmail || null,
            address: address || null,
            parentAddress: parentAddress || null,
            ...(stagedPhotoDataUrl ? { passportPhoto: stagedPhotoDataUrl } : {}),
        };

        try {
            const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
            const optimisticStudent = {
                ...student,
                ...payload,
                class: selectedClass ? { id: selectedClass.id, name: selectedClass.name } : student.class,
                classArm:
                    selectedArmId !== "NONE"
                        ? filteredArms.find((a: any) => a.id === selectedArmId) || null
                        : null,
            };

            if (typeof navigator === "undefined" || navigator.onLine !== false) {
                const res = await postAdmin({ action: "UPDATE_STUDENT", ...payload });
                const nextStudent = res?.student || optimisticStudent;
                onStudentUpdated(nextStudent);
                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              students: (prev.students || []).map((st: any) =>
                                  st.id === student.id ? { ...st, ...nextStudent } : st
                              ),
                          }
                        : prev
                );
                setStagedPhotoDataUrl(null);
                setMessage({ type: "success", text: "Student profile record saved." });
                onToast("Student profile record updated.");
                onReloadBootstrap();
            } else {
                onStudentUpdated(optimisticStudent);
                await mutateVaultSnapshot<any>(adminScope, "bootstrap", (prev) =>
                    prev
                        ? {
                              ...prev,
                              students: (prev.students || []).map((st: any) =>
                                  st.id === student.id ? { ...st, ...optimisticStudent } : st
                              ),
                          }
                        : prev
                );
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "STUDENT_ADMIN_UPDATE",
                    label: `Update student ${firstName} ${lastName}`,
                    payload,
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: "bootstrap" }],
                });
                setMessage({
                    type: "success",
                    text: "Offline edit saved locally and queued for automatic cloud sync.",
                });
                onToast("Edit saved offline & queued.");
            }
        } catch (err: any) {
            setMessage({
                type: "error",
                text: err?.message || "An unexpected error occurred while saving the student record.",
            });
        } finally {
            setSaving(false);
        }
    };

    const confirmResetPassword = async () => {
        setResetLoading(true);
        try {
            const res = await postAdmin({
                action: "RESET_STUDENT_PASSWORD",
                studentId: student.id,
                mode: "DEFAULT",
            });
            setNewResetPassword(res?.newPassword || res?.tempPassword || defaultPwdHint);
            onToast("Student password reset to default.");
        } catch (err: any) {
            setMessage({
                type: "error",
                text: err?.message || "Failed to reset student password.",
            });
            setResetDialogOpen(false);
        } finally {
            setResetLoading(false);
        }
    };

    const currentClassObj = classes.find((c) => c.id === selectedClassId);
    const currentArmObj = filteredArms.find((a: any) => a.id === selectedArmId);

    return (
        <div className="space-y-6 pb-12 max-w-6xl mx-auto">
            {/* Breadcrumb */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={onBack}
                    className="text-sm font-bold text-primary dark:text-primary-accent hover:underline transition-colors flex items-center gap-1.5"
                >
                    &larr; Back to Student Directory
                </button>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                    {schoolName}
                </span>
            </div>

            {/* Hero Record Header matching Web profile/[id]/page.tsx */}
            <div className="rounded-3xl bg-white dark:bg-[#090f24] shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary dark:text-primary-accent border border-primary/20">
                        Student Bio-Data Record
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                            {firstName} {middleName ? `${middleName} ` : ""}
                            {lastName}
                        </h1>
                        <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-bold border ${studentStatusBadgeClass(
                                status
                            )}`}
                        >
                            {status}
                        </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                        Admission ID:{" "}
                        <span className="font-mono font-bold text-violet-900 dark:text-violet-200 bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 rounded border border-violet-200 dark:border-violet-800">
                            {student.admissionNumber}
                        </span>{" "}
                        &bull; Academic Placement:{" "}
                        <span className="font-bold text-primary dark:text-primary-accent bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                            {currentClassObj?.name || student.class?.name || "Unassigned"}
                            {currentArmObj?.name || student.classArm?.name
                                ? ` (${currentArmObj?.name || student.classArm?.name})`
                                : ""}
                        </span>
                    </p>
                </div>

                {/* Record Quick Stats */}
                <div className="grid grid-cols-3 gap-3 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-primary/15">
                    <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-xs text-center">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                            Term Scores
                        </p>
                        <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {student._count?.scores ?? 0}
                        </p>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 shadow-xs text-center">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                            CBT Scripts
                        </p>
                        <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                            {student._count?.examSubmissions ?? 0}
                        </p>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-xs text-center">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            Parent Link
                        </p>
                        <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                            {student.parentId || student.parent ? "Connected" : "Unlinked"}
                        </p>
                    </div>
                </div>
            </div>

            {/* Profile Sidebar & Form matching Web profile-form.tsx */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Sidebar */}
                <div className="lg:col-span-4 space-y-6">
                    {/* Passport & Summary Card */}
                    <div className="bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                        <div className="flex items-start gap-4">
                            <div className="h-24 w-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0">
                                {photoPreview ? (
                                    <img
                                        src={photoPreview}
                                        alt={`${firstName} ${lastName}`}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <span className="text-xl font-bold text-slate-500">
                                        {initials}
                                    </span>
                                )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Passport Photograph
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    {stagedPhotoDataUrl
                                        ? "Unsaved photo staged. Click Save Record below to apply."
                                        : "JPG, PNG, or WEBP up to 2 MB."}
                                </p>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => void handleFileSelect(e)}
                                    id="uniport-student-passport-upload"
                                />
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <label
                                        htmlFor="uniport-student-passport-upload"
                                        className="cursor-pointer inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                                    >
                                        Choose Photo
                                    </label>
                                    {stagedPhotoDataUrl && (
                                        <button
                                            type="button"
                                            onClick={handleRevertPhoto}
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

                        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Portal Email</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                                    {student.user?.email || "Not assigned"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Date Registered</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                    {student.createdAt
                                        ? new Date(student.createdAt).toLocaleDateString()
                                        : "—"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">Parent Account</span>
                                <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                                    {student.parent?.user?.name || "Unlinked"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Portal Login Access Card */}
                    <div className="bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                Portal Login Access
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Students sign in to the web portal and CBT app using their Admission ID.
                            </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500">Login ID</span>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                        {student.admissionNumber}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            copyText(student.admissionNumber, "Admission ID")
                                        }
                                        className="text-[11px] font-semibold text-primary dark:text-primary-accent hover:underline"
                                    >
                                        Copy
                                    </button>
                                </div>
                            </div>
                            <div className="flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                                <span className="text-slate-500">Default Password</span>
                                <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                                    {defaultPwdHint}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setNewResetPassword(null);
                                setResetDialogOpen(true);
                            }}
                            disabled={resetLoading}
                            className="w-full h-9 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            Reset to Default Password
                        </button>
                    </div>
                </div>

                {/* Right Main Column: Editable Student Record Form */}
                <div className="lg:col-span-8">
                    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
                        {message && (
                            <div
                                className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                                    message.type === "success"
                                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                                        : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                                }`}
                            >
                                {message.text}
                            </div>
                        )}

                        <div className="bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
                            {/* Section 1: Personal Information */}
                            <div className="p-6 space-y-5">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                        Personal Information
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Official student name, demographics, and enrollment status.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            First Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            required
                                            value={firstName}
                                            onChange={(e) => setFirstName(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Last Name (Surname) <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            required
                                            value={lastName}
                                            onChange={(e) => setLastName(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Middle Name
                                        </label>
                                        <input
                                            value={middleName}
                                            onChange={(e) => setMiddleName(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Date of Birth
                                        </label>
                                        <input
                                            type="date"
                                            value={dateOfBirth}
                                            onChange={(e) => setDateOfBirth(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Gender <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            value={gender}
                                            onChange={(e) => setGender(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-200"
                                        >
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Enrollment Status <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            value={status}
                                            onChange={(e) => setStatus(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-200"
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
                                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                        Academic Placement
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Assigned class level, class arm, and admission date.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                                Admission Number
                                            </label>
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                Read-only
                                            </span>
                                        </div>
                                        <input
                                            value={student.admissionNumber}
                                            disabled
                                            className="w-full h-10 px-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-500 font-mono text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Enrollment Date
                                        </label>
                                        <input
                                            type="date"
                                            value={enrollmentDate}
                                            onChange={(e) => setEnrollmentDate(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Class Level <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            value={selectedClassId}
                                            onChange={(e) => {
                                                setSelectedClassId(e.target.value);
                                                setSelectedArmId("NONE");
                                            }}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-200"
                                        >
                                            {classes.map((cls) => (
                                                <option key={cls.id} value={cls.id}>
                                                    {cls.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Class Arm
                                        </label>
                                        <select
                                            value={selectedArmId}
                                            onChange={(e) => setSelectedArmId(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-200"
                                        >
                                            <option value="NONE">General / None</option>
                                            {filteredArms.map((arm: any) => (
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
                                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                        Guardian &amp; Contact Information
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Primary parent/guardian contact details and home addresses.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Guardian Full Name <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            required
                                            value={parentName}
                                            onChange={(e) => setParentName(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Guardian Phone <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            required
                                            value={parentPhone}
                                            onChange={(e) => setParentPhone(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Guardian Email
                                        </label>
                                        <input
                                            type="email"
                                            value={parentEmail}
                                            onChange={(e) => setParentEmail(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Student Residential Address
                                        </label>
                                        <input
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>

                                    <div className="sm:col-span-2 space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                                            Guardian Home / Office Address
                                        </label>
                                        <input
                                            value={parentAddress}
                                            onChange={(e) => setParentAddress(e.target.value)}
                                            className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Form Footer */}
                            <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={onBack}
                                    className="h-10 px-4 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="h-10 px-6 rounded-lg text-xs font-semibold bg-primary hover:bg-primary/90 text-white shadow-xs disabled:opacity-50"
                                >
                                    {saving ? "Saving..." : "Save Record"}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>

            {/* Password Reset Dialog matching Web profile-form.tsx */}
            {resetDialogOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="sm:max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-xl space-y-4">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                {newResetPassword
                                    ? "Password Reset Complete"
                                    : "Reset Student Password"}
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 pt-1">
                                {newResetPassword
                                    ? "Share the temporary password below with the student."
                                    : `This will reset ${firstName} ${lastName}'s password back to the school's default formula (${defaultPwdHint}).`}
                            </p>
                        </div>

                        {newResetPassword && (
                            <div className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between">
                                <div>
                                    <p className="text-[11px] font-medium text-slate-500">
                                        New Password
                                    </p>
                                    <p className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                                        {newResetPassword}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => copyText(newResetPassword, "Password")}
                                    className="h-8 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700"
                                >
                                    Copy Password
                                </button>
                            </div>
                        )}

                        <div className="pt-2 flex flex-row justify-end gap-2.5">
                            {newResetPassword ? (
                                <button
                                    type="button"
                                    onClick={() => setResetDialogOpen(false)}
                                    className="h-9 px-5 rounded-lg text-xs font-semibold bg-primary text-white"
                                >
                                    Done
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setResetDialogOpen(false)}
                                        className="h-9 px-4 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        disabled={resetLoading}
                                        onClick={() => void confirmResetPassword()}
                                        className="h-9 px-4 rounded-lg text-xs font-semibold bg-primary text-white disabled:opacity-50"
                                    >
                                        {resetLoading ? "Resetting..." : "Confirm Reset"}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

