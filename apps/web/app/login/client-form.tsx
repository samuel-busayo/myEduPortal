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

export function LoginClientForm() {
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
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            {error && (
                <div className="p-3 text-sm bg-red-50 text-red-600 rounded-md border border-red-100 animate-in fade-in slide-in-from-top-1">
                    {error}
                </div>
            )}
            <div className="space-y-5">
                <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-700">Email or Admission Number</Label>
                    <Input id="email" name="email" type="text" required placeholder="admin@myeduportal.app or BAM/2026/001" className="h-12 bg-slate-50 border-slate-200" disabled={isLoading} />
                </div>
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password" className="text-slate-700">Password</Label>
                    </div>
                    <PasswordInput id="password" name="password" required className="h-12 bg-slate-50 border-slate-200" disabled={isLoading} />
                    <div className="flex justify-end pt-1">
                        <Link href="#" className="text-sm font-medium text-primary hover:underline">Forgot Password?</Link>
                    </div>
                </div>
            </div>
            <Button type="submit" disabled={isLoading} className="w-full h-12 flex items-center justify-center text-base font-semibold bg-primary hover:bg-primary/90 text-white shadow-md hover:shadow-lg transition-all">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Login"}
            </Button>
        </form>
    );
}
