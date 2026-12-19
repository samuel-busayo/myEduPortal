import React from "react";
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import type { CompiledBroadsheetResponse } from "@/lib/portal-broadsheet";
import {
    buildBrandingContactParts,
    buildCompactSubjectCodes,
    formatOrdinalRank,
    getSchoolMonogram,
    isReactPdfRasterImage,
    mixHexWithWhite,
    normalizeHexColor,
} from "@/lib/broadsheet-format";

const billStyles = StyleSheet.create({
    page: { padding: 36, fontFamily: "Helvetica", fontSize: 10, color: "#1e293b" },
    headerBar: { borderBottomWidth: 3, paddingBottom: 14, marginBottom: 18 },
    schoolTitle: { fontSize: 18, fontWeight: "bold", color: "#0f172a" },
    schoolMeta: { fontSize: 9, color: "#64748b", marginTop: 3 },
    invoiceBadge: {
        marginTop: 10,
        padding: 10,
        borderRadius: 6,
        backgroundColor: "#f8fafc",
        borderWidth: 1,
        borderColor: "#cbd5e1",
        flexDirection: "row",
        justifyContent: "space-between",
    },
    tableHeader: {
        flexDirection: "row",
        backgroundColor: "#f1f5f9",
        borderBottomWidth: 1,
        borderColor: "#cbd5e1",
        paddingVertical: 7,
        paddingHorizontal: 10,
        fontWeight: "bold",
    },
    tableRow: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderColor: "#e2e8f0",
        paddingVertical: 7,
        paddingHorizontal: 10,
    },
    totalBox: {
        marginTop: 16,
        padding: 12,
        borderRadius: 6,
        backgroundColor: "#f8fafc",
        borderWidth: 1.5,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    footer: { marginTop: 28, fontSize: 8.5, color: "#94a3b8", textAlign: "center" },
});

