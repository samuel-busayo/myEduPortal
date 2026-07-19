"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CheckCircle, XCircle, Loader2, ShieldCheck, ShieldAlert, Eye, EyeOff } from "lucide-react";
import { ShieldOff } from "lucide-react";
import { updateUserProfile } from "@/app/actions/user";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";

export function ProfileForm({ initialData, isDemo = false }: { initialData: { name: string; email: string, role: string, roleTitle?: string }; isDemo?: boolean }) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null, message: string }>({ type: null, message: "" });
    
    const [formData, setFormData] = useState({
        name: initialData.name,
        email: initialData.email,
        roleTitle: initialData.roleTitle || "",
        password: "",
        confirmPassword: ""
    });

    const isStaff = initialData.role === "ADMIN" || initialData.role === "TEACHER";

    const passwordStrength = useMemo(() => {
        if (!formData.password) return 0;
        let score = 0;
        if (formData.password.length >= 8) score++;
        if (/[A-Z]/.test(formData.password)) score++;
        if (/[a-z]/.test(formData.password)) score++;
        if (/[0-9]/.test(formData.password)) score++;
        if (/[@$!%*?&]/.test(formData.password)) score++;
        return score;
    }, [formData.password]);

    const strengthLabel = ["Weak", "Fair", "Good", "Strong", "Very Strong", "Excellent"][passwordStrength];
    const strengthColor = [
        "bg-slate-200",
        "bg-rose-500",
        "bg-orange-500",
        "bg-amber-500",
        "bg-emerald-500",
        "bg-blue-500"
    ][passwordStrength];

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.name.trim() || !formData.email.trim()) {
            setStatus({ type: "error", message: "Name and Email are required." });
            return;
        }

        if (formData.password) {
            if (isDemo) {
                setStatus({ type: "error", message: "Password changes are disabled in demo mode." });
                return;
            }
            if (isStaff && passwordStrength < 5) {
                setStatus({ type: "error", message: "Admins and Teachers must use a strong password (at least 8 characters with upper, lower, number, and special character)." });
                return;
            }
            if (!isStaff && formData.password.length < 6) {
                setStatus({ type: "error", message: "Password must be at least 6 characters long." });
                return;
            }
            if (formData.password !== formData.confirmPassword) {
                setStatus({ type: "error", message: "Passwords do not match." });
                return;
            }
        }

        setLoading(true);
        setStatus({ type: null, message: "" });

        const res = await updateUserProfile({
            name: formData.name,
            email: formData.email,
            roleTitle: formData.roleTitle,
            password: formData.password
        });

        if (res.error) {
            setStatus({ type: "error", message: res.error });
        } else {
            setStatus({ type: "success", message: "Profile successfully updated! Your security flag has been cleared." });
            setFormData(prev => ({ ...prev, password: "", confirmPassword: "" }));
            // Slight delay then refresh to clear banners
            setTimeout(() => window.location.reload(), 1500);
        }
        
        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-8 max-w-xl">
            {status.message && (
                <div className={cn(
                    "p-4 rounded-2xl flex items-center gap-3 text-sm font-bold transition-all shadow-sm animate-in zoom-in-95",
                    status.type === "success" 
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                )}>
                    {status.type === "success" ? <CheckCircle className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}
                    {status.message}
                </div>
            )}

            <div className="space-y-6">
                <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Full Name</Label>
                        <Input 
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            className="h-12 rounded-2xl bg-white border-slate-200 focus:ring-primary shadow-sm"
                            placeholder="e.g. Samuel Adeyemi"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Email Address</Label>
                        <Input 
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleChange}
                            className="h-12 rounded-2xl bg-white border-slate-200 focus:ring-primary shadow-sm"
                            placeholder="you@school.edu"
                        />
                    </div>
                </div>

                {initialData.role === "ADMIN" && (
                    <div className="space-y-2">
                        <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Role Designation</Label>
                        <Input 
                            name="roleTitle"
                            value={formData.roleTitle}
                            onChange={handleChange}
                            className="h-12 rounded-2xl bg-white border-slate-200 focus:ring-primary shadow-sm"
                            placeholder="e.g. Principal, Vice Principal, Proprietor"
                        />
                        <p className="text-xs text-slate-400 font-medium ml-1">This designation will be displayed on your admin dashboard.</p>
                    </div>
                )}

                {/* Password section — hidden in demo mode */}
                {isDemo ? (
                    <div className="pt-6">
                        <div className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700">
                            <ShieldOff className="h-4 w-4 shrink-0" />
                            <div>
                                <p className="text-xs font-black uppercase tracking-widest">Demo Mode — Password Locked</p>
                                <p className="text-xs font-medium mt-0.5 opacity-80">Password changes are disabled in demo mode to protect the demonstration account.</p>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="pt-6 relative">
                            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                                <div className="w-full border-t border-slate-100"></div>
                            </div>
                            <div className="relative flex justify-center">
                                <span className="bg-slate-50/30 px-3 text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                    {isStaff ? <ShieldCheck className="h-3 w-3" /> : null}
                                    Security Update
                                </span>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="space-y-2">
                                <div className="flex justify-between items-center mb-1">
                                    <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">New Password</Label>
                                    {isStaff && formData.password && (
                                        <span className={cn("text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md", 
                                            passwordStrength >= 5 ? "bg-emerald-100 text-emerald-700 font-black" : "bg-slate-100 text-slate-500 font-bold"
                                        )}>
                                            Policy: Strong Required
                                        </span>
                                    )}
                                </div>
                                <PasswordInput 
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    className="h-12 rounded-2xl bg-white border-slate-200 focus:ring-primary shadow-sm"
                                    placeholder="••••••••"
                                />
                                
                                {/* Strength Indicator for Staff */}
                                {isStaff && formData.password.length > 0 && (
                                    <div className="pt-2 animate-in fade-in slide-in-from-top-1 duration-300">
                                        <div className="flex justify-between items-center mb-1.5 px-1">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Strength: {strengthLabel}</span>
                                            <span className="text-[10px] font-black text-slate-400">{passwordStrength}/5 Checks</span>
                                        </div>
                                        <div className="flex gap-1 h-1.5">
                                            {[1, 2, 3, 4, 5].map((idx) => (
                                                <div 
                                                    key={idx}
                                                    className={cn(
                                                        "flex-1 rounded-full transition-all duration-500",
                                                        idx <= passwordStrength ? strengthColor : "bg-slate-100"
                                                    )}
                                                />
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-slate-400 mt-2 italic font-medium">Use 8+ chars, upper &amp; lower letters, a number, and a symbol.</p>
                                    </div>
                                )}
                            </div>

                            {formData.password.length > 0 && (
                                <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-300">
                                    <Label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Confirm New Password</Label>
                                    <PasswordInput 
                                        name="confirmPassword"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        className={cn(
                                            "h-12 rounded-2xl bg-white border-slate-200 focus:ring-primary shadow-sm",
                                            formData.confirmPassword && formData.password !== formData.confirmPassword && "border-rose-300 focus:ring-rose-200"
                                        )}
                                        placeholder="••••••••"
                                    />
                                    {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                                        <p className="text-[10px] text-rose-500 font-bold uppercase tracking-tight ml-1 animate-pulse">Passwords do not match</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            <div className="pt-8 border-t border-slate-100 flex flex-col sm:flex-row gap-4 items-center">
                <Button 
                    type="submit" 
                    disabled={loading || !formData.name.trim() || !formData.email.trim() || (isStaff && formData.password.length > 0 && passwordStrength < 5)} 
                    className="w-full sm:flex-1 h-12 rounded-2xl font-black uppercase tracking-widest text-xs bg-slate-900 hover:bg-slate-800 text-white transition-all shadow-xl shadow-slate-200 active:scale-95 disabled:opacity-50"
                >
                    {loading ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating Profile...
                        </>
                    ) : "Save Identity & Security"}
                </Button>

                <Button 
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                        await signOut({ redirect: false });
                        window.location.href = '/login';
                    }}
                    className="w-full sm:w-auto h-12 px-6 rounded-2xl font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all text-xs uppercase tracking-widest"
                >
                    Sign Out Account
                </Button>
            </div>
        </form>
    );
}
