import Link from "next/link";
import { LoginClientForm } from "@/app/login/client-form"; // Reuse the standard login form!
import { ShieldCheck, ShieldAlert } from "lucide-react";

export default function ControlLoginPage() {
    return (
        <div className="h-[100dvh] w-full bg-white overflow-hidden flex items-center justify-center px-4">
            {/* Login Container */}
            <div className="relative z-20 w-full max-w-[420px] max-h-[85dvh] overflow-y-auto px-4 sm:px-8 py-4">
                <div className="flex flex-col items-center group mb-3">
                    <img src="/schmgt_logo.png" alt="SchMgtPortal Logo" className="h-12 w-auto object-contain mb-2.5 transform group-hover:scale-105 transition-transform duration-300" />
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
                        Control Room
                    </h1>
                    <p className="mt-1 text-xs font-bold text-primary uppercase tracking-widest text-center">
                        SaaS Administration Gateway
                    </p>
                </div>

                <div className="w-full">
                    {/* The same auth bridge logic guarantees role-based routing */}
                    <LoginClientForm isControlRoom={true} />
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-emerald-600" />
                    <p className="text-[10px] font-bold text-primary uppercase tracking-[0.2em]">
                        Restricted Access Area
                    </p>
                </div>
            </div>
        </div>
    );
}