const broadsheetStyles = StyleSheet.create({
    page: {
        paddingTop: 18,
        paddingBottom: 28,
        paddingHorizontal: 20,
        fontFamily: "Helvetica",
        fontSize: 7,
        color: "#0f172a",
    },
    brandBanner: {
        borderRadius: 4,
        paddingVertical: 10,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    crestBox: {
        width: 44,
        height: 44,
        borderRadius: 8,
        backgroundColor: "#ffffff",
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    crestImg: {
        width: 38,
        height: 38,
        objectFit: "contain",
    },
    crestMonogram: {
        fontSize: 15,
        fontWeight: "bold",
    },
    brandTextWrap: {
        flex: 1,
    },
    brandSchoolRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
    brandSchoolName: {
        fontSize: 14,
        fontWeight: "bold",
        color: "#ffffff",
        letterSpacing: 0.4,
    },
    campusPill: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        fontSize: 7,
        fontWeight: "bold",
        color: "#0f172a",
    },
    brandMotto: {
        fontSize: 7.5,
        fontStyle: "italic",
        color: "#e2e8f0",
        marginTop: 2,
    },
    brandContact: {
        fontSize: 7,
        color: "#cbd5e1",
        marginTop: 2,
    },
    accentStripe: {
        height: 2.5,
        marginTop: 2,
        marginBottom: 7,
        borderRadius: 2,
    },
    metaStrip: {
        borderLeftWidth: 3.5,
        borderRadius: 3,
        paddingVertical: 6,
        paddingHorizontal: 10,
        marginBottom: 8,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    docTitle: {
        fontSize: 10,
        fontWeight: "bold",
        color: "#0f172a",
    },
    docSubtitle: {
        fontSize: 7.5,
        color: "#475569",
        marginTop: 1.5,
    },
    kpiWrap: {
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
    },
    kpiText: {
        fontSize: 7,
        fontWeight: "bold",
        color: "#1e293b",
        backgroundColor: "#ffffff",
        borderWidth: 0.75,
        borderColor: "#cbd5e1",
        borderRadius: 3,
        paddingHorizontal: 6,
        paddingVertical: 3,
    },
    headRow: {
        flexDirection: "row",
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
        paddingVertical: 5,
        fontWeight: "bold",
        color: "#ffffff",
        alignItems: "center",
    },
    row: {
        flexDirection: "row",
        borderBottomWidth: 0.6,
        borderColor: "#e2e8f0",
        paddingVertical: 3.5,
        alignItems: "center",
    },
    rowAlt: {
        flexDirection: "row",
        backgroundColor: "#f8fafc",
        borderBottomWidth: 0.6,
        borderColor: "#e2e8f0",
        paddingVertical: 3.5,
        alignItems: "center",
    },
    meanRow: {
        flexDirection: "row",
        borderTopWidth: 1,
        borderBottomWidth: 1,
        paddingVertical: 4.5,
        fontWeight: "bold",
        alignItems: "center",
    },
    cSn: { width: 20, textAlign: "center" },
    cAdm: { width: 52, paddingHorizontal: 3 },
    cName: { width: 96, paddingHorizontal: 3, fontWeight: "bold" },
    cSub: { flex: 1, minWidth: 18, textAlign: "center", paddingHorizontal: 1 },
    cTot: { width: 30, textAlign: "center", fontWeight: "bold" },
    cAvg: { width: 28, textAlign: "center", fontWeight: "bold" },
    cGrd: { width: 22, textAlign: "center", fontWeight: "bold" },
    cPos: { width: 24, textAlign: "center", fontWeight: "bold" },
    legendBox: {
        marginTop: 7,
        paddingVertical: 5,
        paddingHorizontal: 8,
        backgroundColor: "#f8fafc",
        borderWidth: 0.6,
        borderColor: "#e2e8f0",
        borderRadius: 3,
    },
    legendTitle: { fontSize: 6.5, fontWeight: "bold", color: "#334155", marginBottom: 2 },
    legendText: { fontSize: 6, color: "#475569", lineHeight: 1.35 },
    signRow: {
        marginTop: 14,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 12,
    },
    signBlock: { width: "36%", alignItems: "center" },
    signLine: { width: "100%", borderTopWidth: 0.8, borderColor: "#64748b", paddingTop: 3 },
    signLabel: { fontSize: 6.8, color: "#475569", textAlign: "center", fontWeight: "bold" },
    footerBar: {
        position: "absolute",
        bottom: 12,
        left: 20,
        right: 20,
        borderTopWidth: 0.6,
        borderColor: "#cbd5e1",
        paddingTop: 4,
        flexDirection: "row",
        justifyContent: "space-between",
        fontSize: 6.5,
        color: "#64748b",
    },
});

export function BillInvoiceDoc({
    bill,
    studentName,
}: {
    bill: any;
    studentName?: string;
}) {
    const primary = bill.school?.themePrimary || "#141f52";
    const total = (bill.items || []).reduce(
        (sum: number, item: any) => sum + Number(item.amount || 0),
        0
    );

    return (
        <Document>
            <Page size="A4" style={billStyles.page}>
                <View style={[billStyles.headerBar, { borderBottomColor: primary }]}>
                    <Text style={[billStyles.schoolTitle, { color: primary }]}>
                        {bill.school?.name || "School Bill Invoice"}
                    </Text>
                    <Text style={billStyles.schoolMeta}>
                        {[
                            bill.school?.reportSettings?.address,
                            bill.school?.reportSettings?.telephone,
                            bill.school?.reportSettings?.email || bill.school?.email,
                        ]
                            .filter(Boolean)
                            .join("  |  ")}
                    </Text>
                </View>

                <Text style={{ fontSize: 14, fontWeight: "bold", marginBottom: 4 }}>
                    {bill.title}
                </Text>
                {bill.description ? (
                    <Text style={{ fontSize: 9.5, color: "#475569", marginBottom: 8 }}>
                        {bill.description}
                    </Text>
                ) : null}

                <View style={billStyles.invoiceBadge}>
                    <View>
                        <Text style={{ fontSize: 8.5, color: "#64748b" }}>CLASS & ACADEMIC PERIOD</Text>
                        <Text style={{ fontWeight: "bold", marginTop: 2 }}>
                            {bill.class?.name || "Class"}
                            {bill.classArm?.name ? ` (${bill.classArm.name})` : ""} — {bill.term?.name || ""} ({bill.session?.name || ""})
                        </Text>
                        {studentName ? (
                            <Text style={{ fontSize: 9, color: "#334155", marginTop: 3 }}>
                                Ward: {studentName}
                            </Text>
                        ) : null}
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                        <Text style={{ fontSize: 8.5, color: "#64748b" }}>BILL STATUS</Text>
                        <Text style={{ fontWeight: "bold", color: primary, marginTop: 2 }}>
                            {bill.status || "PUBLISHED"}
                        </Text>
                    </View>
                </View>

                <View style={{ marginTop: 18, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 6 }}>
                    <View style={billStyles.tableHeader}>
                        <Text style={{ width: "8%" }}>#</Text>
                        <Text style={{ width: "64%" }}>Fee Item Description</Text>
                        <Text style={{ width: "28%", textAlign: "right" }}>Amount (NGN)</Text>
                    </View>
                    {(bill.items || []).map((item: any, idx: number) => (
                        <View key={item.id || idx} style={billStyles.tableRow}>
                            <Text style={{ width: "8%", color: "#64748b" }}>{idx + 1}</Text>
                            <Text style={{ width: "64%" }}>{item.name}</Text>
                            <Text style={{ width: "28%", textAlign: "right", fontWeight: "bold" }}>
                                NGN {Number(item.amount || 0).toLocaleString()}
                            </Text>
                        </View>
                    ))}
                </View>

                <View style={[billStyles.totalBox, { borderColor: primary }]}>
                    <Text style={{ fontSize: 11, fontWeight: "bold" }}>TOTAL PAYABLE AMOUNT</Text>
                    <Text style={{ fontSize: 15, fontWeight: "bold", color: primary }}>
                        NGN {total.toLocaleString()}
                    </Text>
                </View>

                <Text style={billStyles.footer}>
                    Generated from SchMgt UniPort Official Billing Ledger
                </Text>
            </Page>
        </Document>
    );
}

export function BroadsheetPdfDoc({ data }: { data: CompiledBroadsheetResponse }) {
    const branding = data.branding;
    const schoolTitle = (branding?.schoolName || data.schoolName || "Institution").trim();
    const primary = normalizeHexColor(branding?.themePrimary || data.themePrimary, "#141f52");
    const secondary = normalizeHexColor(
        branding?.themeSecondary || data.themeSecondary,
        "#f59e0b"
    );
    const softTint = mixHexWithWhite(primary, 0.92);
    const meanRowTint = mixHexWithWhite(primary, 0.88);
    const monogram = getSchoolMonogram(schoolTitle);
    const contactLine = buildBrandingContactParts(branding).join("  |  ");
    const hasRasterLogo = isReactPdfRasterImage(branding?.logoDataUrl);
    const threshold = branding?.promotionThreshold ?? 40;
    const generatedAt = new Date().toLocaleDateString();

    return (
        <Document>
            {data.matrices.map((matrix, mIdx) => {
                const subjectCols = buildCompactSubjectCodes(
                    matrix.subjects,
                    matrix.subjects.length > 16 ? 5 : 7
                );
                const approvedSet = new Set(matrix.approvedSubjectIds);
                const isDense = subjectCols.length > 15;
                const cellFontSize = subjectCols.length > 18 ? 5.6 : isDense ? 6.2 : 7;

                const evaluated = matrix.students.filter((s) => s.subjectsTaken > 0);
                const classMean =
                    evaluated.length > 0
                        ? (
                              evaluated.reduce((sum, s) => sum + s.average, 0) /
                              evaluated.length
                          ).toFixed(1)
                        : null;
                const passCount = evaluated.filter((s) => s.average >= threshold).length;
                const passRate =
                    evaluated.length > 0
                        ? Math.round((passCount / evaluated.length) * 100)
                        : null;

                const subjectMeans = subjectCols.map((sub) => {
                    if (!approvedSet.has(sub.id)) return "—";
                    let sum = 0;
                    let cnt = 0;
                    for (const st of matrix.students) {
                        const score = st.scores[sub.id]?.total;
                        if (score !== null && score !== undefined) {
                            sum += score;
                            cnt += 1;
                        }
                    }
                    return cnt > 0 ? (sum / cnt).toFixed(1) : "—";
                });

                const abbreviatedItems = subjectCols.filter((c) => c.isAbbreviated);
                const armSuffix =
                    matrix.armName && matrix.armName !== "General" ? ` — ${matrix.armName}` : "";

                return (
                    <Page
                        key={matrix.armId || mIdx}
                        size="A4"
                        orientation="landscape"
                        style={broadsheetStyles.page}
                    >
                        {/* Top School Branding Banner */}
                        <View style={[broadsheetStyles.brandBanner, { backgroundColor: primary }]}>
                            <View style={[broadsheetStyles.crestBox, { borderColor: secondary }]}>
                                {hasRasterLogo ? (
                                    <Image
                                        src={branding!.logoDataUrl!}
                                        style={broadsheetStyles.crestImg}
                                    />
                                ) : (
                                    <Text style={[broadsheetStyles.crestMonogram, { color: primary }]}>
                                        {monogram}
                                    </Text>
                                )}
                            </View>

                            <View style={broadsheetStyles.brandTextWrap}>
                                <View style={broadsheetStyles.brandSchoolRow}>
                                    <Text style={broadsheetStyles.brandSchoolName}>
                                        {schoolTitle.toUpperCase()}
                                    </Text>
                                    {branding?.campusName && (
                                        <Text
                                            style={[
                                                broadsheetStyles.campusPill,
                                                { backgroundColor: secondary },
                                            ]}
                                        >
                                            {branding.campusName.toUpperCase()}
                                        </Text>
                                    )}
                                </View>
                                {branding?.motto && (
                                    <Text style={broadsheetStyles.brandMotto}>
                                        &ldquo;{branding.motto}&rdquo;
                                    </Text>
                                )}
                                {contactLine ? (
                                    <Text style={broadsheetStyles.brandContact}>{contactLine}</Text>
                                ) : (
                                    <Text style={broadsheetStyles.brandContact}>
                                        Official Institutional Academic Record
                                    </Text>
                                )}
                            </View>
                        </View>
                        <View style={[broadsheetStyles.accentStripe, { backgroundColor: secondary }]} />

                        {/* Document Title & KPI Strip */}
                        <View
                            style={[
                                broadsheetStyles.metaStrip,
                                { backgroundColor: softTint, borderLeftColor: primary },
                            ]}
                        >
                            <View>
                                <Text style={broadsheetStyles.docTitle}>
                                    MASTER ACADEMIC BROADSHEET • {data.className}
                                    {armSuffix}
                                </Text>
                                <Text style={broadsheetStyles.docSubtitle}>
                                    {data.termTitle} • Generated {generatedAt}
                                </Text>
                            </View>
                            <View style={broadsheetStyles.kpiWrap}>
                                <Text style={broadsheetStyles.kpiText}>
                                    Students: {matrix.students.length}
                                </Text>
                                <Text style={broadsheetStyles.kpiText}>
                                    Approved: {matrix.approvedSubjectIds.length}/
                                    {subjectCols.length} Subj
                                </Text>
                                <Text style={broadsheetStyles.kpiText}>
                                    Class Mean: {classMean !== null ? `${classMean}%` : "—"}
                                </Text>
                                <Text style={broadsheetStyles.kpiText}>
                                    Pass Rate: {passRate !== null ? `${passRate}%` : "—"}
                                </Text>
                            </View>
                        </View>

                        {/* Matrix Header */}
                        <View style={[broadsheetStyles.headRow, { backgroundColor: primary }]}>
                            <Text style={[broadsheetStyles.cSn, { fontSize: cellFontSize }]}>
                                S/N
                            </Text>
                            <Text style={[broadsheetStyles.cAdm, { fontSize: cellFontSize }]}>
                                Adm No.
                            </Text>
                            <Text style={[broadsheetStyles.cName, { fontSize: cellFontSize }]}>
                                Student Name
                            </Text>
                            {subjectCols.map((sub) => (
                                <Text
                                    key={sub.id}
                                    style={[broadsheetStyles.cSub, { fontSize: cellFontSize }]}
                                >
                                    {sub.code}
                                </Text>
                            ))}
                            <Text style={[broadsheetStyles.cTot, { fontSize: cellFontSize }]}>
                                TOT
                            </Text>
                            <Text style={[broadsheetStyles.cAvg, { fontSize: cellFontSize }]}>
                                AVG%
                            </Text>
                            <Text style={[broadsheetStyles.cGrd, { fontSize: cellFontSize }]}>
                                GRD
                            </Text>
                            <Text style={[broadsheetStyles.cPos, { fontSize: cellFontSize }]}>
                                POS
                            </Text>
                        </View>

                        {/* Matrix Rows */}
                        {matrix.students.map((st, idx) => {
                            const exclSet = new Set(st.excludedSubjectIds || []);
                            return (
                                <View
                                    key={st.studentId}
                                    style={
                                        idx % 2 === 1 ? broadsheetStyles.rowAlt : broadsheetStyles.row
                                    }
                                    wrap={false}
                                >
                                    <Text style={[broadsheetStyles.cSn, { fontSize: cellFontSize }]}>
                                        {idx + 1}
                                    </Text>
                                    <Text
                                        style={[broadsheetStyles.cAdm, { fontSize: cellFontSize }]}
                                    >
                                        {st.admissionNumber}
                                    </Text>
                                    <Text
                                        style={[broadsheetStyles.cName, { fontSize: cellFontSize }]}
                                    >
                                        {st.fullName.slice(0, 26)}
                                    </Text>
                                    {subjectCols.map((sub) => {
                                        if (exclSet.has(sub.id)) {
                                            return (
                                                <Text
                                                    key={sub.id}
                                                    style={[
                                                        broadsheetStyles.cSub,
                                                        { fontSize: cellFontSize, color: "#94a3b8" },
                                                    ]}
                                                >
                                                    N/A
                                                </Text>
                                            );
                                        }
                                        if (!approvedSet.has(sub.id)) {
                                            return (
                                                <Text
                                                    key={sub.id}
                                                    style={[
                                                        broadsheetStyles.cSub,
                                                        { fontSize: cellFontSize, color: "#b45309" },
                                                    ]}
                                                >
                                                    —
                                                </Text>
                                            );
                                        }
                                        const entry = st.scores[sub.id];
                                        const scoreVal = entry?.total;
                                        const textColor =
                                            scoreVal !== null && scoreVal !== undefined
                                                ? scoreVal < threshold
                                                    ? "#be123c"
                                                    : scoreVal >= 75
                                                      ? "#047857"
                                                      : "#0f172a"
                                                : "#94a3b8";
                                        return (
                                            <Text
                                                key={sub.id}
                                                style={[
                                                    broadsheetStyles.cSub,
                                                    { fontSize: cellFontSize, color: textColor },
                                                ]}
                                            >
                                                {scoreVal !== null && scoreVal !== undefined
                                                    ? String(Math.round(scoreVal))
                                                    : "-"}
                                            </Text>
                                        );
                                    })}
                                    <Text
                                        style={[
                                            broadsheetStyles.cTot,
                                            { fontSize: cellFontSize, color: primary },
                                        ]}
                                    >
                                        {st.subjectsTaken > 0 ? st.grandTotal : "-"}
                                    </Text>
                                    <Text
                                        style={[broadsheetStyles.cAvg, { fontSize: cellFontSize }]}
                                    >
                                        {st.subjectsTaken > 0 ? st.average.toFixed(1) : "-"}
                                    </Text>
                                    <Text
                                        style={[broadsheetStyles.cGrd, { fontSize: cellFontSize }]}
                                    >
                                        {st.subjectsTaken > 0 ? st.overallGrade || "-" : "-"}
                                    </Text>
                                    <Text
                                        style={[
                                            broadsheetStyles.cPos,
                                            { fontSize: cellFontSize, color: primary },
                                        ]}
                                    >
                                        {st.position ? formatOrdinalRank(st.position) : "-"}
                                    </Text>
                                </View>
                            );
                        })}

                        {/* Subject Means Footer Row */}
                        <View
                            style={[
                                broadsheetStyles.meanRow,
                                { backgroundColor: meanRowTint, borderColor: primary },
                            ]}
                            wrap={false}
                        >
                            <Text style={[broadsheetStyles.cSn, { fontSize: cellFontSize }]}>
                                —
                            </Text>
                            <Text style={[broadsheetStyles.cAdm, { fontSize: cellFontSize }]}>
                                SUMMARY
                            </Text>
                            <Text
                                style={[
                                    broadsheetStyles.cName,
                                    { fontSize: cellFontSize, color: primary },
                                ]}
                            >
                                Subject Class Mean
                            </Text>
                            {subjectCols.map((sub, sIdx) => (
                                <Text
                                    key={sub.id}
                                    style={[
                                        broadsheetStyles.cSub,
                                        { fontSize: cellFontSize, color: primary },
                                    ]}
                                >
                                    {subjectMeans[sIdx]}
                                </Text>
                            ))}
                            <Text style={[broadsheetStyles.cTot, { fontSize: cellFontSize }]}>
                                —
                            </Text>
                            <Text
                                style={[
                                    broadsheetStyles.cAvg,
                                    { fontSize: cellFontSize, color: primary },
                                ]}
                            >
                                {classMean !== null ? `${classMean}%` : "—"}
                            </Text>
                            <Text style={[broadsheetStyles.cGrd, { fontSize: cellFontSize }]}>
                                —
                            </Text>
                            <Text style={[broadsheetStyles.cPos, { fontSize: cellFontSize }]}>
                                —
                            </Text>
                        </View>

                        {/* Subject Abbreviations Legend */}
                        {abbreviatedItems.length > 0 && (
                            <View style={broadsheetStyles.legendBox} wrap={false}>
                                <Text style={broadsheetStyles.legendTitle}>SUBJECT KEY</Text>
                                <Text style={broadsheetStyles.legendText}>
                                    {abbreviatedItems
                                        .map((c) => `${c.code} = ${c.name}`)
                                        .join("   •   ")}
                                </Text>
                            </View>
                        )}

                        {/* Official Verification Sign-off */}
                        <View style={broadsheetStyles.signRow} wrap={false}>
                            <View style={broadsheetStyles.signBlock}>
                                <View style={broadsheetStyles.signLine}>
                                    <Text style={broadsheetStyles.signLabel}>
                                        Class Teacher / Examination Officer Signature &amp; Date
                                    </Text>
                                </View>
                            </View>
                            <View style={broadsheetStyles.signBlock}>
                                <View style={broadsheetStyles.signLine}>
                                    <Text style={broadsheetStyles.signLabel}>
                                        Principal / Head of School Signature, Stamp &amp; Date
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {/* Branded Footer */}
                        <View style={broadsheetStyles.footerBar} fixed>
                            <Text>
                                {schoolTitle}
                                {branding?.campusName ? ` (${branding.campusName})` : ""} • Official
                                Academic Broadsheet
                            </Text>
                            <Text>{branding?.motto || data.termTitle}</Text>
                            <Text
                                render={({ pageNumber, totalPages }) =>
                                    `Page ${pageNumber} of ${totalPages}`
                                }
                            />
                        </View>
                    </Page>
                );
            })}
        </Document>
    );
}

const rosterStyles = StyleSheet.create({
    page: { padding: 22, fontFamily: "Helvetica", fontSize: 7.5, color: "#1e293b" },
    banner: { padding: 14, borderRadius: 4, marginBottom: 12 },
    bannerSchool: { fontSize: 16, fontWeight: "bold", color: "#ffffff" },
    bannerSubRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 4,
    },
    bannerSub: { fontSize: 8.5, color: "#f8fafc" },
    headRow: {
        flexDirection: "row",
        paddingVertical: 6,
        paddingHorizontal: 4,
        fontWeight: "bold",
        color: "#ffffff",
    },
    row: {
        flexDirection: "row",
        borderBottomWidth: 0.6,
        borderColor: "#e2e8f0",
        paddingVertical: 5,
        paddingHorizontal: 4,
    },
    rowAlt: {
        flexDirection: "row",
        backgroundColor: "#f8fafc",
        borderBottomWidth: 0.6,
        borderColor: "#e2e8f0",
        paddingVertical: 5,
        paddingHorizontal: 4,
    },
    cSn: { width: 24, textAlign: "center" },
    cAdm: { width: 82, fontWeight: "bold", paddingHorizontal: 3 },
    cName: { width: 120, paddingHorizontal: 3 },
    cGen: { width: 22, textAlign: "center" },
    cCls: { width: 88, paddingHorizontal: 3 },
    cDob: { width: 58, textAlign: "center" },
    cPhone: { width: 78, paddingHorizontal: 3 },
    cEmail: { flex: 1, paddingHorizontal: 3 },
    cPwd: { width: 84, fontWeight: "bold", paddingHorizontal: 3 },
    footer: {
        marginTop: 10,
        flexDirection: "row",
        justifyContent: "space-between",
        fontSize: 7,
        color: "#94a3b8",
    },
});

export function StudentRosterPdfDoc({
    schoolName,
    themePrimary = "#141f52",
    students,
}: {
    schoolName: string;
    themePrimary?: string | null;
    students: Array<{
        admissionNumber: string;
        firstName: string;
        lastName: string;
        middleName?: string | null;
        gender?: string | null;
        dateOfBirth?: string | Date | null;
        parentPhone?: string | null;
        email?: string | null;
        className: string;
        armName?: string | null;
    }>;
}) {
    const primary = themePrimary || "#141f52";
    const generatedAt = new Date().toLocaleDateString();

    return (
        <Document>
            <Page size="A4" orientation="landscape" style={rosterStyles.page}>
                <View style={[rosterStyles.banner, { backgroundColor: primary }]}>
                    <Text style={rosterStyles.bannerSchool}>{schoolName.toUpperCase()}</Text>
                    <View style={rosterStyles.bannerSubRow}>
                        <Text style={rosterStyles.bannerSub}>
                            COMPLETE STUDENT MASTER DIRECTORY &amp; CREDENTIALS ROSTER
                        </Text>
                        <Text style={rosterStyles.bannerSub}>
                            Generated on: {generatedAt} ({students.length} records)
                        </Text>
                    </View>
                </View>

                <View style={[rosterStyles.headRow, { backgroundColor: primary }]}>
                    <Text style={rosterStyles.cSn}>S/N</Text>
                    <Text style={rosterStyles.cAdm}>Admission ID</Text>
                    <Text style={rosterStyles.cName}>Student Name</Text>
                    <Text style={rosterStyles.cGen}>G</Text>
                    <Text style={rosterStyles.cCls}>Placement</Text>
                    <Text style={rosterStyles.cDob}>D.O.B</Text>
                    <Text style={rosterStyles.cPhone}>Guardian Contact</Text>
                    <Text style={rosterStyles.cEmail}>Portal Email</Text>
                    <Text style={rosterStyles.cPwd}>Default Password</Text>
                </View>

                {students.map((st, idx) => {
                    const midInitial = st.middleName?.trim()
                        ? ` ${st.middleName.trim().charAt(0).toUpperCase()}.`
                        : "";
                    const fullName = `${st.lastName}, ${st.firstName}${midInitial}`;
                    const firstInit = (st.firstName || "s").charAt(0).toLowerCase();
                    const lastClean = (st.lastName || "student").toLowerCase().replace(/\s+/g, "");
                    const defaultPwd = `${firstInit}.${lastClean}`;
                    const dobStr = st.dateOfBirth
                        ? new Date(st.dateOfBirth).toLocaleDateString()
                        : "N/A";
                    const placement = `${st.className}${st.armName ? ` - ${st.armName}` : ""}`;

                    return (
                        <View
                            key={`${st.admissionNumber}-${idx}`}
                            style={idx % 2 === 1 ? rosterStyles.rowAlt : rosterStyles.row}
                        >
                            <Text style={rosterStyles.cSn}>{idx + 1}</Text>
                            <Text style={rosterStyles.cAdm}>{st.admissionNumber}</Text>
                            <Text style={rosterStyles.cName}>{fullName}</Text>
                            <Text style={rosterStyles.cGen}>{(st.gender || "M").charAt(0)}</Text>
                            <Text style={rosterStyles.cCls}>{placement}</Text>
                            <Text style={rosterStyles.cDob}>{dobStr}</Text>
                            <Text style={rosterStyles.cPhone}>{st.parentPhone || "N/A"}</Text>
                            <Text style={rosterStyles.cEmail}>{st.email || "N/A"}</Text>
                            <Text style={[rosterStyles.cPwd, { color: primary }]}>{defaultPwd}</Text>
                        </View>
                    );
                })}

                <View style={rosterStyles.footer}>
                    <Text>{schoolName} — Student Directory Export</Text>
                    <Text>CONFIDENTIAL: Student Information &amp; Access Credentials</Text>
                </View>
            </Page>
        </Document>
    );
}

const staffStyles = StyleSheet.create({
    cSn: { width: 24, textAlign: "center" },
    cName: { width: 105, fontWeight: "bold", paddingHorizontal: 3 },
    cGen: { width: 22, textAlign: "center" },
    cPhone: { width: 76, paddingHorizontal: 3 },
    cSubj: { width: 170, paddingHorizontal: 3 },
    cRole: { width: 105, paddingHorizontal: 3 },
    cEmail: { flex: 1, paddingHorizontal: 3 },
    cPwd: { width: 88, fontWeight: "bold", paddingHorizontal: 3 },
});

export function TeacherRosterPdfDoc({
    schoolName,
    themePrimary = "#141f52",
    teachers,
}: {
    schoolName: string;
    themePrimary?: string | null;
    teachers: Array<{
        firstName: string;
        lastName: string;
        fullName?: string;
        gender?: string | null;
        phone?: string | null;
        subjectsText: string;
        classRoleText: string;
        email?: string | null;
        defaultPassword: string;
    }>;
}) {
    const primary = themePrimary || "#141f52";
    const generatedAt = new Date().toLocaleDateString();

    return (
        <Document>
            <Page size="A4" orientation="landscape" style={rosterStyles.page}>
                <View style={[rosterStyles.banner, { backgroundColor: primary }]}>
                    <Text style={rosterStyles.bannerSchool}>{schoolName.toUpperCase()}</Text>
                    <View style={rosterStyles.bannerSubRow}>
                        <Text style={rosterStyles.bannerSub}>
                            COMPLETE STAFF DIRECTORY &amp; CREDENTIALS ROSTER
                        </Text>
                        <Text style={rosterStyles.bannerSub}>
                            Generated on: {generatedAt} ({teachers.length} staff)
                        </Text>
                    </View>
                </View>

                <View style={[rosterStyles.headRow, { backgroundColor: primary }]}>
                    <Text style={staffStyles.cSn}>S/N</Text>
                    <Text style={staffStyles.cName}>Staff Name</Text>
                    <Text style={staffStyles.cGen}>G</Text>
                    <Text style={staffStyles.cPhone}>Phone</Text>
                    <Text style={staffStyles.cSubj}>Subjects Taught</Text>
                    <Text style={staffStyles.cRole}>Class Teacher Role</Text>
                    <Text style={staffStyles.cEmail}>Portal Email</Text>
                    <Text style={staffStyles.cPwd}>Default Password</Text>
                </View>

                {teachers.map((t, idx) => {
                    const displayName =
                        t.fullName?.trim() || `${t.firstName || ""} ${t.lastName || ""}`.trim();
                    return (
                        <View
                            key={`${t.email || displayName}-${idx}`}
                            style={idx % 2 === 1 ? rosterStyles.rowAlt : rosterStyles.row}
                        >
                            <Text style={staffStyles.cSn}>{idx + 1}</Text>
                            <Text style={staffStyles.cName}>{displayName}</Text>
                            <Text style={staffStyles.cGen}>{(t.gender || "N/A").charAt(0)}</Text>
                            <Text style={staffStyles.cPhone}>{t.phone || "N/A"}</Text>
                            <Text style={staffStyles.cSubj}>{t.subjectsText || "None"}</Text>
                            <Text style={staffStyles.cRole}>{t.classRoleText || "—"}</Text>
                            <Text style={staffStyles.cEmail}>{t.email || "N/A"}</Text>
                            <Text style={[staffStyles.cPwd, { color: primary }]}>
                                {t.defaultPassword}
                            </Text>
                        </View>
                    );
                })}

                <View style={rosterStyles.footer}>
                    <Text>{schoolName} — Staff Directory Export</Text>
                    <Text>CONFIDENTIAL: Staff Information &amp; Access Credentials</Text>
                </View>
            </Page>
        </Document>
    );
}


