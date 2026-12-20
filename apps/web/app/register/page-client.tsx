"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ArrowRight, Loader2, ExternalLink, ScrollText, Building2, Layers, Sparkles, Mail, KeyRound, Clock, MessageCircle } from "lucide-react";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";
import { LEGAL_DPA_VERSION } from "@/lib/legal-docs";
import { cn } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

function TermsModal() {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <button type="button" className="text-primary font-bold hover:underline">Terms & Conditions</button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-hidden flex flex-col bg-white rounded-3xl p-0 border-none shadow-2xl">
                <DialogHeader className="p-8 bg-primary text-white shrink-0">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="h-8 w-8 bg-white/20 rounded-lg flex items-center justify-center">
                            <ScrollText className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest opacity-70 text-white">Legal Agreement</span>
                    </div>
                    <DialogTitle className="text-2xl font-black capitalize tracking-tight text-white leading-none">SchMgtPortal – Terms & Conditions</DialogTitle>
                    <DialogDescription className="text-primary-foreground/60 font-medium text-xs">
                        Effective Date: {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto p-8 space-y-6 text-slate-600 custom-scrollbar">
                    <section className="space-y-3">
                        <p className="text-sm leading-relaxed font-medium">
                            Welcome to <strong>SchMgtPortal</strong>, a platform designed to help schools manage academic activities efficiently. By registering your school on this platform, you agree to the following terms and conditions.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">1. Acceptance of Terms</h3>
                        <p className="text-[13px] leading-relaxed">By creating an account and using SchMgtPortal, you confirm that you have read, understood, and agreed to these Terms & Conditions.</p>
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">2. Free Trial Period</h3>
                        <ul className="list-disc pl-5 text-[13px] space-y-1 text-slate-500 font-medium">
                            <li>Schools are granted a <strong>free usage period of one (1) month</strong> from the date of registration.</li>
                            <li>During this period, full access to the platform features will be provided at no cost.</li>
                        </ul>
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">3. Subscription & Billing</h3>
                        <div className="text-[13px] space-y-2">
                            <p>After the free trial period, schools will be charged based on the <strong>number of active students</strong> on the platform.</p>
                            <ul className="list-disc pl-5 text-slate-500 font-medium space-y-1">
                                <li>Billing is recurring every academic term (e.g., per term/semester).</li>
                                <li>A billing summary will be provided before charges are applied.</li>
                                <li>Failure to complete payment may result in temporary suspension of access.</li>
                            </ul>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">4. Account Security</h3>
                        <p className="text-[13px] leading-relaxed">Passwords for SuperAdmins, School Directors, Campus Administrators, and Educators are hashed with <code>bcryptjs</code> (cost 12) and are never vaulted or stored in plaintext. Administrators may enroll TOTP 2FA (enforceable school-wide by the School Director). Initial school-managed student admission PINs remain under institutional administrator control while student self-service password changes stay disabled.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">5. Data Ownership & Responsibility</h3>
                        <div className="text-[13px] space-y-2">
                            <p>Schools retain ownership of all data entered into the platform, including:</p>
                            <ul className="list-disc pl-5 text-slate-500 font-medium space-y-1">
                                <li>Student records</li>
                                <li>Academic results</li>
                                <li>Staff information</li>
                            </ul>
                            <p>Schools are responsible for ensuring the accuracy and legality of the data uploaded.</p>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">6. Data Protection & Privacy</h3>
                        <ul className="list-disc pl-5 text-[13px] space-y-1 text-slate-500 font-medium">
                            <li>SchMgtPortal implements reasonable security measures to protect user data.</li>
                            <li>Data will not be shared with third parties without consent, except where required by law.</li>
                        </ul>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">7. Service Availability</h3>
                        <ul className="list-disc pl-5 text-[13px] space-y-1 text-slate-500 font-medium">
                            <li>We aim to provide reliable and continuous access to the platform.</li>
                            <li>Temporary downtime may occur due to maintenance, updates, or technical issues.</li>
                        </ul>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">8. Account Suspension & Termination</h3>
                        <p className="text-[13px]">SchMgtPortal reserves the right to suspend access if payments are overdue or misuse occurs, and terminate accounts for fraud or violations.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">9. Data Retention & Deletion</h3>
                        <p className="text-[13px]">In the event of suspension, data will be retained for a reasonable period. Schools may request data exports or full account deletion.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">10. Acceptable Use</h3>
                        <p className="text-[13px]">Schools agree not to use the platform for unlawful activities, attempt unauthorized access, or disrupt the service.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">11. Modifications to Service or Terms</h3>
                        <p className="text-[13px] leading-relaxed font-medium">SchMgtPortal reserves the right to update features, modify pricing, or revise these terms. Schools will be notified of significant changes.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">12. Limitation of Liability</h3>
                        <p className="text-[13px] leading-relaxed font-medium">SchMgtPortal is not liable for data loss due to user error or service interruptions beyond reasonable control. Schools are encouraged to maintain backups where necessary.</p>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">13. Contact & Support</h3>
                        <p className="text-[13px] leading-relaxed font-medium">For support or inquiries, please contact: <strong>genalphaedtechltd@gmail.com</strong></p>
                    </section>

                    <div className="pt-6 border-t text-center">
                        <p className="text-[13px] leading-relaxed font-bold text-slate-800">
                            By registering your school, you confirm that you agree to these Terms & Conditions in full.
                        </p>
                    </div>
                </div>
                <div className="p-6 border-t bg-slate-50 flex justify-end shrink-0">
                    <DialogTrigger asChild>
                        <Button className="rounded-xl px-8 font-black uppercase tracking-widest text-[11px] h-11 shadow-lg shadow-primary/20">
                            Close & Continue
                        </Button>
                    </DialogTrigger>
                </div>
            </DialogContent>
        </Dialog>
    );
}

