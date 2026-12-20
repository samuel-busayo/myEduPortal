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
    const [createdEmail, setCreatedEmail] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        roleTitle: "",
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name.trim() || !formData.email.trim() || !formData.roleTitle.trim()) {
            setStatus({ type: "error", message: "All fields are required." });
            return;
        }

        setLoading(true);
        setStatus({ type: null, message: "" });
        setCreatedEmail(null);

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
            setCreatedEmail(submittedEmail);
            setFormData({ name: "", email: "", roleTitle: "" });
            toast.success("Welcome link emailed to administrator.");
        }

        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            {status.message && (
                <div
                    className={cn(
                        "p-4 rounded-xl border text-sm font-bold space-y-3",
                        status.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-rose-50 text-rose-800 border-rose-200"
                    )}
                >
                    <p className="font-bold">{status.message}</p>

                    {createdEmail && (
                        <div className="bg-white p-4 rounded-xl border border-emerald-200 space-y-1.5">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                                One-Time Password Setup Sent
                            </span>
                            <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
                                A secure one-time activation link has been dispatched to{" "}
                                <span className="font-mono font-bold text-primary">{createdEmail}</span>{" "}
                                so they can set their own private password (expires in 72 hours).
                            </p>
                        </div>
                    )}
                </div>
            )}

            <div className="space-y-2">
                <Label className="text-sm font-bold text-slate-800">
                    Full Name <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="h-11 rounded-xl bg-white border-slate-300 focus:border-primary text-sm font-bold text-slate-900"
                    placeholder="e.g. Samuel Adeyemi"
                    required
                />
            </div>

            <div className="space-y-2">
                <Label className="text-sm font-bold text-slate-800">
                    Email Address <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="h-11 rounded-xl bg-white border-slate-300 focus:border-primary text-sm font-bold text-slate-900"
                    placeholder="admin@school.edu"
                    required
                />
            </div>

            <div className="space-y-2">
                <Label className="text-sm font-bold text-slate-800">
                    Role Designation <span className="text-rose-600">*</span>
                </Label>
                <Input
                    name="roleTitle"
                    value={formData.roleTitle}
                    onChange={handleChange}
                    className="h-11 rounded-xl bg-white border-slate-300 focus:border-primary text-sm font-bold text-slate-900"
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
                                "text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors",
                                formData.roleTitle === preset
                                    ? "bg-primary text-white border-primary shadow-sm"
                                    : "bg-primary/[0.05] text-primary border-primary/20 hover:bg-primary/10"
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
                className="w-full bg-primary hover:bg-primary/90 text-white font-bold text-sm px-5 h-11 rounded-xl shadow-sm disabled:opacity-50 mt-2"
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
