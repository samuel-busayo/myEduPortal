import { useState, type FormEvent } from "react";
import { ArrowLeft, Check, CheckCircle2, Copy, Loader2, UserPlus } from "lucide-react";

interface AdminTeacherCreateViewProps {
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onBack: () => void;
    onAssignTeacher: (teacher: any) => void;
    onReloadBootstrap: () => void;
    onToast: (msg: string) => void;
}

export function AdminTeacherCreateView({
    postAdmin,
    onBack,
    onAssignTeacher,
    onReloadBootstrap,
    onToast,
}: AdminTeacherCreateViewProps) {
    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        gender: "",
        address: "",
        password: "",
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [created, setCreated] = useState<{
        teacher: any;
        tempPassword: string;
        email: string;
    } | null>(null);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            const res = await postAdmin({
                action: "CREATE_TEACHER",
                firstName: form.firstName.trim(),
                lastName: form.lastName.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                gender: form.gender || undefined,
                address: form.address.trim() || undefined,
                password: form.password.trim() || undefined,
            });
            setCreated({
                teacher: res.teacher,
                tempPassword: res.tempPassword,
                email: form.email.trim().toLowerCase(),
            });
            onReloadBootstrap();
            onToast("Teacher account created successfully.");
        } catch (err: any) {
            setError(err?.message || "Failed to create teacher account.");
        } finally {
            setSaving(false);
        }
    };

    const handleCopyCreds = () => {
        if (!created) return;
        const text = `Email: ${created.email}\nTemporary Password: ${created.tempPassword}`;
        void navigator.clipboard?.writeText(text);
        setCopied(true);
        onToast("Teacher login credentials copied.");
        setTimeout(() => setCopied(false), 2000);
    };

    if (created) {
        return (
            <div className="max-w-2xl mx-auto space-y-5">
                <div className="rounded-3xl border-2 border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm text-center space-y-5">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
                            Teacher Created Successfully!
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {created.teacher?.user?.name || `${form.firstName} ${form.lastName}`} has been onboarded and sent their portal welcome details.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-left space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-500">Portal Email</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                {created.email}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-500">Temporary Password</span>
                            <div className="flex items-center gap-2">
                                <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-black text-primary dark:text-primary-accent">
                                    {created.tempPassword}
                                </code>
                                <button
                                    type="button"
                                    onClick={handleCopyCreds}
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5" /> Copy
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 text-xs">
                        {created.teacher?.id && (
                            <button
                                type="button"
                                onClick={() => onAssignTeacher(created.teacher)}
                                className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold shadow-sm"
                            >
                                Assign Now
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setCreated(null);
                                setForm({
                                    firstName: "",
                                    lastName: "",
                                    email: "",
                                    phone: "",
                                    gender: "",
                                    address: "",
                                    password: "",
                                });
                            }}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200"
                        >
                            Add Another
                        </button>
                        <button
                            type="button"
                            onClick={onBack}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200"
                        >
                            Back to List
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onBack}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    title="Back to Teachers Directory"
                >
                    <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100">
                        Add New Teacher
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Create a new teacher account for your school.
                    </p>
                </div>
            </div>

            <form
                onSubmit={(e) => void handleSubmit(e)}
                className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5 shadow-sm text-xs"
            >
                <div className="flex items-start gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center shrink-0">
                        <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-slate-900 dark:text-slate-100">
                            Teacher Details
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Enter the faculty member&apos;s bio-data and generate temporary login credentials.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-700 dark:text-rose-200 font-semibold">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            First Name *
                        </span>
                        <input
                            required
                            value={form.firstName}
                            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                            placeholder="e.g. Chinedu"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Last Name *
                        </span>
                        <input
                            required
                            value={form.lastName}
                            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                            placeholder="e.g. Okafor"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Email Address *
                        </span>
                        <input
                            required
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="teacher@school.edu.ng"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Phone Number *
                        </span>
                        <input
                            required
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="e.g. 08012345678"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Gender (Optional)
                        </span>
                        <select
                            value={form.gender}
                            onChange={(e) => setForm({ ...form, gender: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            <option value="">Select gender...</option>
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                            <option value="OTHER">Other</option>
                        </select>
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Initial Password (Optional)
                        </span>
                        <input
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            placeholder="Leave blank to auto-generate strong password"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>
                </div>

                <label className="space-y-1.5 block">
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                        Residential Address (Optional)
                    </span>
                    <textarea
                        rows={2}
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="Staff residential address..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 resize-none"
                    />
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={onBack}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-2 disabled:opacity-60"
                    >
                        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                        Create Teacher Account
                    </button>
                </div>
            </form>
        </div>
    );
}

