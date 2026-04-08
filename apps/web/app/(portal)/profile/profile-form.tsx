"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { updateUserProfile } from "@/app/actions/user";
import { signOut } from "next-auth/react";

export function ProfileForm({ initialData }: { initialData: { name: string; email: string } }) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "success" | "error" | null, message: string }>({ type: null, message: "" });
    
    const [formData, setFormData] = useState({
        name: initialData.name,
        email: initialData.email,
        password: "",
        confirmPassword: ""
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.name.trim() || !formData.email.trim()) {
            setStatus({ type: "error", message: "Name and Email are required." });
            return;
        }

        if (formData.password && formData.password !== formData.confirmPassword) {
            setStatus({ type: "error", message: "Passwords do not match." });
            return;
        }

        setLoading(true);
        setStatus({ type: null, message: "" });

        const res = await updateUserProfile({
            name: formData.name,
            email: formData.email,
            password: formData.password
        });

        if (res.error) {
            setStatus({ type: "error", message: res.error });
        } else {
            setStatus({ type: "success", message: "Profile successfully updated!" });
            setFormData(prev => ({ ...prev, password: "", confirmPassword: "" }));
        }
        
        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
            {status.message && (
                <div className={`p-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-all ${status.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
                    {status.type === "success" ? <CheckCircle className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
                    {status.message}
                </div>
            )}

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Full Name</Label>
                    <Input 
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-white border-slate-200"
                        placeholder="e.g. John Doe"
                    />
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Email Address</Label>
                    <Input 
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-white border-slate-200"
                        placeholder="you@school.edu"
                    />
                </div>

                <div className="pt-4 pb-2">
                    <h3 className="text-sm font-bold text-slate-900 border-b pb-2">Change Password</h3>
                    <p className="text-xs text-slate-500 mt-1 italic">Leave blank if you do not wish to change your current password.</p>
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">New Password</Label>
                    <PasswordInput 
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className="h-11 rounded-xl bg-white border-slate-200"
                        placeholder="••••••••"
                    />
                </div>

                {formData.password.length > 0 && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Confirm New Password</Label>
                        <PasswordInput 
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            className="h-11 rounded-xl bg-white border-slate-200"
                            placeholder="••••••••"
                        />
                    </div>
                )}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                <Button 
                    type="button"
                    variant="outline"
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="h-11 px-6 rounded-xl font-bold border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-all"
                >
                    Sign Out
                </Button>

                <Button 
                    type="submit" 
                    disabled={loading || !formData.name.trim() || !formData.email.trim()} 
                    className="h-11 px-8 rounded-xl font-bold bg-primary hover:bg-primary/90 text-white transition-all shadow-sm hover:shadow"
                >
                    {loading ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...
                        </>
                    ) : "Save Changes"}
                </Button>
            </div>
        </form>
    );
}
