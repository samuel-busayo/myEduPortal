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


