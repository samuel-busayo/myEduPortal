"use client";

import { useEffect } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ShieldAlert, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RevokedAccessPanel({
    code,
    message,
}: {
    code: "ACCOUNT_TERMINATED" | "ACCOUNT_SUSPENDED" | "SESSION_REVOKED";
    message: string;
}) {
    useEffect(() => {
        void signOut({ redirect: false }).catch(() => {});
    }, []);

    const heading =
        code === "ACCOUNT_TERMINATED"
            ? "Portal Access Revoked"
            : code === "ACCOUNT_SUSPENDED"
              ? "Account Suspended"
              : "Session Signed Out";

    return (
        <div className="flex h-screen w-full items-center justify-center bg-slate-50 p-4">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-300">
                <div className="h-20 w-20 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner ring-1 ring-rose-100">
                    <ShieldAlert className="h-10 w-10" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">{heading}</h1>
                <p className="text-sm text-slate-600 font-medium leading-relaxed">{message}</p>
                <p className="text-xs text-slate-400">
                    Your browser session has been cleared automatically. Please contact your school administration if you require assistance.
                </p>
                <div className="pt-4">
                    <Button asChild className="w-full font-bold h-11 rounded-xl gap-2">
                        <Link href="/login?accessRevoked=1">
                            <LogIn className="h-4 w-4" />
                            Return to Sign In
                        </Link>
                    </Button>
                </div>
            </div>
        </div>
    );
}

