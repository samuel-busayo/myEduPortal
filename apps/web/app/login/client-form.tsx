"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export function LoginClientForm({ isControlRoom = false, subdomain = "" }: { isControlRoom?: boolean; subdomain?: string }) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const email = formData.get("email") as string;
        const password = formData.get("password") as string;

        try {
            const res = await signIn("credentials", {
                redirect: false,
                email,
                password,
                subdomain,
            });

            if (res?.error) {
                setError("Invalid credentials");
                setIsLoading(false);
            } else {
                // Redirect to the unified success bridge
                router.push("/login/callback");
                router.refresh();
            }
        } catch (err: any) {
            setError("An unexpected error occurred");
            setIsLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="mt-4 sm:mt-6 space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300 fill-mode-both">
            {error && (
                <div className="p-2 sm:p-3 text-[11px] sm:text-[12px] font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                    {error}
                </div>
            )}
            <div className="space-y-3 sm:space-y-4">
                <div className="space-y-1.5 sm:space-y-2">
                    <Label htmlFor="email" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary">
                        {isControlRoom ? "Email" : "Email or Admission Number"}
                    </Label>
                    <Input id="email" name="email" type="text" required placeholder={isControlRoom ? "admin@schmgtportal.com" : "name@school.com"} className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary">Password</Label>
                    </div>
                    <PasswordInput id="password" name="password" required className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                    <div className="flex justify-end pt-0.5">
                        <Link href="/forgot-password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary hover:text-secondary transition-colors">Forgot Password?</Link>
                    </div>
                </div>
            </div>
            <Button type="submit" disabled={isLoading} className="w-full h-10 sm:h-11 flex items-center justify-center text-[11px] sm:text-[12px] font-bold uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98]">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Sign In"}
            </Button>
        </form>
    );
}
