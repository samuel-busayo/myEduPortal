"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSchoolName, uploadSchoolLogo } from "@/app/actions/admin";
import { CheckCircle2, Loader2, AlertCircle, UploadCloud, Trash2, Building2 } from "lucide-react";

export function SettingsForm({ school }: { school: { name: string; subdomain: string; logoUrl?: string | null } }) {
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

    const [isUploadingLogo, setIsUploadingLogo] = useState(false);
    const [currentLogo, setCurrentLogo] = useState(school.logoUrl);

    const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;
        const file = e.target.files[0];
        
        setIsUploadingLogo(true);
        setError(null);
        const res = await uploadSchoolLogo(file);
        
        if (res.error) {
            setError(res.error);
        } else if (res.url) {
            setCurrentLogo(res.url);
        }
        setIsUploadingLogo(false);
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

            <div className="mb-6 space-y-3">
                <Label className="font-semibold text-slate-700">Institution Logo</Label>
                <div className="flex items-center gap-6">
                    <div className="h-20 w-20 rounded-2xl border-2 border-slate-100 bg-white overflow-hidden flex items-center justify-center p-2 shadow-sm shrink-0">
                        {currentLogo ? (
                            <div className="relative w-full h-full">
                                <Image src={currentLogo} alt="School Logo" fill className="object-contain" />
                            </div>
                        ) : (
                            <Building2 className="h-8 w-8 text-slate-300" />
                        )}
                    </div>
                    <div className="flex-1 space-y-2">
                        <div className="relative inline-block">
                            <input 
                                type="file" 
                                accept="image/png, image/jpeg" 
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                                onChange={handleLogoUpload}
                                disabled={isUploadingLogo || isPending}
                            />
                            <Button type="button" variant="outline" className="font-bold relative pointer-events-none" disabled={isUploadingLogo || isPending}>
                                {isUploadingLogo ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UploadCloud className="h-4 w-4 mr-2" />}
                                {isUploadingLogo ? "Uploading..." : "Upload New Logo"}
                            </Button>
                        </div>
                        <p className="text-[11px] font-medium text-slate-400">Supported formats: PNG, JPG (Max 2MB). Ideal proportion: 1:1.</p>
                    </div>
                </div>
            </div>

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
