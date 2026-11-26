import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock } from "lucide-react";
import { LoginClientForm } from "@/app/login/client-form";

export default function ControlLoginPage() {
    return (
        <div className="min-h-screen w-full bg-slate-950 relative overflow-hidden flex items-center justify-center p-4">
            {/* Subtle Ambient Executive Backdrop */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.14),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.12),_transparent_50%)]"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:40px_40px]"
            />

            <div className="relative z-10 w-full max-w-[440px]">
                {/* Top Back Link */}
                <div className="mb-4 flex items-center justify-between px-1">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to SchMgtPortal
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Gateway Ready
                    </span>
                </div>

                {/* Main Auth Card */}
                <div className="bg-white rounded-3xl shadow-2xl shadow-black/40 border border-slate-200/80 overflow-hidden">
                    {/* Scoped Slate Theme Variables matching Control Room */}
                    <style
                        dangerouslySetInnerHTML={{
                            __html: `
                                :root {
                                    --primary: 222 47% 11%;
                                    --ring: 222 47% 11%;
                                    --secondary: 47 100% 60%;
                                }
                            `,
                        }}
                    />

                    <div className="h-1.5 w-full bg-gradient-to-r from-slate-900 via-indigo-700 to-emerald-500" />

                    <div className="p-7 sm:p-10">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div className="h-16 w-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center p-2 shadow-xs mb-4">
                                <Image
                                    src="/schmgt_logo.png"
                                    alt="SchMgtPortal Logo"
                                    width={48}
                                    height={48}
                                    priority
                                    className="h-11 w-auto object-contain"
                                />
                            </div>
                            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                                System Control Room
                            </h1>
                            <p className="mt-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-[0.18em]">
                                Super Admin SaaS Gateway
                            </p>
                        </div>

                        <LoginClientForm isControlRoom={true} />

                        <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                            <span className="inline-flex items-center gap-1.5 text-slate-500">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                Role-Verified Session
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-400 uppercase tracking-wider text-[10px]">
                                <Lock className="h-3 w-3" />
                                Restricted
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
