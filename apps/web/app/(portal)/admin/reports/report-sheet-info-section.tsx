"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
    updateReportSheetInfo,
    updateReportSettingToggle,
} from "@/app/actions/admin-academics";
import { Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";

interface ReportSettingsProps {
    reportSchoolName?: string | null;
    address?: string | null;
    telephone?: string | null;
    email?: string | null;
    slogan?: string | null;
    nextTermDate?: string | null;
    showRanking?: boolean;
    autoPublish?: boolean;
    principalComments?: boolean;
}

export function ReportSheetInfoSection({
    settings,
    school,
    onSettingChanged,
}: {
    settings: ReportSettingsProps | null;
    school: { name: string; subdomain: string; logoUrl?: string | null };
    onSettingChanged?: (
        field: "showRanking" | "autoPublish" | "principalComments",
        value: boolean
    ) => void;
}) {
    const [isPending, startTransition] = useTransition();

    const [reportSchoolName, setReportSchoolName] = useState(
        settings?.reportSchoolName || school.name
    );
    const [address, setAddress] = useState(settings?.address || "");
    const [telephone, setTelephone] = useState(settings?.telephone || "");
    const [email, setEmail] = useState(settings?.email || "");
    const [slogan, setSlogan] = useState(settings?.slogan || "");
    const [nextTermDate, setNextTermDate] = useState(
        settings?.nextTermDate || ""
    );

    const [showRanking, setShowRanking] = useState(
        settings?.showRanking ?? true
    );
    const [principalComments, setPrincipalComments] = useState(
        settings?.principalComments ?? true
    );
    const [autoPublish, setAutoPublish] = useState(
        settings?.autoPublish ?? false
    );

    const handleToggle = async (
        field: "showRanking" | "autoPublish" | "principalComments",
        val: boolean
    ) => {
        if (field === "showRanking") setShowRanking(val);
        if (field === "principalComments") setPrincipalComments(val);
        if (field === "autoPublish") setAutoPublish(val);

        const res = await updateReportSettingToggle(field, val);
        if (res.error) {
            toast.error(res.error);
            if (field === "showRanking") setShowRanking(!val);
            if (field === "principalComments") setPrincipalComments(!val);
            if (field === "autoPublish") setAutoPublish(!val);
        } else {
            toast.success("Report display policy updated.");
            onSettingChanged?.(field, val);
        }
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        startTransition(async () => {
            const res = await updateReportSheetInfo(formData);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success("Report sheet header details saved.");
            }
        });
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Inherited Branding, Live Header Preview & Display Policies */}
            <div className="lg:col-span-5 space-y-6">
                {/* Live Print Header Preview */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Report Header Preview
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                            A4 Top Masthead
                        </span>
                    </div>
                    <div className="p-5">
                        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 flex items-start gap-3.5">
                            <div className="h-14 w-14 rounded-lg border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                                {school.logoUrl ? (
                                    <div className="relative w-full h-full">
                                        <Image
                                            src={school.logoUrl}
                                            alt="School Logo"
                                            fill
                                            className="object-contain"
                                        />
                                    </div>
                                ) : (
                                    <span className="text-xs font-bold text-slate-400">
                                        LOGO
                                    </span>
                                )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-sm font-bold text-slate-900 uppercase leading-snug break-words">
                                    {reportSchoolName.trim() || school.name}
                                </p>
                                {slogan.trim() && (
                                    <p className="text-[11px] font-medium text-slate-600">
                                        &ldquo;{slogan.trim()}&rdquo;
                                    </p>
                                )}
                                <p className="text-[11px] text-slate-500 break-words">
                                    {address.trim() || "No campus address set"}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    {[telephone.trim(), email.trim()]
                                        .filter(Boolean)
                                        .join(" · ") || "No contact phone or email set"}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="text-slate-500">
                                Portal Subdomain:{" "}
                                <strong className="font-mono text-slate-800">
                                    {school.subdomain}.schmgtportal.org
                                </strong>
                            </span>
                            <Link
                                href="/admin/settings"
                                className="font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-2"
                            >
                                Change Logo →
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Display Policies */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Report Card Display Policies
                        </h3>
                    </div>
                    <div className="divide-y divide-slate-100">
                        <div className="p-4 flex items-center justify-between gap-4">
                            <div>
                                <p className="text-xs font-bold text-slate-900">
                                    Display Class Position / Rank
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Show ordinal class rank (1st, 2nd, 3rd) on student report sheets.
                                </p>
                            </div>
                            <Switch
                                checked={showRanking}
                                onCheckedChange={(v: boolean) =>
                                    handleToggle("showRanking", v)
                                }
                            />
                        </div>

                        <div className="p-4 flex items-center justify-between gap-4">
                            <div>
                                <p className="text-xs font-bold text-slate-900">
                                    Include Management Remarks Block
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Print Principal / Head Teacher comments and signatures on report cards.
                                </p>
                            </div>
                            <Switch
                                checked={principalComments}
                                onCheckedChange={(v: boolean) =>
                                    handleToggle("principalComments", v)
                                }
                            />
                        </div>

                        <div className="p-4 flex items-center justify-between gap-4">
                            <div>
                                <p className="text-xs font-bold text-slate-900">
                                    Auto-Publish Upon Score Approval
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Make report sheets visible to students and parents automatically when finalized.
                                </p>
                            </div>
                            <Switch
                                checked={autoPublish}
                                onCheckedChange={(v: boolean) =>
                                    handleToggle("autoPublish", v)
                                }
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Column: Editable Print Metadata Form */}
            <form
                onSubmit={handleSubmit}
                className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
                <div className="px-6 py-4 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">
                        Editable Report Sheet Masthead &amp; Term Metadata
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Customize the school title, address, contact lines, motto, and resumption date printed on exported PDF report sheets and school bills.
                    </p>
                </div>

                <div className="p-6 space-y-5">
                    <div>
                        <label
                            htmlFor="reportSchoolName"
                            className="text-xs font-semibold text-slate-700 mb-1.5 block"
                        >
                            Printed Institution Name Override
                        </label>
                        <Input
                            id="reportSchoolName"
                            name="reportSchoolName"
                            value={reportSchoolName}
                            onChange={(e) =>
                                setReportSchoolName(e.target.value)
                            }
                            placeholder={school.name}
                            className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                            Defaults to your registered school name ({school.name}) if left unchanged.
                        </p>
                    </div>

                    <div>
                        <label
                            htmlFor="slogan"
                            className="text-xs font-semibold text-slate-700 mb-1.5 block"
                        >
                            School Motto / Slogan
                        </label>
                        <Input
                            id="slogan"
                            name="slogan"
                            value={slogan}
                            onChange={(e) => setSlogan(e.target.value)}
                            placeholder="e.g. Excellence, Discipline and Service"
                            className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="address"
                            className="text-xs font-semibold text-slate-700 mb-1.5 block"
                        >
                            Physical Campus Address
                        </label>
                        <Input
                            id="address"
                            name="address"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="e.g. Plot 14 Academic Avenue, Ikeja, Lagos"
                            className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label
                                htmlFor="telephone"
                                className="text-xs font-semibold text-slate-700 mb-1.5 block"
                            >
                                Official Telephone
                            </label>
                            <Input
                                id="telephone"
                                name="telephone"
                                value={telephone}
                                onChange={(e) => setTelephone(e.target.value)}
                                placeholder="e.g. +234 800 000 0000"
                                className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="email"
                                className="text-xs font-semibold text-slate-700 mb-1.5 block"
                            >
                                Official Contact Email
                            </label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="e.g. info@schoolname.edu.ng"
                                className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                            />
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="nextTermDate"
                            className="text-xs font-semibold text-slate-700 mb-1.5 block"
                        >
                            Next Term Resumption Date
                        </label>
                        <Input
                            id="nextTermDate"
                            name="nextTermDate"
                            value={nextTermDate}
                            onChange={(e) => setNextTermDate(e.target.value)}
                            placeholder="e.g. Monday, 14th September 2026"
                            className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                            Printed in the footer summary block of every student terminal report card.
                        </p>
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
                    <Button
                        type="submit"
                        disabled={isPending}
                        className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                        {isPending && (
                            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                        )}
                        {isPending ? "Saving Metadata..." : "Save Report Sheet Info"}
                    </Button>
                </div>
            </form>
        </div>
    );
}