interface PendingRegistrationPayload {
    campusType: "SINGLE" | "MULTI";
    schoolName: string;
    subdomain: string;
    schoolEmail: string;
    adminName: string;
    adminRole: string;
    email: string;
    password: string;
    termsAccepted: boolean;
    dpaAccepted: boolean;
    dpaVersion: string;
}

export default function RegisterPage() {
    const [campusType, setCampusType] = useState<"SINGLE" | "MULTI">("SINGLE");
    const [isLoading, setIsLoading] = useState(false);
    const [sendingOtp, setSendingOtp] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [otpMessage, setOtpMessage] = useState<string | null>(null);
    const [pendingPayload, setPendingPayload] = useState<PendingRegistrationPayload | null>(null);
    const [verificationCode, setVerificationCode] = useState("");
    const [successData, setSuccessData] = useState<{
        portalUrl: string;
        adminEmail: string;
        campusType?: "SINGLE" | "MULTI";
        approvalDeadlineAt?: string | null;
    } | null>(null);

    const requestOtpForPayload = async (payload: PendingRegistrationPayload) => {
        setSendingOtp(true);
        setError(null);
        setOtpMessage(null);
        try {
            const res = await fetch("/api/auth/register/send-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    schoolName: payload.schoolName,
                    subdomain: payload.subdomain,
                    schoolEmail: payload.schoolEmail,
                    email: payload.email,
                }),
            });
            const result = await res.json();
            if (!res.ok) {
                throw new Error(result.error || "Failed to dispatch 6-digit verification code");
            }
            setPendingPayload(payload);
            setOtpMessage(
                `A 6-digit verification code was sent to ${result.schoolEmail || payload.schoolEmail}. It expires in 10 minutes.`
            );
        } catch (err: any) {
            setError(err.message || "Unable to send verification code.");
        } finally {
            setSendingOtp(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);

        const formData = new FormData(e.currentTarget);
        const payload: PendingRegistrationPayload = {
            campusType,
            schoolName: String(formData.get("schoolName") || "").trim(),
            subdomain: String(formData.get("subdomain") || "").trim().toLowerCase(),
            schoolEmail: String(formData.get("schoolEmail") || "").trim().toLowerCase(),
            adminName: String(formData.get("adminName") || "").trim(),
            adminRole: String(formData.get("adminRole") || "").trim(),
            email: String(formData.get("email") || "").trim().toLowerCase(),
            password: String(formData.get("password") || ""),
            termsAccepted: Boolean(formData.get("terms")),
            dpaAccepted: Boolean(formData.get("terms")),
            dpaVersion: LEGAL_DPA_VERSION,
        };

        await requestOtpForPayload(payload);
    };

    const handleVerifyAndProvision = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!pendingPayload) return;
        const cleanCode = verificationCode.replace(/\D/g, "").slice(0, 6);
        if (cleanCode.length !== 6) {
            setError("Please enter the 6-digit verification code sent to your school email.");
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...pendingPayload,
                    verificationCode: cleanCode,
                }),
            });

            const result = await res.json();

            if (!res.ok) {
                throw new Error(result.error || "Registration failed");
            }

            setSuccessData({
                portalUrl: result.portalUrl,
                adminEmail: result.adminEmail,
                campusType: result.campusType || pendingPayload.campusType,
                approvalDeadlineAt: result.approvalDeadlineAt || null,
            });
            setPendingPayload(null);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="h-[100dvh] w-full bg-white overflow-hidden flex">
            {/* Left side: Form or Success */}
            <div className="flex w-full h-full items-center justify-center px-6 sm:px-12 lg:flex-none lg:w-[500px] xl:w-[580px] lg:px-12 xl:px-16 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)] overflow-hidden">
                <div className="mx-auto w-full max-w-sm sm:max-w-md max-h-[85dvh] overflow-y-auto px-1 py-2 custom-scrollbar animate-in fade-in slide-in-from-left-8 duration-700 delay-150 fill-mode-both flex flex-col items-center text-center">
                    <div className="flex flex-col items-center group transition-all duration-500 hover:scale-105 shrink-0">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <img src="/schmgt_logo.png" alt="SchMgtPortal Logo" className="h-8 sm:h-9 w-auto object-contain" />
                            <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">SchMgtPortal</span>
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
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        {successData.campusType === "MULTI" ? "Executive Portal Gateway" : "Your Portal URL"}
                                    </span>
                                    <p className="font-mono text-xs text-primary font-bold mt-1 truncate">
                                        <a href={successData.portalUrl} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                                            {successData.portalUrl} <ExternalLink className="w-3 h-3" />
                                        </a>
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        {successData.campusType === "MULTI" ? "School Director Login" : "Admin Login"}
                                    </span>
                                    <p className="font-bold text-slate-800 text-xs mt-1">{successData.adminEmail}</p>
                                </div>
                            </div>

                            {successData.campusType === "MULTI" && (
                                <p className="text-[11px] text-slate-500 font-medium">
                                    Sign in as School Director to set up your primary and secondary campuses or branches and invite their administrators.
                                </p>
                            )}

                            <Button asChild className="w-full h-11 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold uppercase tracking-widest rounded-xl shadow-lg shadow-primary/20 transition-all">
                                <a href={successData.portalUrl}>
                                    Go to your Portal Login <ArrowRight className="ml-2 w-4 h-4" />
                                </a>
                            </Button>

                            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-left space-y-1">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 uppercase tracking-wider">
                                    <Clock className="h-3.5 w-3.5 shrink-0" />
                                    <span>72-Hour Platform Verification Window</span>
                                </div>
                                <p className="text-[11px] text-amber-800 leading-relaxed">
                                    Your domain is ready! SuperAdmin approval within 72 hours unlocks your 30-day free institutional trial. Unverified portals automatically forfeit trial access after 72 hours.
                                </p>
                            </div>
                        </div>
                    ) : pendingPayload ? (
                        <div className="w-full mt-4 space-y-4 text-left animate-in fade-in slide-in-from-bottom-3 duration-300">
                            <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/70 space-y-2">
                                <div className="flex items-center gap-2 text-primary font-bold text-sm">
                                    <Mail className="h-4 w-4 shrink-0" />
                                    <span>Verify Official School Email</span>
                                </div>
                                <p className="text-xs text-slate-700 leading-relaxed">
                                    {otpMessage || `Enter the 6-digit code sent to ${pendingPayload.schoolEmail} to provision ${pendingPayload.subdomain}.schmgtportal.com.`}
                                </p>
                            </div>

                            {error && (
                                <div className="p-3 text-[11px] sm:text-[12px] font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2">
                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleVerifyAndProvision} className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="verificationCode" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                                        <KeyRound className="h-3.5 w-3.5" />
                                        6-Digit Confirmation Code (Expires in 10 Minutes)
                                    </Label>
                                    <Input
                                        id="verificationCode"
                                        inputMode="numeric"
                                        maxLength={6}
                                        required
                                        value={verificationCode}
                                        onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                        placeholder="000000"
                                        className="h-12 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-center font-mono text-xl font-black tracking-[0.4em]"
                                        disabled={isLoading}
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    disabled={isLoading || sendingOtp || verificationCode.length !== 6}
                                    className="w-full h-11 text-xs font-bold uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20"
                                >
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Confirming &amp; Provisioning Domain...
                                        </>
                                    ) : (
                                        "Confirm Code & Receive Domain"
                                    )}
                                </Button>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPendingPayload(null);
                                            setVerificationCode("");
                                            setError(null);
                                        }}
                                        className="text-xs font-semibold text-slate-500 hover:text-slate-900 underline"
                                    >
                                        ← Edit School Details
                                    </button>
                                    <button
                                        type="button"
                                        disabled={sendingOtp || isLoading}
                                        onClick={() => void requestOtpForPayload(pendingPayload)}
                                        className="text-xs font-bold text-primary hover:underline disabled:opacity-50"
                                    >
                                        {sendingOtp ? "Sending..." : "Resend 6-Digit Code"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    ) : (
                        <div className="w-full">
                            <div className="mt-3">
                                <h2 className="text-lg sm:text-xl font-bold text-primary tracking-tight leading-tight capitalize text-center">
                                    Register Your School
                                </h2>
                                <p className="mt-0.5 text-[11px] sm:text-[12px] font-medium text-slate-500 leading-relaxed text-center">
                                    Instantly provision your bespoke SchMgtPortal platform.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="mt-3 space-y-3 text-left">
                                {error && (
                                    <div className="p-3 text-[11px] sm:text-[12px] font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                                        {error}
                                    </div>
                                )}

                                {/* Campus Architecture Selection */}
                                <div className="space-y-2">
                                    <Label className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                        Campus Architecture
                                    </Label>
                                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setCampusType("SINGLE")}
                                            className={cn(
                                                "p-3 rounded-xl border text-left transition-all relative flex flex-col justify-between cursor-pointer",
                                                campusType === "SINGLE"
                                                    ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                                                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-100/60"
                                            )}
                                        >
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <Building2 className={cn("h-4 w-4", campusType === "SINGLE" ? "text-primary" : "text-slate-400")} />
                                                <span className="text-xs font-bold text-slate-900">Single Campus</span>
                                            </div>
                                            <p className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
                                                Standalone school with 1 academic unit.
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setCampusType("MULTI")}
                                            className={cn(
                                                "p-3 rounded-xl border text-left transition-all relative flex flex-col justify-between cursor-pointer",
                                                campusType === "MULTI"
                                                    ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                                                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-100/60"
                                            )}
                                        >
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <Layers className={cn("h-4 w-4", campusType === "MULTI" ? "text-primary" : "text-slate-400")} />
                                                <span className="text-xs font-bold text-slate-900">Multi-Campus</span>
                                            </div>
                                            <p className="text-[10px] sm:text-[11px] text-slate-500 leading-tight">
                                                Primary + Secondary or multiple branches.
                                            </p>
                                        </button>
                                    </div>

                                    {campusType === "MULTI" && (
                                        <div className="p-3 bg-blue-50/80 border border-blue-200/60 rounded-xl text-left space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-300">
                                            <div className="flex items-center gap-1.5 text-blue-900 font-bold text-xs">
                                                <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                                <span>For Schools with Primary & Secondary</span>
                                            </div>
                                            <p className="text-[11px] text-blue-800 leading-relaxed font-medium">
                                                Schools onboarding both <strong>Primary</strong> and <strong>Secondary</strong> sections should use Multi-Campus. One campus operates Primary (Pry 1-6) and the second operates Secondary (JSS 1 - SS 3), each with its own teachers, grading, and terms, unified under the School Director.
                                            </p>
                                        </div>
                                    )}
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="schoolName" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Institution Name" : "School Name"}
                                        </Label>
                                        <Input id="schoolName" name="schoolName" required placeholder={campusType === "MULTI" ? "Springfield Educational Group" : "Springfield High"} className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="subdomain" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Shared Subdomain" : "Subdomain"}
                                        </Label>
                                        <div className="flex items-center">
                                            <Input id="subdomain" name="subdomain" required placeholder="springfield" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-l-xl rounded-r-none border-r-0 focus:bg-white transition-all text-sm font-medium focus-visible:z-10" disabled={isLoading} />
                                            <span className="inline-flex h-10 sm:h-11 items-center rounded-r-xl border border-l-0 border-slate-200 bg-slate-100 px-3 text-[10px] font-bold text-slate-400 whitespace-nowrap">
                                                .{process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="schoolEmail" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Official Institution Email" : "School Physical Email"}
                                        </Label>
                                        <Input id="schoolEmail" name="schoolEmail" type="email" required placeholder="contact@school.com" className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="adminName" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "School Director Full Name" : "Admin Full Name"}
                                        </Label>
                                        <Input id="adminName" name="adminName" required placeholder={campusType === "MULTI" ? "Dr. Jane Doe" : "John Doe"} className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="adminRole" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Director Title / Designation" : "Admin Role / Designation"}
                                        </Label>
                                        <Input id="adminRole" name="adminRole" required placeholder={campusType === "MULTI" ? "School Director / Proprietress" : "e.g. Principal, Proprietor, Head Teacher"} className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="email" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Director Login Email" : "Admin Login Email"}
                                        </Label>
                                        <Input id="email" name="email" type="email" required placeholder={campusType === "MULTI" ? "director@school.com" : "john@school.com"} className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" disabled={isLoading} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-500">
                                            {campusType === "MULTI" ? "Director Password" : "Admin Password"}
                                        </Label>
                                        <PasswordInput id="password" name="password" required className="h-10 sm:h-11 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium" minLength={8} disabled={isLoading} />
                                    </div>
                                </div>

                                <div className="flex items-start gap-3 py-2 text-left">
                                    <input 
                                        type="checkbox" 
                                        id="terms" 
                                        name="terms"
                                        required 
                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary shrink-0 cursor-pointer"
                                    />
                                    <label htmlFor="terms" className="text-[11px] font-medium text-slate-500 leading-normal cursor-pointer">
                                        I have read and agree to the <TermsModal />,{" "}
                                        <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary font-bold hover:underline">
                                            Privacy Policy
                                        </Link>
                                        , and{" "}
                                        <Link href="/dpa" target="_blank" rel="noopener noreferrer" className="text-primary font-bold hover:underline">
                                            Data Processing Agreement (DPA)
                                        </Link>
                                        .
                                    </label>
                                </div>

                                <Button type="submit" disabled={isLoading || sendingOtp} className="w-full h-10 sm:h-11 flex items-center justify-center text-[11px] sm:text-[12px] font-bold uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98] mt-1">
                                    {sendingOtp ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Sending 6-Digit School Code...
                                        </>
                                    ) : (
                                        <>
                                            Verify School Email &amp; Continue
                                            <Mail className="ml-2 h-3.5 w-3.5" />
                                        </>
                                    )}
                                </Button>
                            </form>
                        </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-slate-100 w-full shrink-0 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-600">
                            <span className="text-slate-400">Need onboarding help?</span>
                            <a
                                href={MARKETING_CONTACT.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#092957] hover:text-primary underline underline-offset-2"
                            >
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                                WhatsApp {MARKETING_CONTACT.whatsappDisplay}
                            </a>
                            <a
                                href={MARKETING_CONTACT.emailHref}
                                className="inline-flex items-center gap-1 text-[#092957] hover:text-primary underline underline-offset-2"
                            >
                                <Mail className="h-3.5 w-3.5" />
                                {MARKETING_CONTACT.email}
                            </a>
                        </div>
                        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
                            <span className="h-px w-6 sm:w-8 bg-slate-200" />
                            SchMgtPortal Engine v2.0
                        </p>
                    </div>
                </div>
            </div>

            {/* Right side: Image */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src="/portalLogin_image.webp"
                    alt="Students walking on campus"
                    loading="eager"
                    decoding="async"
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
