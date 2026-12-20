import { useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    ExternalLink,
    GraduationCap,
    Info,
    ListFilter,
    Loader2,
    RefreshCw,
    ShieldCheck,
    UserPlus,
    Users,
} from "lucide-react";
import { compressPassportPhotoFile } from "../../../lib/studentUtils";

interface AdminStudentEnrollViewProps {
    classes: any[];
    schoolName: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onBack: () => void;
    onViewProfile: (studentId: string) => void;
    onReloadBootstrap: () => void;
    onToast: (msg: string) => void;
}

export function AdminStudentEnrollView({
    classes,
    schoolName,
    postAdmin,
    onBack,
    onViewProfile,
    onReloadBootstrap,
    onToast,
}: AdminStudentEnrollViewProps) {
    const today = new Date().toISOString().split("T")[0] || "";

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successData, setSuccessData] = useState<{
        studentId: string;
        admissionNumber: string;
        tempPassword?: string;
    } | null>(null);

    // Form fields matching Web `apps/web/app/(portal)/admin/students/new/student-form.tsx`
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [middleName, setMiddleName] = useState("");
    const [gender, setGender] = useState("");
    const [dateOfBirth, setDateOfBirth] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("NONE");
    const [admissionId, setAdmissionId] = useState("");
    const [enrollDate, setEnrollDate] = useState(today);
    const [parentName, setParentName] = useState("");
    const [parentPhone, setParentPhone] = useState("");
    const [parentEmail, setParentEmail] = useState("");
    const [address, setAddress] = useState("");
    const [passportPhoto, setPassportPhoto] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [consentCoreProcessing, setConsentCoreProcessing] = useState(true);
    const [consentAcademicAnalytics, setConsentAcademicAnalytics] = useState(true);
    const [consentMediaPublicity, setConsentMediaPublicity] = useState(false);
    const [consentThirdPartyEdtech, setConsentThirdPartyEdtech] = useState(false);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const filteredArms = selectedClass?.arms || [];

    const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressPassportPhotoFile(file);
            setPassportPhoto(compressed);
            setPhotoError(null);
        } catch (err: any) {
            setPhotoError(err?.message || "Invalid image file");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!consentCoreProcessing) {
            setError(
                "Parental consent attestation for core educational processing (NDPA Section 31) is required to enroll a student."
            );
            return;
        }
        setLoading(true);
        setError(null);

        try {
            const res = await postAdmin({
                action: "CREATE_STUDENT",
                firstName,
                lastName,
                middleName: middleName || null,
                gender,
                dateOfBirth: dateOfBirth || null,
                classId: selectedClassId,
                classArmId: selectedArmId === "NONE" ? null : selectedArmId,
                admissionNumber: admissionId.trim(),
                enrollmentDate: enrollDate || today,
                parentName,
                parentPhone,
                parentEmail: parentEmail || null,
                address: address || null,
                passportPhoto: passportPhoto || undefined,
                consentCoreProcessing,
                consentAcademicAnalytics,
                consentMediaPublicity,
                consentThirdPartyEdtech,
            });
            setSuccessData({
                studentId: res?.studentId || res?.student?.id || "",
                admissionNumber: res?.admissionNumber || res?.student?.admissionNumber || "",
                tempPassword: res?.tempPassword,
            });
            onToast(
                `Enrolled ${firstName} (${res?.admissionNumber || res?.student?.admissionNumber}).`
            );
            onReloadBootstrap();
        } catch (err: any) {
            setError(err?.message || "An unexpected error occurred processing admission.");
        } finally {
            setLoading(false);
        }
    };

    const resetForNew = () => {
        setSuccessData(null);
        setError(null);
        setFirstName("");
        setLastName("");
        setMiddleName("");
        setGender("");
        setDateOfBirth("");
        setAdmissionId("");
        setParentName("");
        setParentPhone("");
        setParentEmail("");
        setAddress("");
        setPassportPhoto(null);
        setPhotoError(null);
        setConsentCoreProcessing(true);
        setConsentAcademicAnalytics(true);
        setConsentMediaPublicity(false);
        setConsentThirdPartyEdtech(false);
        // Remember last Class & Arm selection cleanly just like Web student-form.tsx
    };

    const SectionHeader = ({
        icon: Icon,
        title,
        desc,
    }: {
        icon: any;
        title: string;
        desc?: string;
    }) => (
        <div className="mb-6 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary dark:text-primary-accent rounded-lg">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">
                    {title}
                </h3>
                {desc && (
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                        {desc}
                    </p>
                )}
            </div>
        </div>
    );

    if (successData) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <button
                        type="button"
                        onClick={onBack}
                        className="text-sm font-bold text-primary dark:text-primary-accent hover:underline flex items-center gap-1.5"
                    >
                        &larr; Back to Student Directory
                    </button>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                        {schoolName}
                    </span>
                </div>

                <div className="flex flex-col items-center justify-center p-10 sm:p-12 text-center bg-emerald-50/40 dark:bg-emerald-950/20 rounded-3xl border-2 border-dashed border-emerald-200 dark:border-emerald-800">
                    <div className="h-20 w-20 bg-emerald-500 text-white rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-200/60 dark:shadow-none ring-8 ring-emerald-50 dark:ring-emerald-950/50">
                        <CheckCircle2 className="h-10 w-10" />
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mb-2">
                        Registration Complete
                    </h2>
                    <p className="text-slate-600 dark:text-slate-300 max-w-md mb-8 font-medium text-sm">
                        Student{" "}
                        <span className="text-primary dark:text-primary-accent font-bold">
                            #{successData.admissionNumber}
                        </span>{" "}
                        has been enrolled. They can now log in using this ID as their username
                        {successData.tempPassword ? (
                            <>
                                {" "}
                                with default password{" "}
                                <span className="font-mono font-bold text-slate-900 dark:text-white">
                                    {successData.tempPassword}
                                </span>
                                .
                            </>
                        ) : (
                            "."
                        )}
                    </p>

                    <div className="grid sm:grid-cols-3 gap-3 w-full max-w-xl">
                        <button
                            type="button"
                            onClick={resetForNew}
                            className="bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-xl border-b-4 border-primary/70 active:border-b-0 transition-all inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <UserPlus className="h-4 w-4" /> Add Another
                        </button>
                        <button
                            type="button"
                            disabled={!successData.studentId}
                            onClick={() => successData.studentId && onViewProfile(successData.studentId)}
                            className="font-bold h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <ExternalLink className="h-4 w-4" /> View Profile
                        </button>
                        <button
                            type="button"
                            onClick={onBack}
                            className="font-bold h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 inline-flex items-center justify-center gap-2 text-sm"
                        >
                            <ListFilter className="h-4 w-4" /> Student List
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-8">
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={onBack}
                    className="text-sm font-bold text-primary dark:text-primary-accent hover:underline flex items-center gap-1.5"
                >
                    &larr; Back to Student Directory
                </button>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                    {schoolName}
                </span>
            </div>

            <div className="rounded-3xl bg-white dark:bg-[#090f24] shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary dark:text-primary-accent border border-primary/20">
                        Student Admission
                    </span>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                        Enroll New Student
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
                        Complete the registration bio-data form below to admit a student into {schoolName}.
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
                {error && (
                    <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-100 dark:border-rose-800 text-rose-700 dark:text-rose-200 p-4 rounded-2xl flex items-center gap-4">
                        <div className="h-10 w-10 bg-rose-100 dark:bg-rose-900/50 rounded-full flex items-center justify-center shrink-0">
                            <AlertCircle className="h-6 w-6 text-rose-600 dark:text-rose-300" />
                        </div>
                        <span className="font-bold text-sm">{error}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                    {/* SECTION A: Basic Information */}
                    <div className="space-y-6 bg-white dark:bg-[#090f24] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <SectionHeader
                            icon={Users}
                            title="Basic Information"
                            desc="Personal Identity Details"
                        />
                        <div className="grid gap-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        First Name *
                                    </label>
                                    <input
                                        required
                                        value={firstName}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        placeholder="Samuel"
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Last Name *
                                    </label>
                                    <input
                                        required
                                        value={lastName}
                                        onChange={(e) => setLastName(e.target.value)}
                                        placeholder="Jackson"
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                    Middle Name (Optional)
                                </label>
                                <input
                                    value={middleName}
                                    onChange={(e) => setMiddleName(e.target.value)}
                                    placeholder="Oluwaseun"
                                    className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Gender *
                                    </label>
                                    <select
                                        required
                                        value={gender}
                                        onChange={(e) => setGender(e.target.value)}
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25 text-sm font-medium cursor-pointer"
                                    >
                                        <option value="">Select...</option>
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Date of Birth
                                    </label>
                                    <input
                                        type="date"
                                        value={dateOfBirth}
                                        onChange={(e) => setDateOfBirth(e.target.value)}
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SECTION B: Academic Placement */}
                    <div className="space-y-6 bg-white dark:bg-[#090f24] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <SectionHeader
                            icon={GraduationCap}
                            title="Academic Placement"
                            desc="Course & Class Assignment"
                        />
                        <div className="grid gap-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Class *
                                    </label>
                                    <select
                                        required
                                        value={selectedClassId}
                                        onChange={(e) => {
                                            setSelectedClassId(e.target.value);
                                            setSelectedArmId("NONE");
                                        }}
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25 text-sm font-bold cursor-pointer"
                                    >
                                        <option value="" disabled>
                                            Select Class
                                        </option>
                                        {classes.map((cls) => (
                                            <option key={cls.id} value={cls.id}>
                                                {cls.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Class Arm
                                    </label>
                                    <select
                                        value={selectedArmId}
                                        onChange={(e) => setSelectedArmId(e.target.value)}
                                        disabled={!selectedClassId}
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25 text-sm font-bold cursor-pointer disabled:opacity-50 disabled:bg-slate-50 dark:disabled:bg-slate-900"
                                    >
                                        <option value="NONE">General / None</option>
                                        {filteredArms.map((arm: any) => (
                                            <option key={arm.id} value={arm.id}>
                                                {arm.name}
                                            </option>
                                        ))}
                                    </select>
                                    {!selectedClassId && (
                                        <p className="text-[9px] text-amber-600 font-bold mt-1 uppercase tracking-tight">
                                            Select a class first
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Admission # *
                                    </label>
                                    <input
                                        value={admissionId}
                                        onChange={(e) => setAdmissionId(e.target.value)}
                                        placeholder="Leave for AUTO"
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Enrollment Date *
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={enrollDate}
                                        onChange={(e) => setEnrollDate(e.target.value)}
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SECTION C: Parent / Guardian */}
                    <div className="space-y-6 bg-white dark:bg-[#090f24] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <SectionHeader
                            icon={Info}
                            title="Parent / Guardian"
                            desc="Primary Contact Information"
                        />
                        <div className="grid gap-5">
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                    Parent/Guardian Name *
                                </label>
                                <input
                                    required
                                    value={parentName}
                                    onChange={(e) => setParentName(e.target.value)}
                                    placeholder="Mr & Mrs Jackson"
                                    className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Phone Number *
                                    </label>
                                    <input
                                        required
                                        value={parentPhone}
                                        onChange={(e) => setParentPhone(e.target.value)}
                                        placeholder="+234..."
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                        Email (Optional)
                                    </label>
                                    <input
                                        type="email"
                                        value={parentEmail}
                                        onChange={(e) => setParentEmail(e.target.value)}
                                        placeholder="parent@example.com"
                                        className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SECTION D: Optional Details */}
                    <div className="space-y-6 bg-white dark:bg-[#090f24] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <SectionHeader
                            icon={ShieldCheck}
                            title="Optional Details"
                            desc="Biometrics & Residential Info"
                        />
                        <div className="grid gap-5">
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                    Home Address
                                </label>
                                <input
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    placeholder="Residential location..."
                                    className="w-full h-12 px-4 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/25"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                    Passport Photo
                                </label>
                                <div className="flex items-center gap-4">
                                    <div className="h-14 w-14 bg-slate-100 dark:bg-slate-900 rounded-xl flex items-center justify-center text-slate-400 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
                                        {passportPhoto ? (
                                            <img
                                                src={passportPhoto}
                                                alt="Preview"
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <RefreshCw className="h-5 w-5" />
                                        )}
                                    </div>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => void handlePhotoChange(e)}
                                        className="bg-white dark:bg-slate-950 cursor-pointer h-12 flex-1 pt-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-500"
                                    />
                                </div>
                                {photoError && (
                                    <p className="text-xs font-semibold text-rose-600">{photoError}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Section F: NDPA Section 31 Parental Consent Attestation */}
                <div className="bg-emerald-50/40 dark:bg-emerald-950/20 rounded-3xl border border-emerald-200 dark:border-emerald-900/60 p-6 space-y-4">
                    <div className="flex items-center gap-3 border-b border-emerald-200/70 dark:border-emerald-900/60 pb-3">
                        <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                NDPA Section 31 Parental Consent Attestation
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                Confirm verifiable guardian authorization before storing minor student data.
                            </p>
                        </div>
                    </div>

                    <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#090f24] p-4 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={consentCoreProcessing}
                            onChange={(e) => setConsentCoreProcessing(e.target.checked)}
                            required
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                        />
                        <span className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <strong className="block text-slate-900 dark:text-slate-100">
                                Core Educational &amp; Statutory Processing (Required)
                            </strong>
                            Guardian authorized storage &amp; processing of enrollment, CBT, attendance, report sheets, and safeguarding records.
                        </span>
                    </label>

                    <div className="grid gap-3 md:grid-cols-3">
                        <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] p-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={consentAcademicAnalytics}
                                onChange={(e) => setConsentAcademicAnalytics(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                            />
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                                <strong className="block text-slate-900 dark:text-slate-100">
                                    Academic Analytics
                                </strong>
                                Subject trends &amp; progress diagnostics.
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] p-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={consentMediaPublicity}
                                onChange={(e) => setConsentMediaPublicity(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                            />
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                                <strong className="block text-slate-900 dark:text-slate-100">
                                    School Media &amp; Publicity
                                </strong>
                                Optional photos in newsletters &amp; yearbooks.
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] p-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={consentThirdPartyEdtech}
                                onChange={(e) => setConsentThirdPartyEdtech(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                            />
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                                <strong className="block text-slate-900 dark:text-slate-100">
                                    Third-Party EdTech
                                </strong>
                                Approved partner learning integrations.
                            </span>
                        </label>
                    </div>
                </div>

                <div className="flex bg-white/90 dark:bg-[#090f24]/95 backdrop-blur-md items-center sticky bottom-16 md:bottom-4 p-4 border border-slate-200 dark:border-slate-800 justify-between rounded-2xl shadow-xl z-10">
                    <div className="flex items-center gap-2 px-2">
                        <div className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">
                            Drafting active profile
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onBack}
                            className="font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 h-11 rounded-xl px-5 text-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="bg-primary hover:bg-primary/90 text-white shadow-lg font-black px-8 h-11 rounded-xl border-b-4 border-primary/70 active:border-b-0 transition-all inline-flex items-center text-sm disabled:opacity-50"
                        >
                            {loading ? (
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            ) : (
                                <>
                                    <UserPlus className="mr-2 h-4 w-4" /> Enroll Student
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}

