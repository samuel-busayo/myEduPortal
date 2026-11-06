"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { publishAllSchoolBills } from "@/app/actions/billing";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ui/confirm-modal";

interface PublishAllButtonProps {
    draftsCount: number;
}

export function PublishAllButton({ draftsCount }: PublishAllButtonProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handlePublishAll = async () => {
        setIsLoading(true);
        const res = await publishAllSchoolBills();
        setIsLoading(false);
        setIsOpen(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            const publishedCount = res.publishedCount ?? 0;
            const skippedCount = res.skippedCount ?? 0;
            toast.success(
                `Published ${publishedCount} bill schedule(s).${
                    skippedCount > 0
                        ? ` (${skippedCount} empty draft template(s) skipped.)`
                        : ""
                }`
            );
            router.refresh();
        }
    };

    if (draftsCount === 0) return null;

    return (
        <>
            <Button
                onClick={() => setIsOpen(true)}
                disabled={isLoading}
                className="h-9 px-4 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shrink-0"
            >
                {isLoading && (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                Publish Ready Drafts ({draftsCount})
            </Button>

            <ConfirmModal
                isOpen={isOpen}
                onOpenChange={setIsOpen}
                onConfirm={handlePublishAll}
                title="Publish All Configured Draft Bills?"
                description="All draft fee schedules containing at least one line item will become active and immediately visible to parents in their portals. Empty draft templates without fee items will remain in Drafts."
                confirmText="Publish Ready Drafts"
                variant="success"
                isLoading={isLoading}
            />
        </>
    );
}
