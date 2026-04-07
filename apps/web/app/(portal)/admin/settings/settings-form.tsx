"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSchoolName } from "@/app/actions/admin";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";

export function SettingsForm({ school }: { school: { name: string; subdomain: string } }) {
    const [isPending, startTransition] = useTransition();
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        setSuccess(false);
        setError(null);
        startTransition(async () => {
            const res = await updateSchoolName(formData);
            if (res?.error) setError(res.error);
            else setSuccess(true);
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {success && (
                <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl animate-in fade-in">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="font-semibold text-sm">School profile updated successfully.</span>
                </div>
            )}
            {error && (
                <div className="flex items-center gap-3 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl animate-in fade-in">
                    <AlertCircle className="h-4 w-4" />
                    <span className="font-semibold text-sm">{error}</span>
                </div>
            )}

            <div className="grid sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <Label htmlFor="schoolName" className="font-semibold text-slate-700">Official School Name</Label>
                    <Input 
                        id="schoolName" 
                        name="schoolName" 
                        defaultValue={school.name} 
                        required
                        minLength={3}
                        className="h-11 bg-white border-slate-200 focus-visible:ring-primary" 
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="subdomain" className="font-semibold text-slate-700">Portal Subdomain</Label>
                    <div className="flex">
                        <div className="flex items-center justify-center px-4 border border-r-0 border-slate-200 bg-slate-100 rounded-l-md text-slate-500 font-medium text-sm">
                            https://
                        </div>
                        <Input 
                            id="subdomain" 
                            disabled 
                            defaultValue={school.subdomain} 
                            className="h-11 rounded-l-none rounded-r-none bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed" 
                        />
                        <div className="flex items-center justify-center px-4 border border-l-0 border-slate-200 bg-slate-100 rounded-r-md text-slate-500 font-medium text-sm">
                            .myeduportal.org
                        </div>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium mt-1">Subdomains cannot be changed once registered.</p>
                </div>
            </div>
            
            <div className="pt-4 border-t border-slate-100 flex justify-end">
                <Button type="submit" disabled={isPending} className="font-bold px-8">
                    {isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</> : "Save Profile Changes"}
                </Button>
            </div>
        </form>
    );
}
