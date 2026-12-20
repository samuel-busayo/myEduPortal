import React from "react";
import { findOrphanedStoredAssetIds } from "@/lib/control-room-diagnostics";
import { prisma } from "@/lib/db";
import { StorageClient } from "./storage-client";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Storage & Quotas | Control Room",
};

export default async function ControlRoomStoragePage() {
    const [
        schools,
        assetGroups,
        eNoteCounts,
        passportRows,
        signatureCounts,
        inlineAnswerCounts,
        orphanScan,
    ] = await Promise.all([
        prisma.school.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                campusName: true,
                logoUrl: true,
            },
        }),
        prisma.storedAsset.groupBy({
            by: ["schoolId"],
            _sum: { size: true },
            _count: { id: true },
        }),
        prisma.eNote.groupBy({
            by: ["schoolId"],
            _count: { id: true },
        }),
        prisma.studentProfile.findMany({
            where: { passportPhoto: { not: null } },
            select: { schoolId: true, passportPhoto: true },
        }),
        prisma.commentCategory.groupBy({
            by: ["schoolId"],
            where: { signatureUrl: { not: null } },
            _count: { id: true },
        }),
        prisma.examAnswer.groupBy({
            by: ["schoolId"],
            where: { fileUploadUrl: { startsWith: "data:" } },
            _count: { id: true },
        }),
        findOrphanedStoredAssetIds(),
    ]);

    const assetMap = new Map<string, { bytes: number; count: number }>();
    let unscopedBytes = 0;
    let unscopedCount = 0;

    for (const row of assetGroups) {
        const bytes = Number(row._sum.size || 0);
        const count = Number(row._count.id || 0);
        if (!row.schoolId) {
            unscopedBytes += bytes;
            unscopedCount += count;
        } else {
            assetMap.set(row.schoolId, { bytes, count });
        }
    }

    const eNoteMap = new Map<string, number>();
    for (const row of eNoteCounts) {
        eNoteMap.set(row.schoolId, Number(row._count.id || 0));
    }

    const passportMap = new Map<
        string,
        { total: number; supabase: number; dbAsset: number; inlineBase64: number }
    >();
    for (const st of passportRows) {
        const url = String(st.passportPhoto || "");
        const entry = passportMap.get(st.schoolId) ?? {
            total: 0,
            supabase: 0,
            dbAsset: 0,
            inlineBase64: 0,
        };
        entry.total += 1;
        if (url.startsWith("storage://") || url.includes("supabase.co")) {
            entry.supabase += 1;
        } else if (url.startsWith("data:")) {
            entry.inlineBase64 += 1;
        } else {
            entry.dbAsset += 1;
        }
        passportMap.set(st.schoolId, entry);
    }

    const sigMap = new Map<string, number>();
    for (const row of signatureCounts) {
        sigMap.set(row.schoolId, Number(row._count.id || 0));
    }

    const legacyInlineMap = new Map<string, number>();
    for (const row of inlineAnswerCounts) {
        legacyInlineMap.set(row.schoolId, Number(row._count.id || 0));
    }

    const rows = schools
        .map((s) => {
            const assets = assetMap.get(s.id) ?? { bytes: 0, count: 0 };
            const passports = passportMap.get(s.id) ?? {
                total: 0,
                supabase: 0,
                dbAsset: 0,
                inlineBase64: 0,
            };
            const logoProvider = !s.logoUrl
                ? "None"
                : s.logoUrl.includes("blob.vercel-storage.com")
                  ? "Vercel Blob"
                  : s.logoUrl.startsWith("/api/assets/")
                    ? "DB StoredAsset"
                    : "Other";

            return {
                schoolId: s.id,
                name: s.name,
                subdomain: s.subdomain,
                campusName: s.campusName,
                storedAssetBytes: assets.bytes,
                storedAssetCount: assets.count,
                eNoteCount: eNoteMap.get(s.id) ?? 0,
                passportCount: passports.total,
                passportInlineCount: passports.inlineBase64,
                signatureCount: sigMap.get(s.id) ?? 0,
                legacyInlineAnswers: legacyInlineMap.get(s.id) ?? 0,
                logoProvider,
            };
        })
        .sort((a, b) => b.storedAssetBytes - a.storedAssetBytes || b.passportCount - a.passportCount);

    return (
        <StorageClient
            rows={rows}
            summary={{
                totalStoredAssets: orphanScan.totalStoredAssets,
                totalStoredBytes: orphanScan.totalBytes,
                orphanCount: orphanScan.orphanIds.length,
                orphanBytes: orphanScan.orphanBytes,
                unscopedBytes,
                unscopedCount,
            }}
        />
    );
}

