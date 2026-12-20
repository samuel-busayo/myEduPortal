"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Loader2, Building2 } from "lucide-react";

const REMEMBERED_LOGIN_PREFIX = "schmgt_remembered_login_";

interface LoginClientFormProps {
    isControlRoom?: boolean;
    subdomain?: string;
    campuses?: Array<{ id: string; name: string; campusName: string | null }>;
    fixedCampusId?: string;
}

export function LoginClientForm({
    isControlRoom = false,
    subdomain = "",
    campuses = [],
    fixedCampusId,
}: LoginClientFormProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedCampusId, setSelectedCampusId] = useState<string>(fixedCampusId || "");
    const [identifier, setIdentifier] = useState<string>("");
    const [rememberMe, setRememberMe] = useState<boolean>(true);
    const [requires2FA, setRequires2FA] = useState<boolean>(false);
    const [totpCode, setTotpCode] = useState<string>("");
    const [infoMsg, setInfoMsg] = useState<string | null>(null);
    const router = useRouter();

    const hasMultipleCampuses = campuses && campuses.length > 1;
    const storageKey = `${REMEMBERED_LOGIN_PREFIX}${subdomain || "root"}`;

    useEffect(() => {
        if (isControlRoom || typeof window === "undefined") return;
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed?.identifier && typeof parsed.identifier === "string") {
                setIdentifier(parsed.identifier);
                setRememberMe(true);
            }
            if (
                !fixedCampusId &&
                parsed?.campusId &&
                typeof parsed.campusId === "string" &&
                campuses.some((c) => c.id === parsed.campusId)
            ) {
                setSelectedCampusId(parsed.campusId);
            }
        } catch {
            // Ignore malformed storage entries
        }
    }, [isControlRoom, storageKey, fixedCampusId, campuses]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const email = ((formData.get("email") as string) || identifier).trim();
        const password = formData.get("password") as string;
        const campusId = (formData.get("campusId") as string) || selectedCampusId || fixedCampusId || "";
        const twoFactorCode = ((formData.get("totpCode") as string) || totpCode || "").trim();

        try {
            const res = await signIn("credentials", {
                redirect: false,
                email,
                password,
                subdomain,
                campusId,
                controlRoomOnly: isControlRoom ? "true" : "",
                totpCode: twoFactorCode,
            });

            if (res?.error) {
                if (res.error.includes("TWO_FACTOR_REQUIRED")) {
                    setRequires2FA(true);
                    setError(null);
                    setInfoMsg(
                        "Two-factor authentication is enabled. Enter your 6-digit authenticator or recovery code."
                    );
                } else if (
                    res.error.includes("pending approval") ||
                    res.error.includes("select your campus") ||
                    res.error.includes("authenticator or backup")
                ) {
                    setError(res.error);
                } else {
                    setError(
                        isControlRoom
                            ? "Invalid email or password, or account lacks Control Room access"
                            : "Invalid credentials or unauthorized campus access"
                    );
                }
                setIsLoading(false);
            } else {
                if (!isControlRoom && typeof window !== "undefined") {
                    try {
                        if (rememberMe && email) {
                            window.localStorage.setItem(
                                storageKey,
                                JSON.stringify({
                                    identifier: email,
                                    campusId: campusId || "",
                                    savedAt: Date.now(),
                                })
                            );
                        } else {
                            window.localStorage.removeItem(storageKey);
                        }
                    } catch {
                        // Ignore storage quota errors
                    }
                }

                // Fast-path Control Room login directly to dashboard without extra round-trip
                if (isControlRoom) {
                    router.replace("/dashboard");
                    return;
                }

                // Resolve role dashboard directly to skip intermediate /login/callback hop
                try {
                    const targetRes = await fetch("/api/auth/redirect-target", { cache: "no-store" });
                    if (targetRes.ok) {
                        const data = await targetRes.json();
                        if (data?.targetPath) {
                            router.replace(data.targetPath);
                            return;
                        }
                    }
                } catch {
                    // Fall back to callback route if direct resolution fails
                }
                router.replace("/login/callback");
            }
        } catch (err: any) {
            setError(err.message || "An unexpected error occurred");
            setIsLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="mt-2.5 sm:mt-3 space-y-3">
            {infoMsg && (
                <div className="p-2 sm:p-2.5 text-[11px] sm:text-[12px] font-semibold bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
                    {infoMsg}
                </div>
            )}
            {error && (
                <div className="p-2 sm:p-2.5 text-[11px] sm:text-[12px] font-semibold bg-rose-50 text-rose-600 rounded-xl border border-rose-100 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                    <span>{error}</span>
                </div>
            )}
            <div className="space-y-2.5">
                {/* Multi-campus dropdown: only rendered if institution has multiple active campuses */}
                {hasMultipleCampuses && (
                    <div className="space-y-1 animate-in fade-in duration-300">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="campusId" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5" />
                                Select Campus
                            </Label>
                            <span className="text-[10px] text-slate-400 font-medium">Directors may skip</span>
                        </div>
                        <select
                            id="campusId"
                            name="campusId"
                            value={selectedCampusId}
                            onChange={(e) => setSelectedCampusId(e.target.value)}
                            disabled={isLoading}
                            className="w-full h-9 sm:h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium text-slate-900 outline-none cursor-pointer"
                        >
                            <option value="">School Director</option>
                            {campuses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.campusName?.trim() || c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="space-y-1">
                    <Label htmlFor="email" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary">
                        {isControlRoom ? "Email" : "Email or Admission Number"}
                    </Label>
                    <Input
                        id="email"
                        name="email"
                        type={isControlRoom ? "email" : "text"}
                        autoComplete={isControlRoom ? "email" : "username"}
                        autoFocus={isControlRoom}
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        required
                        placeholder={isControlRoom ? "admin@schmgtportal.com" : "name@school.com"}
                        className="h-9 sm:h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                        disabled={isLoading}
                    />
                </div>
                <div className="space-y-1">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary">Password</Label>
                    </div>
                    <PasswordInput
                        id="password"
                        name="password"
                        autoComplete="current-password"
                        required
                        className="h-9 sm:h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white transition-all text-sm font-medium"
                        disabled={isLoading}
                    />
                    <div className={`flex items-center ${isControlRoom ? "justify-end" : "justify-between"} pt-0.5`}>
                        {!isControlRoom && (
                            <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => {
                                        const checked = e.target.checked;
                                        setRememberMe(checked);
                                        if (!checked && typeof window !== "undefined") {
                                            try {
                                                window.localStorage.removeItem(storageKey);
                                            } catch {
                                                // ignore storage cleanup errors
                                            }
                                        }
                                    }}
                                    disabled={isLoading}
                                    className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                                />
                                <span>Remember me</span>
                            </label>
                        )}
                        <Link href="/forgot-password" className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary hover:text-secondary transition-colors">Forgot Password?</Link>
                    </div>
                </div>
                {requires2FA && (
                    <div className="space-y-1 animate-in fade-in duration-300">
                        <Label
                            htmlFor="totpCode"
                            className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary"
                        >
                            Authenticator / Backup Code
                        </Label>
                        <Input
                            id="totpCode"
                            name="totpCode"
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value)}
                            placeholder="123456 or A1B2C-D3E4F"
                            autoFocus
                            required
                            disabled={isLoading}
                            className="h-9 sm:h-10 bg-slate-50 border-primary/40 rounded-xl focus:bg-white font-mono font-bold tracking-widest text-sm"
                        />
                    </div>
                )}
            </div>
            <Button type="submit" disabled={isLoading} className="w-full h-9 sm:h-10 flex items-center justify-center text-[11px] sm:text-[12px] font-bold uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98]">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Sign In"}
            </Button>
        </form>
    );
}

