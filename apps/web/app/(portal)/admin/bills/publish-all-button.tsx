"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Send, Loader2 } from "lucide-react";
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
                `Successfully published ${publishedCount} bills! ${
                    skippedCount > 0 ? `(Skipped ${skippedCount} empty templates)` : ""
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
                variant="secondary"
                className="h-10 rounded-xl font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shrink-0"
            >
                <Send className="h-4 w-4" /> Publish All Drafts
            </Button>

            <ConfirmModal
                isOpen={isOpen}
                onOpenChange={setIsOpen}
                onConfirm={handlePublishAll}
                title="Publish All Draft Templates?"
                description="Are you sure you want to publish all configured draft bills? This will instantly make them active and visible to all target parents in their portals."
                confirmText="Yes, Publish All"
                variant="success"
                isLoading={isLoading}
            />
        </>
    );
}
