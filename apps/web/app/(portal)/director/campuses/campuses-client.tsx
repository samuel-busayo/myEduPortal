"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Building2,
    Users,
    GraduationCap,
    BookOpen,
    Shield,
    CheckCircle2,
    AlertCircle,
    Power,
    Loader2,
    Sparkles,
    Calendar,
    Mail
} from "lucide-react";
import { AddCampusDialog } from "./add-campus-dialog";
import { toggleCampusStatus } from "@/app/actions/director";
import { useRouter } from "next/navigation";

interface CampusData {
    id: string;
    name: string;
    campusName: string;
    status: string;
    createdAt: string;
    studentCount: number;
    teacherCount: number;
    classesCount: number;
    admins: {
        id: string;
        name: string;
        email: string;
        roleTitle: string;
        isApproved: boolean;
    }[];
}

interface CampusesClientProps {
    maxCampuses: number;
    campuses: CampusData[];
}

export function CampusesClient({ maxCampuses, campuses }: CampusesClientProps) {
    const router = useRouter();
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const quotaReached = campuses.length >= maxCampuses;

    const handleToggleStatus = async (campusId: string, currentStatus: string) => {
        const action = currentStatus === "ACTIVE" ? "deactivate" : "activate";
        const confirmed = window.confirm(
            `Are you sure you want to ${action} this campus? ${
                action === "deactivate"
                    ? "Members of this campus will be temporarily prevented from accessing their portal."
                    : "Members will regain immediate portal access."
            }`
        );
        if (!confirmed) return;

        setTogglingId(campusId);
        try {
            await toggleCampusStatus(campusId);
            router.refresh();
        } catch (err: any) {
            alert(err.message || "Failed to update campus status");
        } finally {
            setTogglingId(null);
        }
    };

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            {/* Top Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/60">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                        Campus Management
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Provision, monitor, and manage autonomous campuses under your institution.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-muted border border-border/60 text-muted-foreground">
                        Allocation: <span className="text-foreground font-bold">{campuses.length}</span> / {maxCampuses} Campuses
                    </div>
                    <AddCampusDialog
                        quotaReached={quotaReached}
                        maxCampuses={maxCampuses}
                        currentCount={campuses.length}
                    />
                </div>
            </div>

            {/* Quota reached alert */}
            {quotaReached && (
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-800 dark:text-blue-300 text-xs flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>
                            You have reached your maximum campus allocation of <strong>{maxCampuses} campuses</strong>. To expand your portfolio, contact SuperAdmin for a quota increase.
                        </span>
                    </div>
                </div>
            )}

            {/* Architecture Tip Banner */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-primary/5 via-primary/10 to-transparent border border-primary/20 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" />
                </div>
                <div className="text-xs space-y-1">
                    <p className="font-bold text-foreground">
                        Multi-Campus Architecture Tip: Primary & Secondary Onboarding
                    </p>
                    <p className="text-muted-foreground leading-relaxed">
                        For schools operating both <strong>Primary and Secondary</strong> sections under one umbrella brand, configure one campus as <em>Primary Section</em> and another as <em>Secondary Section</em>. This isolates classes, grading systems, report cards, and CBT questions cleanly while keeping billing and executive analytics unified.
                    </p>
                </div>
            </div>

            {/* Campus Cards Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {campuses.map((campus) => {
                    const isActive = campus.status === "ACTIVE";
                    const isToggling = togglingId === campus.id;
                    const primaryAdmin = campus.admins[0] || null;

                    return (
                        <Card 
                            key={campus.id} 
                            className={`rounded-2xl border transition-all duration-200 shadow-sm ${
                                isActive ? "border-border/60 hover:border-primary/40" : "border-border/40 bg-muted/20 opacity-80"
                            }`}
                        >
                            <CardHeader className="flex flex-row items-start justify-between pb-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-base shrink-0">
                                        <Building2 className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-lg font-bold text-foreground">
                                                {campus.campusName}
                                            </CardTitle>
                                            <Badge
                                                variant="outline"
                                                className={`text-[11px] font-semibold ${
                                                    isActive
                                                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                                        : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                                                }`}
                                            >
                                                {campus.status}
                                            </Badge>
                                        </div>
                                        <CardDescription className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5" />
                                            Established {new Date(campus.createdAt).toLocaleDateString()}
                                        </CardDescription>
                                    </div>
                                </div>

                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={isToggling}
                                    onClick={() => handleToggleStatus(campus.id, campus.status)}
                                    className={`rounded-xl text-xs h-8 ${
                                        isActive ? "text-rose-600 hover:bg-rose-500/10" : "text-emerald-600 hover:bg-emerald-500/10"
                                    }`}
                                >
                                    {isToggling ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                                    ) : (
                                        <Power className="w-3.5 h-3.5 mr-1" />
                                    )}
                                    {isActive ? "Deactivate" : "Activate"}
                                </Button>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                {/* Stats Strip */}
                                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-muted/50 border border-border/40 text-center">
                                    <div>
                                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Students
                                        </p>
                                        <p className="text-lg font-extrabold text-foreground mt-0.5">
                                            {campus.studentCount.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Teachers
                                        </p>
                                        <p className="text-lg font-extrabold text-foreground mt-0.5">
                                            {campus.teacherCount.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Classes
                                        </p>
                                        <p className="text-lg font-extrabold text-foreground mt-0.5">
                                            {campus.classesCount.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                {/* Administrator Info */}
                                <div className="p-3.5 rounded-xl border border-border/50 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                            <Shield className="w-3.5 h-3.5 text-primary" />
                                            Campus Administrator
                                        </span>
                                        {primaryAdmin && (
                                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                                                {primaryAdmin.roleTitle}
                                            </span>
                                        )}
                                    </div>

                                    {primaryAdmin ? (
                                        <div className="text-xs space-y-0.5">
                                            <p className="font-semibold text-foreground">
                                                {primaryAdmin.name}
                                            </p>
                                            <p className="text-muted-foreground flex items-center gap-1">
                                                <Mail className="w-3 h-3" />
                                                {primaryAdmin.email}
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground italic">
                                            No administrator appointed yet.
                                        </p>
                                    )}

                                    {campus.admins.length > 1 && (
                                        <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
                                            <span>Additional Co-Admins: {campus.admins.length - 1}</span>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
