"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    ShieldCheck,
    CheckCircle2,
    XCircle,
    Building2,
    Mail,
    Calendar,
    Loader2,
    AlertCircle,
    UserCheck,
    ShieldAlert
} from "lucide-react";
import { approveCoAdmin, rejectCoAdmin } from "@/app/actions/director";
import { useRouter } from "next/navigation";
import { PortalHeroHeader } from "@/components/portal-hero-header";

interface PendingAdmin {
    id: string;
    userId: string;
    name: string;
    email: string;
    roleTitle: string;
    campusId: string;
    campusName: string;
    createdAt: string;
}

interface ApprovalsClientProps {
    admins: PendingAdmin[];
}

export function ApprovalsClient({ admins }: ApprovalsClientProps) {
    const router = useRouter();
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);

    const handleApprove = async (adminProfileId: string) => {
        setProcessingId(adminProfileId);
        setActionType("approve");

        try {
            const res = await approveCoAdmin(adminProfileId);
            if (!res.success) {
                alert(res.error || "Failed to approve administrator");
                return;
            }
            router.refresh();
        } catch (err: any) {
            alert(err.message || "Failed to approve administrator");
        } finally {
            setProcessingId(null);
            setActionType(null);
        }
    };

    const handleReject = async (adminProfileId: string, name: string) => {
        const confirmed = window.confirm(
            `Are you sure you want to reject and delete the co-admin appointment for ${name}? This action cannot be undone.`
        );
        if (!confirmed) return;

        setProcessingId(adminProfileId);
        setActionType("reject");

        try {
            const res = await rejectCoAdmin(adminProfileId);
            if (!res.success) {
                alert(res.error || "Failed to reject administrator");
                return;
            }
            router.refresh();
        } catch (err: any) {
            alert(err.message || "Failed to reject administrator");
        } finally {
            setProcessingId(null);
            setActionType(null);
        }
    };

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            {/* Top Header */}
            <PortalHeroHeader
                badge="Executive Authorization"
                badgeIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                title="Co-Admin Approvals"
                subtitle="Review administrator accounts created by campus administrators before granting them active login access."
                metaPills={
                    <span className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                        Pending Verification: {admins.length}
                    </span>
                }
            />

            {/* Explanatory Policy Notice */}
            <div className="p-4 rounded-xl bg-muted/40 border border-border/60 text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    Security & Governance Policy
                </p>
                <p>
                    In a multi-campus institution, individual campus administrators can add auxiliary administrators (e.g. Vice Principals, Examination Officers, Bursars) for their specific campus. To preserve institutional integrity, each appointed account remains locked until you, as School Director, authorize it.
                </p>
            </div>

            {/* Approvals Table */}
            <Card className="rounded-2xl border-border/60 shadow-sm overflow-hidden">
                <CardHeader>
                    <CardTitle className="text-base font-bold text-foreground">
                        Pending Administrator Registrations
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                        Click Approve to activate login credentials or Reject to remove the appointment.
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="font-semibold text-xs">Administrator Name</TableHead>
                                <TableHead className="font-semibold text-xs">Assigned Campus</TableHead>
                                <TableHead className="font-semibold text-xs">Role Title</TableHead>
                                <TableHead className="font-semibold text-xs">Requested Date</TableHead>
                                <TableHead className="font-semibold text-xs text-right pr-6">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {admins.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center py-16">
                                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                                            <CheckCircle2 className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-bold text-foreground">
                                            All Administrator Accounts Verified
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                                            There are no pending co-admin authorization requests across any of your campuses.
                                        </p>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                admins.map((admin) => {
                                    const isProcessing = processingId === admin.id;

                                    return (
                                        <TableRow key={admin.id} className="hover:bg-muted/40 transition-colors">
                                            <TableCell>
                                                <div className="font-bold text-foreground text-sm">
                                                    {admin.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                                    <Mail className="w-3 h-3" />
                                                    {admin.email}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">
                                                        <Building2 className="w-3.5 h-3.5" />
                                                    </div>
                                                    <span className="text-sm font-semibold text-foreground">
                                                        {admin.campusName}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="text-xs font-medium bg-muted">
                                                    {admin.roleTitle}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                <div className="flex items-center gap-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {new Date(admin.createdAt).toLocaleDateString()}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right pr-6">
                                                <div className="inline-flex items-center gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        disabled={isProcessing}
                                                        onClick={() => handleReject(admin.id, admin.name)}
                                                        className="h-8 rounded-lg text-rose-600 hover:bg-rose-500/10 text-xs font-semibold"
                                                    >
                                                        {isProcessing && actionType === "reject" ? (
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                                                        ) : (
                                                            <XCircle className="w-3.5 h-3.5 mr-1" />
                                                        )}
                                                        Reject
                                                    </Button>

                                                    <Button
                                                        size="sm"
                                                        disabled={isProcessing}
                                                        onClick={() => handleApprove(admin.id)}
                                                        className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
                                                    >
                                                        {isProcessing && actionType === "approve" ? (
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                                                        ) : (
                                                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                                        )}
                                                        Approve
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}

