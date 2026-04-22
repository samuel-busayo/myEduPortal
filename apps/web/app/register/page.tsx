"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ArrowRight, Loader2, ExternalLink } from "lucide-react";

export default function RegisterPage() {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successData, setSuccessData] = useState<{ portalUrl: string, adminEmail: string } | null>(null);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const data = {
            schoolName: formData.get("schoolName"),
            subdomain: formData.get("subdomain"),
            adminName: formData.get("adminName"),
            email: formData.get("email"),
            password: formData.get("password"),
        };

        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            const result = await res.json();

            if (!res.ok) {
                throw new Error(result.error || "Registration failed");
            }

            setSuccessData({
                portalUrl: result.portalUrl,
                adminEmail: result.adminEmail
            });

        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="h-screen w-full bg-white overflow-hidden flex">
            {/* Left side: Form or Success */}
            <div className="flex w-full flex-col px-6 sm:px-12 lg:flex-none lg:w-[500px] xl:w-[600px] lg:px-12 xl:px-20 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)] overflow-y-auto custom-scrollbar">
                <div className="mx-auto w-full max-w-sm sm:max-w-md animate-in fade-in slide-in-from-left-8 duration-700 delay-150 fill-mode-both flex flex-col items-center text-center py-12 min-h-full">
                    <div className="flex flex-col items-center group mt-4 sm:mt-6 transition-all duration-500 hover:scale-105">
                        <Link href="/" className="inline-flex items-center gap-3">
                            <img src="/Myeduportal-logo.png" alt="MyEduPortal Logo" className="h-8 sm:h-10 w-auto object-contain" />
                            <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">myEduportal</span>
                        </Link>
                    </div>

                    {successData ? (
                        <div className="mt-8 p-6 sm:p-8 border border-emerald-100 bg-emerald-50 rounded-2xl text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="mx-auto w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center">
                                <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Portal Ready!</h3>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                                    Your school's dedicated system has been provisioned successfully. 
                                </p>
                            </div>
                            
                            <div className="bg-white p-4 rounded-xl border border-slate-200 text-left space-y-3 shadow-sm">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Your Portal URL</span>
                                    <p className="font-mono text-xs text-primary font-bold mt-1 truncate">
                                        <a href={successData.portalUrl} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                                            {successData.portalUrl} <ExternalLink className="w-3 h-3" />
                                        </a>
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admin Login</span>
                                    <p className="font-bold text-slate-800 text-xs mt-1">{successData.adminEmail}</p>
                                </div>
                            </div>

                            <Button asChild className="w-full h-11 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold uppercase tracking-widest rounded-xl shadow-lg shadow-primary/20 transition-all">
                                <a href={successData.portalUrl}>
                                    Go to your Portal Login <ArrowRight className="ml-2 w-4 h-4" />
                                </a>
                            </Button>
                        </div>
                    ) : (
                        <div className="w-full">
                            <div className="mt-6 sm:mt-8">
                                <h2 className="text-[19px] sm:text-[22px] font-bold text-primary tracking-tight leading-tight capitalize text-center">
                                    Register Your School
                                </h2>
                                <p className="mt-1 text-[11px] sm:text-[12px] font-medium text-slate-500 leading-relaxed text-center">
                                    Instantly provision your bespoke MyEduPortal platform.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
                                {error && (
                                    <div className="p-3 text-[11px] sm:text-[12px] font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                                        {error}
                                    </div>
                                )}
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="schoolName" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">School Name</Label>
                                        <Input id="schoolName" name="schoolName" required placeholder="Springfield High" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="subdomain" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">Subdomain</Label>
                                        <div className="flex items-center">
                                            <Input id="subdomain" name="subdomain" required placeholder="springfield" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-l-xl rounded-r-none border-r-0 focus:bg-white transition-all text-sm font-medium focus-visible:z-10" disabled={isLoading} />
                                            <span className="inline-flex h-10 sm:h-11 items-center rounded-r-xl border border-l-0 border-slate-200 bg-slate-100 px-3 text-[10px] font-bold text-slate-400 whitespace-nowrap">
                                                .myeduportal.app
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="adminName" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">Admin Full Name</Label>
                                        <Input id="adminName" name="adminName" required placeholder="John Doe" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="email" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">Admin Email</Label>
                                        <Input id="email" name="email" type="email" required placeholder="john@school.com" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">Password</Label>
                                        <PasswordInput id="password" name="password" required className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" minLength={8} disabled={isLoading} />
                                    </div>
                                </div>

                                <Button type="submit" disabled={isLoading} className="w-full h-10 sm:h-11 flex items-center justify-center text-[11px] sm:text-[12px] font-bold uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] mt-2">
                                    {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Create Portal"}
                                </Button>
                            </form>
                        </div>
                    )}

                    <div className="mt-auto py-6 sm:py-8 border-t border-slate-100 w-full">
                        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
                            <span className="h-px w-6 sm:w-8 bg-slate-200" />
                            MyEduPortal Engine v1.19
                        </p>
                    </div>
                </div>
            </div>

            {/* Right side: Image */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src="/portalLogin_image.png"
                    alt="Students walking on campus"
                />
                <div className="absolute inset-0 bg-primary/60 mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

                <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
                    <h2 className="text-5xl font-extrabold leading-tight">The New Gen <br />EduTech</h2>
                    <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
                        Join a new era of digital-first schools using our intelligent engine to automate administration and amplify learning outcomes.
                    </p>
                </div>
            </div>
        </div>
    );
}
