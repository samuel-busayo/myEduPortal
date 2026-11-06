"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { createAdmin } from "@/app/actions/admin";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ROLE_PRESETS = [
    "Principal",
    "Vice Principal",
    "Registrar",
    "Bursar",
    "Exam Officer",
    "IT Coordinator",
];

export function CreateAdminForm({
    isMultiCampus = false,
    themePrimary = "#1d4ed8",
}: {
    isMultiCampus?: boolean;
    themePrimary?: string;
}) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null; message: string }>({
        type: null,
        message: "",
    });
    const [tempPassword, setTempPassword] = useState<string | null>(null);
    const [createdEmail, setCreatedEmail] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        roleTitle: "",
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleCopyCredentials = async () => {
        if (!tempPassword) return;
        const text = createdEmail
            ? `Email: ${createdEmail}\nTemporary Password: ${tempPassword}`
            : tempPassword;
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success("Temporary credentials copied to clipboard.");
        setTimeout(() => setCopied(false), 2000);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name.trim() || !formData.email.trim() || !formData.roleTitle.trim()) {
            setStatus({ type: "error", message: "All fields are required." });
            return;
        }

        setLoading(true);
        setStatus({ type: null, message: "" });
        setTempPassword(null);
        setCopied(false);

        const submittedEmail = formData.email.trim();
        const res = await createAdmin(new FormData(e.target as HTMLFormElement));

        if (res.error) {
            setStatus({ type: "error", message: res.error });
        } else if (res.success) {
            setStatus({
                type: "success",
                message: isMultiCampus
                    ? "Administrator created and queued for School Director approval."
                    : "Administrator created successfully.",
            });
            setTempPassword(res.tempPassword || null);
            setCreatedEmail(submittedEmail);
            setFormData({ name: "", email: "", roleTitle: "" });
        }

        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {status.message && (
                <div
                    className={cn(
                        "p-3.5 rounded-xl border text-xs font-medium space-y-2.5",
                        status.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-rose-50 text-rose-800 border-rose-200"
                    )}
                >
                    <p className="font-semibold">{status.message}</p>

                    {tempPassword && (
                        <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                                        Temporary Password
                                    </span>
                                    <code className="text-sm font-mono font-bold text-slate-900">
                                        {tempPassword}
                                    </code>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleCopyCredentials}
                                    className="h-8 px-3 rounded-lg border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                                >
                                    {copied ? "Copied" : "Copy"}
                                </Button>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                                Share this securely with the administrator. A welcome email has also been dispatched, and they will be prompted to set a personal password on first sign-in.
                            </p>
                        </div>
                    )}
                </div>
            )}

            <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                    Full Name <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="h-10 rounded-lg bg-white border-slate-200 text-sm font-medium"
                    placeholder="e.g. Samuel Adeyemi"
                    required
                />
            </div>

            <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                    Email Address <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="h-10 rounded-lg bg-white border-slate-200 text-sm font-medium"
                    placeholder="admin@school.edu"
                    required
                />
            </div>

            <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                    Role Designation <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="roleTitle"
                    value={formData.roleTitle}
                    onChange={handleChange}
                    className="h-10 rounded-lg bg-white border-slate-200 text-sm font-medium"
                    placeholder="e.g. Vice Principal (Academics)"
                    required
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                    {ROLE_PRESETS.map((preset) => (
                        <button
                            key={preset}
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, roleTitle: preset }))}
                            className={cn(
                                "px-2 py-0.5 rounded text-[11px] font-medium border transition-colors",
                                formData.roleTitle === preset
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            )}
                        >
                            {preset}
                        </button>
                    ))}
                </div>
            </div>

            <Button
                type="submit"
                disabled={
                    loading ||
                    !formData.name.trim() ||
                    !formData.email.trim() ||
                    !formData.roleTitle.trim()
                }
                className="w-full h-10 rounded-lg font-semibold text-sm text-white disabled:opacity-50 mt-2"
                style={{ backgroundColor: themePrimary }}
            >
                {loading ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating Account...
                    </>
                ) : (
                    "Create Administrator"
                )}
            </Button>
        </form>
    );
}
