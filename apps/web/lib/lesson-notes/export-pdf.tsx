import React from "react";
import {
    Document,
    Image,
    Page,
    StyleSheet,
    Text,
    View,
} from "@react-pdf/renderer";
import { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";
import {
    LESSON_NOTE_STATUS_META,
    normalizeTemplateSections,
} from "./constants";
import { LessonNoteDocxItem } from "./export-docx";
import { stripHtmlToPlainText } from "./sanitize";

const styles = StyleSheet.create({
    page: {
        paddingTop: 28,
        paddingBottom: 34,
        paddingHorizontal: 30,
        fontSize: 9.5,
        color: "#0f172a",
        fontFamily: "Helvetica",
        lineHeight: 1.4,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "center",
        borderBottomWidth: 2,
        paddingBottom: 10,
        marginBottom: 12,
        gap: 10,
    },
    logoBox: {
        width: 44,
        height: 44,
        objectFit: "contain",
    },
    schoolTitle: {
        fontSize: 13.5,
        fontWeight: "bold",
        textTransform: "uppercase",
    },
    schoolMeta: {
        fontSize: 8.5,
        color: "#475569",
        marginTop: 2,
    },
    docTitleBadge: {
        fontSize: 9.5,
        fontWeight: "bold",
        color: "#ffffff",
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 4,
        alignSelf: "flex-start",
        marginBottom: 10,
    },
    metaGrid: {
        borderWidth: 1,
        borderColor: "#cbd5e1",
        borderRadius: 4,
        marginBottom: 12,
        backgroundColor: "#f8fafc",
    },
    metaRow: {
        flexDirection: "row",
        borderBottomWidth: 0.75,
        borderBottomColor: "#e2e8f0",
    },
    metaCell: {
        flex: 1,
        paddingVertical: 5,
        paddingHorizontal: 8,
        borderRightWidth: 0.75,
        borderRightColor: "#e2e8f0",
    },
    metaLabel: {
        fontSize: 7.5,
        color: "#64748b",
        textTransform: "uppercase",
        fontWeight: "bold",
    },
    metaValue: {
        fontSize: 9,
        color: "#0f172a",
        fontWeight: "bold",
        marginTop: 1,
    },
    sectionBlock: {
        marginBottom: 10,
    },
    sectionHeader: {
        fontSize: 9.5,
        fontWeight: "bold",
        textTransform: "uppercase",
        paddingBottom: 2,
        borderBottomWidth: 1,
        borderBottomColor: "#e2e8f0",
        marginBottom: 4,
    },
    sectionBody: {
        fontSize: 9,
        color: "#1e293b",
    },
    table: {
        borderWidth: 0.75,
        borderColor: "#94a3b8",
        marginTop: 4,
        marginBottom: 8,
    },
    tableHead: {
        flexDirection: "row",
        color: "#ffffff",
        fontWeight: "bold",
        fontSize: 8,
    },
    tableRow: {
        flexDirection: "row",
        borderTopWidth: 0.75,
        borderTopColor: "#cbd5e1",
    },
    colStep: { width: "16%", padding: 5, borderRightWidth: 0.5, borderRightColor: "#cbd5e1" },
    colTime: { width: "9%", padding: 5, borderRightWidth: 0.5, borderRightColor: "#cbd5e1" },
    colTeacher: { width: "28%", padding: 5, borderRightWidth: 0.5, borderRightColor: "#cbd5e1" },
    colStudent: { width: "27%", padding: 5, borderRightWidth: 0.5, borderRightColor: "#cbd5e1" },
    colPoints: { width: "20%", padding: 5 },
    footerRow: {
        marginTop: 14,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: "#cbd5e1",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: 8,
        color: "#475569",
    },
    approvedStamp: {
        paddingVertical: 3,
        paddingHorizontal: 8,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "#059669",
        color: "#059669",
        fontWeight: "bold",
        fontSize: 8.5,
    },
});

function toPdfPlainText(html: string): string {
    const withFormula = String(html || "")
        .replace(/<span[^>]*data-(?:formula|value)="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi, (_m, f) => ` [${f}] `)
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n");
    return stripHtmlToPlainText(withFormula) || "—";
}

export function LessonNotePdfDocument({
    notes,
    branding,
}: {
    notes: LessonNoteDocxItem[];
    branding: SchoolBroadsheetBranding;
}) {
    const accent = /^#[0-9a-f]{3,8}$/i.test(branding.themePrimary || "")
        ? branding.themePrimary!
        : "#092957";

    return (
        <Document title={`Lesson Notes — ${branding.schoolName}`}>
            {notes.map((note) => {
                const sections = normalizeTemplateSections(note.templateSections);
                const statusMeta = LESSON_NOTE_STATUS_META[note.status];
                const formattedDate = note.lessonDate
                    ? new Date(note.lessonDate).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                      })
                    : "Not scheduled";

                return (
                    <Page key={note.id} size="A4" style={styles.page}>
                        {/* Letterhead */}
                        <View style={[styles.headerRow, { borderBottomColor: accent }]}>
                            {branding.logoDataUrl ? (
                                <Image src={branding.logoDataUrl} style={styles.logoBox} />
                            ) : null}
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.schoolTitle, { color: accent }]}>
                                    {branding.schoolName}
                                </Text>
                                <Text style={styles.schoolMeta}>
                                    {[branding.campusName, branding.motto, branding.address]
                                        .filter(Boolean)
                                        .join(" • ") || "Official Academic Lesson Note Record"}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.docTitleBadge, { backgroundColor: accent }]}>
                            <Text>
                                LESSON NOTE • WEEK {note.weekNumber} • {note.termName.toUpperCase()} ({note.sessionName})
                            </Text>
                        </View>

                        {/* Auto-Hydrated Header Sections 1-6 */}
                        <View style={styles.metaGrid}>
                            <View style={styles.metaRow}>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Subject &amp; Department</Text>
                                    <Text style={styles.metaValue}>
                                        {note.subjectName}
                                        {note.departmentName ? ` (${note.departmentName})` : ""}
                                    </Text>
                                </View>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Class / Arm</Text>
                                    <Text style={styles.metaValue}>
                                        {note.className}
                                        {note.classArmName ? ` — ${note.classArmName}` : ""}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.metaRow}>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Subject Teacher</Text>
                                    <Text style={styles.metaValue}>{note.teacherName}</Text>
                                </View>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Date &amp; Duration</Text>
                                    <Text style={styles.metaValue}>
                                        {formattedDate} • {note.durationMinutes} mins
                                        {note.periodLabel ? ` (${note.periodLabel})` : ""}
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.metaRow, { borderBottomWidth: 0 }]}>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Topic</Text>
                                    <Text style={styles.metaValue}>{note.topic}</Text>
                                </View>
                                <View style={styles.metaCell}>
                                    <Text style={styles.metaLabel}>Sub-Topic</Text>
                                    <Text style={styles.metaValue}>{note.subtopic || "—"}</Text>
                                </View>
                            </View>
                        </View>

                        {/* Structured Curriculum Sections */}
                        {sections
                            .filter((sec) => sec.enabled)
                            .map((sec) => (
                                <View key={sec.key} style={styles.sectionBlock} wrap={sec.kind === "presentation_table"}>
                                    <Text style={[styles.sectionHeader, { color: accent }]}>
                                        {sec.label}
                                    </Text>
                                    {sec.kind === "presentation_table" ? (
                                        <View style={styles.table}>
                                            <View style={[styles.tableHead, { backgroundColor: accent }]}>
                                                <Text style={styles.colStep}>Step</Text>
                                                <Text style={styles.colTime}>Time</Text>
                                                <Text style={styles.colTeacher}>Teacher&apos;s Activity</Text>
                                                <Text style={styles.colStudent}>Students&apos; Activity</Text>
                                                <Text style={styles.colPoints}>Learning Points</Text>
                                            </View>
                                            {(note.content.presentationRows || []).map((row) => (
                                                <View key={row.id} style={styles.tableRow} wrap={false}>
                                                    <Text style={[styles.colStep, { fontWeight: "bold" }]}>
                                                        {row.step}
                                                    </Text>
                                                    <Text style={styles.colTime}>
                                                        {row.durationMinutes}m
                                                    </Text>
                                                    <Text style={styles.colTeacher}>
                                                        {toPdfPlainText(row.teacherActivity)}
                                                    </Text>
                                                    <Text style={styles.colStudent}>
                                                        {toPdfPlainText(row.studentActivity)}
                                                    </Text>
                                                    <Text style={styles.colPoints}>
                                                        {toPdfPlainText(row.learningPoints)}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    ) : (
                                        <Text style={styles.sectionBody}>
                                            {toPdfPlainText(note.content.sections?.[sec.key] || "")}
                                        </Text>
                                    )}
                                </View>
                            ))}

                        {/* Approval & Signatory Strip */}
                        <View style={styles.footerRow} wrap={false}>
                            <Text>
                                Prepared by: {note.teacherName} • Revision v{note.currentVersion}
                            </Text>
                            {note.status === "APPROVED" ? (
                                <Text style={styles.approvedStamp}>
                                    APPROVED{" "}
                                    {note.approvedAt
                                        ? `• ${new Date(note.approvedAt).toLocaleDateString("en-GB")}`
                                        : ""}
                                </Text>
                            ) : (
                                <Text style={{ fontWeight: "bold" }}>
                                    Status: {statusMeta?.label || note.status}
                                </Text>
                            )}
                        </View>
                    </Page>
                );
            })}
        </Document>
    );
}
