"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { updateReportSheetInfo } from "@/app/actions/admin-academics";
import { Loader2, CheckCircle2, AlertCircle, Building2, Link as LinkIcon, Edit3 } from "lucide-react";
import Image from "next/image";

interface ReportSettingsProps {
    reportSchoolName?: string | null;
    address?: string | null;
    telephone?: string | null;
    email?: string | null;
    slogan?: string | null;
    nextTermDate?: string | null;
}

export function ReportSheetInfoSection({ settings, school }: { settings: ReportSettingsProps | null, school: { name: string, subdomain: string, logoUrl?: string | null } }) {
    const [isPending, startTransition] = useTransition();
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        
        setError(null);
        setSuccess(false);

        startTransition(async () => {
            const res = await updateReportSheetInfo(formData);
            if (res.error) setError(res.error);
            else setSuccess(true);
        });
    };

    return (
        <Card className="border-none shadow-none bg-transparent">
            <CardContent className="p-0">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {success && (
                        <div className="bg-emerald-50 text-emerald-600 p-4 rounded-xl flex items-center gap-3 border border-emerald-100">
                            <CheckCircle2 className="h-5 w-5 shrink-0" />
                            <p className="text-sm font-medium">Report Sheet Info updated successfully!</p>
                        </div>
                    )}
                    {error && (
                        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 border border-red-100">
                            <AlertCircle className="h-5 w-5 shrink-0" />
                            <p className="text-sm font-medium">{error}</p>
                        </div>
                    )}

                    <div className="grid lg:grid-cols-2 gap-6">
                        <div className="space-y-6">
                            {/* LOCKED FIELDS (Auto Fetched) */}
                            <div className="p-5 bg-slate-50 border border-slate-100 rounded-2xl space-y-4">
                                <h3 className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                                    <LinkIcon className="h-4 w-4 text-emerald-500" /> Auto-Fetched Information
                                </h3>
                                <p className="text-xs text-slate-500">These fields are inherited directly from your global Platform Settings and will render statically on Reports.</p>
                                
                                <div className="space-y-3">
                                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Institution Logo</Label>
                                    <div className="h-16 w-16 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center p-1.5 shadow-sm">
                                        {school.logoUrl ? (
                                            <div className="relative w-full h-full">
                                                <Image src={school.logoUrl} alt="Logo" fill className="object-contain" />
                                            </div>
                                        ) : (
                                            <Building2 className="h-6 w-6 text-slate-300" />
                                        )}
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-medium">Update via Platform Settings</p>
                                </div>

                                <div className="space-y-2 pt-2">
                                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Platform Website URL</Label>
                                    <Input value={`${school.subdomain}.schmgtportal.org`} disabled className="bg-white/50 border-slate-200 text-slate-500 cursor-not-allowed font-mono text-sm" />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-5">
                                <h3 className="font-semibold text-slate-800 text-lg flex items-center gap-2 border-b border-slate-100 pb-3">
                                    <Edit3 className="h-5 w-5 text-primary/70" /> Editable Print Details
                                </h3>
                                
                                <div className="space-y-2">
                                    <Label htmlFor="reportSchoolName" className="font-semibold text-slate-700">Report School Name Override</Label>
                                    <Input 
                                        id="reportSchoolName" 
                                        name="reportSchoolName" 
                                        defaultValue={settings?.reportSchoolName || school.name} 
                                        className="h-11 border-slate-200 focus-visible:ring-indigo-500" 
                                    />
                                    <p className="text-xs text-slate-500">Defaults to your registered name if left alone.</p>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="address" className="font-semibold text-slate-700">Physical Address</Label>
                                    <Input 
                                        id="address" 
                                        name="address" 
                                        defaultValue={settings?.address || ""} 
                                        className="h-11 border-slate-200 focus-visible:ring-indigo-500" 
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="telephone" className="font-semibold text-slate-700">Telephone</Label>
                                        <Input 
                                            id="telephone" 
                                            name="telephone" 
                                            defaultValue={settings?.telephone || ""} 
                                            className="h-11 border-slate-200" 
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="email" className="font-semibold text-slate-700">Email Address</Label>
                                        <Input 
                                            id="email" 
                                            name="email" 
                                            type="email"
                                            defaultValue={settings?.email || ""} 
                                            className="h-11 border-slate-200" 
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="slogan" className="font-semibold text-slate-700">Slogan / Motto</Label>
                                    <Input 
                                        id="slogan" 
                                        name="slogan" 
                                        defaultValue={settings?.slogan || ""} 
                                        className="h-11 border-slate-200" 
                                        placeholder="e.g. Knowledge is Power"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="nextTermDate" className="font-semibold text-slate-700">Next Term Resumption Date</Label>
                                    <Input 
                                        id="nextTermDate" 
                                        name="nextTermDate" 
                                        defaultValue={settings?.nextTermDate || ""} 
                                        className="h-11 border-slate-200"
                                        placeholder="e.g. 21st September, 2026"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end">
                                <Button type="submit" size="lg" disabled={isPending} className="bg-primary hover:bg-primary/90 font-semibold px-8 rounded-xl shadow-md shadow-primary/30">
                                    {isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                                    {isPending ? "Saving info..." : "Save Report Info"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
