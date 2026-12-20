"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, ShieldCheck } from "lucide-react";
import { createAdmin } from "@/app/actions/admin";
import {
    ALL_ADMIN_PERMISSION_SCOPES,
    AdminPermissionScope,
    inferDefaultAdminPermissions,
} from "@/lib/admin-rbac";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ROLE_PRESETS = [
    "Principal",
    "Vice Principal",
    "Registrar",
    "Bursar",
    "Exam Officer",
    "Matron / Health Officer",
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
    const [selectedScopes, setSelectedScopes] = useState<AdminPermissionScope[]>(["FULL_ADMIN"]);
    const [scopesTouched, setScopesTouched] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (name === "roleTitle" && !scopesTouched) {
            setSelectedScopes(inferDefaultAdminPermissions(value));
        }
    };

    const toggleScope = (scope: AdminPermissionScope) => {
        setScopesTouched(true);
        setSelectedScopes((prev) => {
            if (scope === "FULL_ADMIN") {
                return ["FULL_ADMIN"];
            }
            const withoutFull = prev.filter((s) => s !== "FULL_ADMIN");
            const next = withoutFull.includes(scope)
                ? withoutFull.filter((s) => s !== scope)
                : [...withoutFull, scope];
            return next.length > 0 ? next : ["FULL_ADMIN"];
        });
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
        const fd = new FormData(e.target as HTMLFormElement);
        fd.delete("permissions");
        for (const s of selectedScopes) {
            fd.append("permissions", s);
        }
        const res = await createAdmin(fd);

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
            setSelectedScopes(["FULL_ADMIN"]);
            setScopesTouched(false);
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
                            onClick={() => {
                                setFormData((prev) => ({ ...prev, roleTitle: preset }));
                                setSelectedScopes(inferDefaultAdminPermissions(preset));
                                setScopesTouched(false);
                            }}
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

            <div className="space-y-2.5 pt-1">
                <Label className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    Capability Scopes (NDPA Least Privilege)
                </Label>
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    {ALL_ADMIN_PERMISSION_SCOPES.map((item) => {
                        const checked = selectedScopes.includes(item.scope);
                        return (
                            <label
                                key={item.scope}
                                className={cn(
                                    "flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors",
                                    checked
                                        ? "bg-white border-primary/40 shadow-xs"
                                        : "bg-transparent border-transparent hover:bg-white/70"
                                )}
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleScope(item.scope)}
                                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                />
                                <div className="min-w-0">
                                    <span className="text-xs font-bold text-slate-900 block">
                                        {item.label}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-600 leading-snug block">
                                        {item.description}
                                    </span>
                                </div>
                            </label>
                        );
                    })}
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
