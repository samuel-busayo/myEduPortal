"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ArrowRight, Loader2, Monitor, AlertCircle, Trash2 } from "lucide-react";

interface VerifiedChild {
    id: string;
    name: string;
    admissionNumber: string;
    alreadyLinked: boolean;
}

interface InitialSchool {
    name: string;
    logoUrl: string | null;
    themePrimary: string | null;
}

export default function ParentRegisterPageClient({ 
    subdomain, 
    initialSchool 
}: { 
    subdomain: string; 
    initialSchool?: InitialSchool | null;
}) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [schoolName, setSchoolName] = useState<string | null>(initialSchool?.name ?? null);
    const [schoolLogoUrl, setSchoolLogoUrl] = useState<string | null>(initialSchool?.logoUrl ?? null);
    const [themePrimary, setThemePrimary] = useState<string | null>(initialSchool?.themePrimary ?? null);

    // Dynamic Child Verification State
    const [verifiedChildren, setVerifiedChildren] = useState<VerifiedChild[]>([]);
    const [currentAdNumber, setCurrentAdNumber] = useState("");
    const [isVerifying, setIsVerifying] = useState(false);
    const [verificationError, setVerificationError] = useState<string | null>(null);

    // Fallback fetch only if initialSchool was not provided server-side
    useEffect(() => {
        if (!subdomain || initialSchool) return;
        const fetchSchool = async () => {
            try {
                const res = await fetch(`/api/school-info?subdomain=${subdomain}`);
                if (res.ok) {
                    const data = await res.json();
                    setSchoolName(data.name);
                    setSchoolLogoUrl(data.logoUrl);
                    setThemePrimary(data.themePrimary);
                }
            } catch (e) {
                // fallback gracefully
            }
        };
        fetchSchool();
    }, [subdomain, initialSchool]);

    const handleVerifyChild = async () => {
        const adNum = currentAdNumber.trim();
        if (!adNum) return;
        
        if (verifiedChildren.some(c => c.admissionNumber.toLowerCase() === adNum.toLowerCase())) {
            setVerificationError("This child is already added to the list.");
            return;
        }

        setIsVerifying(true);
        setVerificationError(null);

        try {
            const res = await fetch(`/api/auth/resolve-student?admissionNumber=${encodeURIComponent(adNum)}&subdomain=${encodeURIComponent(subdomain)}`);
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Failed to resolve student.");
            }

            const fullName = `${data.lastName}, ${data.firstName}${data.middleName ? " " + data.middleName : ""}`.toUpperCase();
            
            setVerifiedChildren(prev => [
                ...prev,
                {
                    id: data.id,
                    name: fullName,
                    admissionNumber: data.admissionNumber,
                    alreadyLinked: data.parentId !== null
                }
            ]);
            setCurrentAdNumber("");
        } catch (err: any) {
            setVerificationError(err.message);
        } finally {
            setIsVerifying(false);
        }
    };

    const handleRemoveChild = (index: number) => {
        setVerifiedChildren(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        
        if (verifiedChildren.length === 0) {
            setError("Please verify and add at least one child.");
            return;
        }

        const hasLinkedChild = verifiedChildren.some(c => c.alreadyLinked);
        if (hasLinkedChild) {
            setError("One or more children are already linked to an existing parent account.");
            return;
        }

        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const data = {
            parentName: formData.get("parentName"),
            email: formData.get("email"),
            password: formData.get("password"),
            admissionNumbers: verifiedChildren.map(c => c.admissionNumber).join(","),
            subdomain: subdomain
        };

        try {
            const res = await fetch("/api/auth/register-parent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            const result = await res.json();

            if (!res.ok) {
                throw new Error(result.error || "Parent registration failed");
            }

            setSuccess(true);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const getThemeStyles = () => {
        if (!themePrimary) return null;
        const { hexToHsl } = require("@/lib/utils");
        const styles = `--primary: ${hexToHsl(themePrimary)};\n--ring: ${hexToHsl(themePrimary)};\n`;
        return (
            <style dangerouslySetInnerHTML={{ __html: `
                :root { ${styles} }
                .dark { ${styles} }
            ` }} />
        );
    };

    const schoolThemeColor = themePrimary || "#0284c7";

    return (
        <div className="min-h-dvh w-full bg-slate-50 flex items-center justify-center p-4 py-8">
            {themePrimary && getThemeStyles()}

            <div 
                className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-500 max-h-[92vh]"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                {/* Header */}
                <div className="p-8 border-b bg-white shrink-0 flex flex-col items-center text-center space-y-4">
                    <Link href="/" className="inline-flex items-center gap-2">
                        {schoolLogoUrl ? (
                            <img src={schoolLogoUrl} alt={`${schoolName} Logo`} className="h-10 w-auto object-contain" />
                        ) : schoolName ? (
                            <div className="h-10 w-10 rounded-xl bg-primary text-white flex items-center justify-center font-black text-lg shadow-sm">
                                {schoolName.substring(0, 1).toUpperCase()}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <img src="/schmgt_logo.png" alt="SchMgtPortal Logo" className="h-8 w-auto object-contain" />
                                <span className="text-lg font-bold tracking-tight text-primary">SchMgtPortal</span>
                            </div>
                        )}
                    </Link>
                    <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tight leading-tight">
                            Parent Portal Signup
                        </h2>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-1">
                            {schoolName || "School Workspace Portal"}
                        </p>
                    </div>
                </div>

                {/* Form or Success State */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    {success ? (
                        <div className="text-center space-y-6 py-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="mx-auto w-16 h-16 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-full flex items-center justify-center shadow-inner">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-xl font-black text-slate-800">Account Provisioned!</h3>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                    Your parent dashboard has been created. You can now log in using your registered credentials to monitor your children's reports.
                                </p>
                            </div>
                            <Button asChild className="w-full h-11 bg-primary hover:bg-primary/90 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all">
                                <Link href="/login">
                                    Go to Portal Login <ArrowRight className="ml-2 w-4 h-4" />
                                </Link>
                            </Button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4 text-left">
                            {error && (
                                <div className="p-4 text-xs font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-3">
                                    <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
                                    {error}
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label htmlFor="parentName" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Parent Full Name</Label>
                                <Input id="parentName" name="parentName" required placeholder="Mr. / Mrs. Smith" className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium" disabled={isLoading} />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="email" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Email Address</Label>
                                <Input id="email" name="email" type="email" required placeholder="parent@mail.com" className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium" disabled={isLoading} />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="password" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Portal Password</Label>
                                <PasswordInput id="password" name="password" required className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium" minLength={8} disabled={isLoading} />
                            </div>

                            <div className="space-y-3 pt-2 border-t border-slate-100">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">Children to Link</Label>
                                
                                <div className="flex gap-2">
                                    <Input 
                                        value={currentAdNumber}
                                        onChange={(e) => setCurrentAdNumber(e.target.value)}
                                        placeholder="e.g. STD/26/0000"
                                        className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium flex-1 uppercase"
                                        disabled={isLoading || isVerifying}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleVerifyChild();
                                            }
                                        }}
                                    />
                                    <Button 
                                        type="button" 
                                        onClick={handleVerifyChild}
                                        disabled={isLoading || isVerifying || !currentAdNumber.trim()}
                                        className="h-10 px-4 rounded-xl text-xs font-black uppercase tracking-widest bg-slate-800 hover:bg-slate-700 text-white shrink-0"
                                    >
                                        {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & Add"}
                                    </Button>
                                </div>

                                {verificationError && (
                                    <p className="text-[10px] font-bold text-rose-500 leading-none">
                                        {verificationError}
                                    </p>
                                )}

                                {/* List of verified children */}
                                <div className="space-y-2 mt-2 max-h-48 overflow-y-auto pr-1">
                                    {verifiedChildren.map((child, idx) => (
                                        <div 
                                            key={child.id}
                                            className={`flex items-center justify-between p-3 rounded-2xl border text-slate-900 transition-all ${
                                                child.alreadyLinked 
                                                    ? "bg-rose-50/50 border-rose-100" 
                                                    : "bg-slate-50/50 border-slate-150"
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                                                    child.alreadyLinked ? "bg-rose-100 text-rose-600" : "bg-primary/10 text-primary"
                                                }`}>
                                                    {child.admissionNumber.substring(child.admissionNumber.lastIndexOf("/") + 1)}
                                                </div>
                                                <div>
                                                    <p className="text-xs font-black uppercase tracking-tight leading-tight text-left">{child.name}</p>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <span className="text-[9px] text-slate-400 font-bold tracking-widest uppercase">{child.admissionNumber}</span>
                                                        {child.alreadyLinked && (
                                                            <span className="text-[8px] font-black uppercase tracking-wider text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded-md">Already Linked</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button 
                                                type="button" 
                                                variant="ghost" 
                                                size="icon" 
                                                onClick={() => handleRemoveChild(idx)}
                                                className="h-8 w-8 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}

                                    {verifiedChildren.length === 0 && (
                                        <div className="text-center py-6 border border-dashed border-slate-200 rounded-2xl bg-slate-50/30">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">No children verified yet</p>
                                            <p className="text-[9px] text-slate-400 font-semibold mt-1">Verify at least one Admission ID to register.</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <Button type="submit" disabled={isLoading} className="w-full h-11 flex items-center justify-center text-xs font-black uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] mt-2">
                                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Register as Parent"}
                            </Button>
                        </form>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t bg-slate-50 text-center shrink-0">
                    <p className="text-[9px] font-bold text-slate-400 capitalize tracking-[0.2em]">
                        Powered by SchMgtPortal Engine
                    </p>
                </div>
            </div>
        </div>
    );
}
