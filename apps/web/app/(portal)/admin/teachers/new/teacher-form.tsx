"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addTeacher } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";

export function TeacherRegistrationForm() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setSuccess(false);

        const formData = new FormData(e.currentTarget);
        
        try {
            const res = await addTeacher(formData);
            
            if (res?.error) {
                setError(res.error);
            } else if (res?.success) {
                setSuccess(true);
                setTimeout(() => {
                    router.push("/admin/teachers");
                }, 1500);
            }
        } catch (err: any) {
            setError("A critical error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    if (success) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-500">
                <div className="h-20 w-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
                    <CheckCircle2 className="h-10 w-10" />
                </div>
                <h2 className="text-3xl font-extrabold text-slate-900 mb-2">Teacher Onboarded Successfully!</h2>
                <p className="text-slate-500 max-w-md">The teacher account has been securely created. They can now log in securely. Taking you back to the directory...</p>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-center gap-3 animate-in fade-in">
                    <AlertCircle className="h-5 w-5" />
                    <span className="font-semibold">{error}</span>
                </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="name" className="text-slate-700 font-semibold">Full Name (e.g. Mr. Smith)</Label>
                    <Input id="name" name="name" required placeholder="e.g. Mr. Johnathan Smith" className="h-11 bg-slate-50 border-slate-200 focus-visible:ring-primary" />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-700 font-semibold">Staff Email (Login ID)</Label>
                    <Input id="email" name="email" type="email" required placeholder="smith.j@school.com" className="h-11 bg-slate-50 border-slate-200 focus-visible:ring-primary" />
                </div>
            </div>

            <div className="bg-slate-50/50 p-4 border border-slate-100 rounded-xl mt-6">
                <p className="text-sm font-medium text-slate-500 italic">
                    <span className="font-bold text-slate-700 not-italic border-b border-slate-300">Note:</span> A default password (<code className="bg-slate-200 px-1 rounded mx-1">teacherpassword123</code>) will be initially assigned. You can assign classes to this teacher immediately from their profile settings later.
                </p>
            </div>

            <div className="flex border-t border-slate-200 pt-6 mt-6 justify-end">
                <Button type="button" variant="ghost" className="mr-3 font-semibold text-slate-600 hover:text-slate-900" asChild>
                    <Link href="/admin/teachers">Cancel</Link>
                </Button>
                <Button type="submit" disabled={loading} className="bg-primary text-white hover:bg-primary/95 shadow-md px-8 h-11 font-bold">
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Complete Onboarding"}
                </Button>
            </div>
        </form>
    );
}
