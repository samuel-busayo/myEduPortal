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
        <div className="flex min-h-screen bg-white">
            {/* Left side: Form or Success */}
            <div className="flex w-full flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24">
                <div className="mx-auto w-full max-w-md lg:w-[450px]">
                    <div className="flex flex-col">
                        <Link href="/" className="flex items-center gap-2 font-bold text-2xl tracking-tight text-primary">
                            <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={36} height={36} className="object-contain" style={{ height: '36px', width: 'auto' }} />
                            <span>myEduportal</span>
                        </Link>
                    </div>

                    {successData ? (
                        <div className="mt-10 p-8 border border-emerald-100 bg-emerald-50 rounded-2xl text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
                                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-2xl font-bold text-slate-900">Portal Ready!</h3>
                                <p className="text-slate-600 leading-relaxed">
                                    Your school's dedicated system has been provisioned successfully. 
                                </p>
                            </div>
                            
                            <div className="bg-white p-4 rounded-xl border border-slate-200 text-left space-y-3 shadow-sm">
                                <div>
                                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Your Portal URL</span>
                                    <p className="font-mono text-sm text-primary font-medium mt-1 truncate">
                                        <a href={successData.portalUrl} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                                            {successData.portalUrl} <ExternalLink className="w-3 h-3" />
                                        </a>
                                    </p>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Admin Login</span>
                                    <p className="font-medium text-slate-800 text-sm mt-1">{successData.adminEmail}</p>
                                </div>
                            </div>

                            <Button asChild className="w-full h-12 bg-primary text-primary-foreground hover:bg-primary/90 text-base shadow-lg">
                                <a href={successData.portalUrl}>
                                    Go to your Portal Login <ArrowRight className="ml-2 w-4 h-4" />
                                </a>
                            </Button>
                        </div>
                    ) : (
                        <div className="animate-in fade-in duration-300">
                            <div className="mt-6 flex flex-col">
                                <h2 className="text-2xl font-bold tracking-tight text-slate-900">Register Your School</h2>
                                <p className="mt-1 text-sm text-muted-foreground">Instantly provision your bespoke MyEduPortal platform.</p>
                            </div>

                            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                                {error && (
                                    <div className="p-3 text-sm bg-red-50 text-red-600 rounded-md border border-red-100">
                                        {error}
                                    </div>
                                )}
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="schoolName" className="text-sm text-slate-700">School Name</Label>
                                        <Input id="schoolName" name="schoolName" required placeholder="e.g. Springfield High" className="h-10 bg-slate-50" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="subdomain" className="text-sm text-slate-700">Subdomain</Label>
                                        <div className="flex items-center">
                                            <Input id="subdomain" name="subdomain" required placeholder="springfield" className="h-10 bg-slate-50 rounded-r-none border-r-0 focus-visible:z-10" disabled={isLoading} />
                                            <span className="inline-flex h-10 items-center rounded-r-md border border-l-0 border-slate-200 bg-slate-100 px-3 text-xs text-muted-foreground whitespace-nowrap">
                                                .myeduportal.app
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="line-between-inputs space-y-1.5">
                                        <Label htmlFor="adminName" className="text-sm text-slate-700">Admin Full Name</Label>
                                        <Input id="adminName" name="adminName" required placeholder="John Doe" className="h-10 bg-slate-50" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="email" className="text-sm text-slate-700">Admin Email</Label>
                                        <Input id="email" name="email" type="email" required placeholder="john@springfield.edu" className="h-10 bg-slate-50" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="password" className="text-sm text-slate-700">Password</Label>
                                        <PasswordInput id="password" name="password" required className="h-10 bg-slate-50" minLength={8} disabled={isLoading} />
                                    </div>
                                </div>

                                <Button type="submit" disabled={isLoading} className="w-full h-11 text-base font-semibold bg-gradient-to-r from-primary to-secondary text-white shadow-md hover:shadow-lg transition-all mt-4">
                                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Create Portal
                                </Button>
                            </form>
                        </div>
                    )}
                </div>
            </div>

            {/* Right side: Image */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900 overflow-hidden">
                <img
                    className="absolute inset-0 h-full w-full object-cover scale-105"
                    src="https://images.unsplash.com/photo-1577896851231-70ef18881754?q=80&w=2000&auto=format&fit=crop"
                    alt="Students analyzing data"
                />
                <div className="absolute inset-0 bg-primary/40 mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

                <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
                    <h2 className="text-5xl font-extrabold leading-tight">Future-Proof <br />Your Institution</h2>
                    <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
                        Join hundreds of forward-thinking schools that have streamlined their administration and empowered their educators.
                    </p>
                </div>
            </div>
        </div>
    );
}
