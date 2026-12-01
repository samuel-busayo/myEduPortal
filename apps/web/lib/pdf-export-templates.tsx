import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { CompiledBroadsheetResponse } from "@/lib/portal-broadsheet";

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
    page: { padding: 24, fontFamily: "Helvetica", fontSize: 7.5, color: "#0f172a" },
    header: { marginBottom: 10, borderBottomWidth: 2, paddingBottom: 8 },
    title: { fontSize: 13, fontWeight: "bold" },
    subtitle: { fontSize: 8.5, color: "#475569", marginTop: 2 },
    row: { flexDirection: "row", borderBottomWidth: 0.75, borderColor: "#e2e8f0", paddingVertical: 4 },
    headRow: {
        flexDirection: "row",
        backgroundColor: "#f1f5f9",
        borderBottomWidth: 1,
        borderColor: "#94a3b8",
        paddingVertical: 5,
        fontWeight: "bold",
    },
    cellName: { width: 115, paddingHorizontal: 4 },
    cellAdm: { width: 62, paddingHorizontal: 3 },
    cellSub: { flex: 1, minWidth: 28, textAlign: "center", paddingHorizontal: 2 },
    cellSummary: { width: 34, textAlign: "center", fontWeight: "bold" },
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
    return (
        <Document>
            {data.matrices.map((matrix, mIdx) => {
                const subjects = matrix.subjects.slice(0, 16);
                return (
                    <Page key={matrix.armId || mIdx} size="A4" orientation="landscape" style={broadsheetStyles.page}>
                        <View style={[broadsheetStyles.header, { borderBottomColor: data.themePrimary }]}>
                            <Text style={[broadsheetStyles.title, { color: data.themePrimary }]}>
                                {data.schoolName} — Master Broadsheet
                            </Text>
                            <Text style={broadsheetStyles.subtitle}>
                                {data.className} ({matrix.armName}) • {data.termTitle}
                            </Text>
                        </View>

                        <View style={broadsheetStyles.headRow}>
                            <Text style={broadsheetStyles.cellAdm}>Adm No.</Text>
                            <Text style={broadsheetStyles.cellName}>Student Name</Text>
                            {subjects.map((sub) => (
                                <Text key={sub.id} style={broadsheetStyles.cellSub}>
                                    {sub.name.slice(0, 8)}
                                </Text>
                            ))}
                            <Text style={broadsheetStyles.cellSummary}>Total</Text>
                            <Text style={broadsheetStyles.cellSummary}>Avg%</Text>
                            <Text style={broadsheetStyles.cellSummary}>Pos</Text>
                        </View>

                        {matrix.students.map((st) => (
                            <View key={st.studentId} style={broadsheetStyles.row}>
                                <Text style={broadsheetStyles.cellAdm}>{st.admissionNumber}</Text>
                                <Text style={broadsheetStyles.cellName}>{st.fullName.slice(0, 26)}</Text>
                                {subjects.map((sub) => {
                                    const entry = st.scores[sub.id];
                                    return (
                                        <Text key={sub.id} style={broadsheetStyles.cellSub}>
                                            {entry?.total !== null && entry?.total !== undefined
                                                ? String(Math.round(entry.total))
                                                : "-"}
                                        </Text>
                                    );
                                })}
                                <Text style={broadsheetStyles.cellSummary}>{st.grandTotal}</Text>
                                <Text style={broadsheetStyles.cellSummary}>{st.average.toFixed(1)}</Text>
                                <Text style={broadsheetStyles.cellSummary}>
                                    {st.position ? `#${st.position}` : "-"}
                                </Text>
                            </View>
                        ))}
                    </Page>
                );
            })}
        </Document>
    );
}

