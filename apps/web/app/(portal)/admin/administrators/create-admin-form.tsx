"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle, XCircle, Loader2, KeyRound } from "lucide-react";
import { createAdmin } from "@/app/actions/admin";
import { cn } from "@/lib/utils";

export function CreateAdminForm() {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null, message: string }>({ type: null, message: "" });
    const [tempPassword, setTempPassword] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        roleTitle: ""
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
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

        const res = await createAdmin(new FormData(e.target as HTMLFormElement));

        if (res.error) {
            setStatus({ type: "error", message: res.error });
        } else if (res.success) {
            setStatus({ type: "success", message: "Administrator created successfully!" });
            setTempPassword(res.tempPassword || null);
            setFormData({ name: "", email: "", roleTitle: "" });
        }
        
        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {status.message && (
                <div className={cn(
                    "p-4 rounded-xl flex items-start gap-3 text-sm font-bold transition-all shadow-sm animate-in zoom-in-95",
                    status.type === "success" 
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                )}>
                    {status.type === "success" ? <CheckCircle className="h-5 w-5 shrink-0 mt-0.5" /> : <XCircle className="h-5 w-5 shrink-0 mt-0.5" />}
                    <div className="flex flex-col gap-2 w-full">
                        <span>{status.message}</span>
                        {tempPassword && (
                            <div className="mt-2 bg-white/60 p-3 rounded-lg border border-emerald-200 flex flex-col gap-1 w-full">
                                <span className="text-[10px] uppercase tracking-widest text-emerald-600 font-black">Temporary Password</span>
                                <div className="flex items-center justify-between">
                                    <code className="text-lg font-mono font-bold tracking-wider">{tempPassword}</code>
                                </div>
                                <span className="text-[10px] text-emerald-600/80 mt-1">Please save this password and share it securely with the administrator. They will be prompted to change it upon first login.</span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Full Name</Label>
                    <Input 
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-colors"
                        placeholder="e.g. Samuel Adeyemi"
                        required
                    />
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Email Address</Label>
                    <Input 
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-colors"
                        placeholder="admin@school.edu"
                        required
                    />
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Role Designation</Label>
                    <Input 
                        name="roleTitle"
                        value={formData.roleTitle}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-colors"
                        placeholder="e.g. Principal, Vice Principal"
                        required
                    />
                    <p className="text-[10px] text-slate-400 font-medium ml-1">This title determines how they are greeted on the dashboard.</p>
                </div>
            </div>

            <Button 
                type="submit" 
                disabled={loading || !formData.name.trim() || !formData.email.trim() || !formData.roleTitle.trim()} 
                className="w-full h-11 rounded-xl font-black uppercase tracking-widest text-xs bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
                {loading ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating Admin...</>
                ) : (
                    "Create Administrator"
                )}
            </Button>
        </form>
    );
}
