import React from "react";
import {
    Document,
    Page,
    View,
    Text,
    Image,
    Svg,
    Rect,
    Line,
    Text as SvgText,
    Font,
} from "@react-pdf/renderer";

// ── Register Inter font (embedded subset via Google Fonts CDN) ────────────────
Font.register({
    family: "Inter",
    fonts: [
        {
            src: "https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff",
            fontWeight: 400,
        },
        {
            src: "https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuFuYAZ9hiJ-Ek-_EeA.woff",
            fontWeight: 700,
        },
        {
            src: "https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuDyfAZ9hiJ-Ek-_EeA.woff",
            fontWeight: 900,
        },
    ],
});

// ── Interfaces ────────────────────────────────────────────────────────────────
export interface SubjectScore {
    subjectId: string;
    subjectName: string;
    ca: number | null;
    exam: number | null;
    total: number | null;
    grade: string;
    remark: string;
    classAvg: number | null;
}

export interface ReportSheetProps {
    student: {
        firstName: string;
        lastName: string;
        middleName?: string | null;
        admissionNumber: string;
        gender: string;
        dateOfBirth?: any;
        passportPhoto?: string | null;
    };
    subjectScores: SubjectScore[];
    attendance: { daysOpened: number; daysPresent: number | null; daysAbsent: number | null };
    psychomotor: Record<string, number | null>;
    affective: Record<string, number | null>;
    clubs: string[];
    prefectRoles: string[];
    classPosition: string | null;
    teacherComment: string | null;
    managementComments?: {
        name: string;
        content: string | null;
        signatureUrl: string | null;
        commenterName: string | null;
    }[];
    summary: {
        totalObtainable: number;
        totalObtained: number;
        percentage: number;
        grade: string;
        classPosition: number | null;
        classSize: number;
        isThirdTerm: boolean;
        isPromoted: boolean;
    };
    school: {
        name: string;
        logoUrl: string | null;
        address: string;
        telephone: string;
        email: string;
        slogan: string;
        nextTermDate: string;
        themePrimary: string;
        themeSecondary: string;
    };
    term: { name: string; startDate?: any; endDate?: any; isThirdTerm: boolean };
    session: { name: string };
    gradingRules: { minScore: number; maxScore: number; grade: string; remark: string }[];
}

// ── Constants ─────────────────────────────────────────────────────────────────
const PSYCHOMOTOR_LABELS = [
    { key: "psyNeatness", label: "Neatness" },
    { key: "psyHandwriting", label: "Handwriting" },
    { key: "psySports", label: "Sports & Games" },
    { key: "psyCreativity", label: "Creativity" },
    { key: "psyPoliteness", label: "Politeness" },
    { key: "psyPunctuality", label: "Punctuality" },
    { key: "psyVerbalFluency", label: "Speech Fluency" },
];

const AFFECTIVE_LABELS = [
    { key: "affAttentiveness", label: "Attentiveness" },
    { key: "affHonesty", label: "Honesty" },
    { key: "affCooperation", label: "Cooperation" },
    { key: "affPerseverance", label: "Perseverance" },
];

const RATING_INDICES = [
    { n: 5, text: "Excellent degree of Observable traits" },
    { n: 4, text: "High level of Observable traits" },
    { n: 3, text: "Acceptable level of Observable traits" },
    { n: 2, text: "Minimal regard for Observable traits" },
    { n: 1, text: "No regard for Observable traits" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(date: any): string {
    if (!date) return "—";
    try { return new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }
    catch { return "—"; }
}

function ordinal(n: number): string {
    const v = n % 100;
    const suffix = (v >= 11 && v <= 13) ? "th" : ([, "st", "nd", "rd"][n % 10] ?? "th");
    return n + suffix;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
        ? { r: parseInt(result[1]!, 16), g: parseInt(result[2]!, 16), b: parseInt(result[3]!, 16) }
        : { r: 30, g: 58, b: 95 };
}

function withAlpha(hex: string, alpha: number): string {
    // react-pdf supports rgba strings
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TraitRow({ label, value, primary }: { label: string; value: number | null; primary: string }) {
    return (
        <View style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#ccc" }}>
            <View style={{ flex: 1, borderRightWidth: 0.5, borderRightColor: "#ccc", padding: "1pt 2pt" }}>
                <Text style={{ fontSize: 6.5, fontFamily: "Inter", fontWeight: 400 }}>{label}</Text>
            </View>
            {[5, 4, 3, 2, 1].map((n) => (
                <View
                    key={n}
                    style={{
                        width: 14,
                        borderRightWidth: n > 1 ? 0.5 : 0,
                        borderRightColor: "#ccc",
                        backgroundColor: value === n ? withAlpha(primary, 0.13) : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "1pt",
                    }}
                >
                    <Text style={{
                        fontSize: 7,
                        fontFamily: "Inter",
                        fontWeight: value === n ? 900 : 400,
                        color: value === n ? primary : "#999",
                    }}>
                        {value === n ? "✓" : ""}
                    </Text>
                </View>
            ))}
        </View>
    );
}



function SectionHeader({ title, primary }: { title: string; primary: string }) {
    return (
        <View style={{ backgroundColor: primary, paddingVertical: 2, paddingHorizontal: 3, borderWidth: 0.75, borderColor: primary }}>
            <Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 900, color: "#fff", textAlign: "center", textTransform: "uppercase" }}>{title}</Text>
        </View>
    );
}

function ColHeader({ children, primary, width }: { children: string; primary: string; width?: number | string }) {
    return (
        <View style={{ backgroundColor: primary, borderRightWidth: 0.5, borderRightColor: withAlpha(primary, 0.5), paddingVertical: 2, paddingHorizontal: 1, width: width as any }}>
            <Text style={{ fontSize: 6, fontFamily: "Inter", fontWeight: 900, color: "#fff", textAlign: "center" }}>{children}</Text>
        </View>
    );
}

// ── Bar Chart using react-pdf SVG ─────────────────────────────────────────────
function BarChart({ scores, primary }: { scores: SubjectScore[]; primary: string }) {
    const BAR_W = 8;
    const GAP = 3;
    const CHART_H = 36;
    const TOP_PAD = 8;
    const LABEL_H = 18;
    const totalW = scores.length * (BAR_W + GAP) + GAP;
    const svgH = TOP_PAD + CHART_H + LABEL_H;

    return (
        <View style={{ marginTop: 4, borderWidth: 0.75, borderColor: primary, padding: "3pt 4pt 2pt" }}>
            <View style={{ backgroundColor: withAlpha(primary, 0.08), paddingVertical: 2, marginBottom: 3 }}>
                <Text style={{ fontSize: 6, fontFamily: "Inter", fontWeight: 900, color: primary, textAlign: "center", textTransform: "uppercase" }}>
                    Subject Performance Analysis
                </Text>
            </View>
            <Svg width={`${totalW}pt`} height={`${svgH}pt`} viewBox={`0 0 ${totalW} ${svgH}`} style={{ width: "100%" }}>
                {/* baseline */}
                <Line x1={0} y1={TOP_PAD + CHART_H} x2={totalW} y2={TOP_PAD + CHART_H} stroke="#ccc" strokeWidth={0.5} />
                {/* reference lines */}
                {[75, 50, 25].map((pct) => {
                    const ly = TOP_PAD + CHART_H - Math.round((pct / 100) * CHART_H);
                    return (
                        <React.Fragment key={pct}>
                            <Line x1={0} y1={ly} x2={totalW} y2={ly} stroke="#eee" strokeWidth={0.5} strokeDasharray="2,2" />
                            <SvgText x={totalW - 1} y={ly - 0.5} textAnchor="end" fill="#ccc" style={{ fontSize: 3, fontFamily: "Inter" }}>{pct}</SvgText>
                        </React.Fragment>
                    );
                })}
                {/* bars */}
                {scores.map((s, i) => {
                    const val = Math.min(s.total ?? 0, 100);
                    const barH = Math.round((val / 100) * CHART_H);
                    const x = GAP + i * (BAR_W + GAP);
                    const y = TOP_PAD + CHART_H - barH;
                    const labelX = x + BAR_W / 2;
                    const abbr = s.subjectName.substring(0, 5).toUpperCase();
                    return (
                        <React.Fragment key={s.subjectId}>
                            <Rect x={x} y={y} width={BAR_W} height={barH} fill={primary} opacity={0.85} rx={1} />
                            {val > 0 && (
                                <SvgText x={labelX} y={y - 1} textAnchor="middle" fill={primary} style={{ fontSize: 3.5, fontFamily: "Inter", fontWeight: "bold" }}>{val}</SvgText>
                            )}
                            <SvgText
                                textAnchor="end"
                                fill="#666"
                                transform={`translate(${labelX + 2},${TOP_PAD + CHART_H + 3}) rotate(-45)`}
                                style={{ fontSize: 3.5, fontFamily: "Inter" }}
                            >{abbr}</SvgText>
                        </React.Fragment>
                    );
                })}
            </Svg>
        </View>
    );
}

// ── Main ReportSheetPage component ────────────────────────────────────────────
function ReportSheetPage({ data, isFirst }: { data: ReportSheetProps; isFirst?: boolean }) {
    const primary = data.school.themePrimary || "#1e3a5f";
    const secondary = data.school.themeSecondary || "#c8a84b";
    const primaryLight = withAlpha(primary, 0.08);

    const fullName = `${data.student.lastName.toUpperCase()}, ${data.student.firstName.toUpperCase()}${data.student.middleName ? " " + data.student.middleName.toUpperCase() : ""}`;
    const sortedRules = [...data.gradingRules].sort((a, b) => b.minScore - a.minScore);

    // ── Styles scoped with theme colors ─────────────────────────────────────
    const cell = {
        borderWidth: 0.5,
        borderColor: "#bbb",
        padding: "1.5pt 2pt",
        fontSize: 7.5,
        fontFamily: "Inter" as const,
    };

    const traitHeaderRow = (
        <View style={{ flexDirection: "row", backgroundColor: primaryLight, borderBottomWidth: 0.5, borderBottomColor: "#ccc" }}>
            <View style={{ flex: 1, borderRightWidth: 0.5, borderRightColor: "#ccc", padding: "1pt 2pt" }}>
                <Text style={{ fontSize: 6 }}> </Text>
            </View>
            {[5, 4, 3, 2, 1].map((n) => (
                <View key={n} style={{ width: 14, borderRightWidth: n > 1 ? 0.5 : 0, borderRightColor: "#ccc", alignItems: "center", padding: "1pt" }}>
                    <Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 700, color: primary }}>{n}</Text>
                </View>
            ))}
        </View>
    );

    const mgtComments = data.managementComments ?? [];

    return (
        <Page
            size="A4"
            style={{ fontFamily: "Inter", fontSize: 8, color: "#111", backgroundColor: "#fff", padding: "19pt" }}
        >
            {/* ── Watermark ─────────────────────────────────────────────────── */}
            {data.school.logoUrl && (
                <Image
                    src={data.school.logoUrl}
                    style={{ position: "absolute", top: "25%", left: "25%", width: "50%", height: "50%", opacity: 0.1, objectFit: "contain" }}
                />
            )}

            {/* ── School Header ─────────────────────────────────────────────── */}
            <View style={{ flexDirection: "row", marginBottom: 4, alignItems: "center" }}>
                {/* Logo */}
                <View style={{ width: 60, height: 60, marginRight: 6 }}>
                    {data.school.logoUrl
                        ? <Image src={data.school.logoUrl} style={{ width: 60, height: 60, objectFit: "contain" }} />
                        : <View style={{ width: 60, height: 60, backgroundColor: primaryLight, borderWidth: 0.5, borderColor: withAlpha(primary, 0.2), alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ fontSize: 6, color: primary }}>LOGO</Text>
                        </View>
                    }
                </View>
                {/* School info */}
                <View style={{ flex: 1, alignItems: "center" }}>
                    <Text style={{ fontSize: 14, fontWeight: 900, color: primary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>{data.school.name}</Text>
                    {data.school.slogan && <Text style={{ fontSize: 8, fontWeight: 700, color: secondary, marginBottom: 1 }}>Motto: {data.school.slogan}</Text>}
                    {data.school.address && <Text style={{ fontSize: 7.5, fontWeight: 700, color: "#444", marginBottom: 1 }}>{data.school.address}</Text>}
                    {(data.school.telephone || data.school.email) && (
                        <Text style={{ fontSize: 7.5, fontWeight: 700, color: "#555" }}>
                            {data.school.telephone ? `Tel: ${data.school.telephone}` : ""}
                            {data.school.telephone && data.school.email ? "  |  " : ""}
                            {data.school.email ? `Email: ${data.school.email}` : ""}
                        </Text>
                    )}
                </View>
                {/* Passport photo */}
                <View style={{ width: 65, height: 80, borderWidth: 1.5, borderColor: secondary, marginLeft: 6, overflow: "hidden" }}>
                    {data.student.passportPhoto
                        ? <Image src={data.student.passportPhoto} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f5f5f5" }}>
                            <Text style={{ fontSize: 6, color: "#aaa" }}>PHOTO</Text>
                        </View>
                    }
                </View>
            </View>

            {/* ── Session Banner ─────────────────────────────────────────────── */}
            <View style={{ backgroundColor: primary, paddingVertical: 3, marginBottom: 4 }}>
                <Text style={{ fontSize: 8.5, fontWeight: 900, color: "#fff", textAlign: "center", letterSpacing: 0.5 }}>
                    {data.session.name} — {data.term.name.toUpperCase()} STUDENT'S PERFORMANCE REPORT
                </Text>
            </View>

            {/* ── Info Row: Personal | Attendance | Summary ──────────────────── */}
            <View style={{ flexDirection: "row", marginBottom: 4, borderWidth: 1, borderColor: primary }}>
                {/* Personal Data */}
                <View style={{ flex: 2.2, borderRightWidth: 1, borderRightColor: primary }}>
                    <View style={{ backgroundColor: primary, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 6.5, fontWeight: 900, color: "#fff", textAlign: "center" }}>PERSONAL DATA</Text>
                    </View>
                    {[
                        ["NAME:", fullName],
                        ["ADMN NO:", data.student.admissionNumber],
                        ["GENDER:", data.student.gender || "—"],
                        ["D.O.B.:", fmt(data.student.dateOfBirth)],
                        ["CLUB:", data.clubs.join(", ") || "—"],
                        ["PREFECTSHIP:", data.prefectRoles.join(", ") || "—"],
                        ["CLASS POST:", data.classPosition || "—"],
                    ].map(([label, val]) => (
                        <View key={label} style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#eee" }}>
                            <View style={{ width: 55, padding: "1pt 3pt" }}><Text style={{ fontSize: 7, fontWeight: 900 }}>{label}</Text></View>
                            <View style={{ flex: 1, padding: "1pt 3pt" }}><Text style={{ fontSize: 7, fontWeight: label === "NAME:" ? 900 : 700, color: label === "NAME:" ? primary : "#111" }}>{val}</Text></View>
                        </View>
                    ))}
                </View>

                {/* Attendance */}
                <View style={{ flex: 1.6, borderRightWidth: 1, borderRightColor: primary }}>
                    <View style={{ backgroundColor: primary, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 6.5, fontWeight: 900, color: "#fff", textAlign: "center" }}>ATTENDANCE</Text>
                    </View>
                    <View style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#eee" }}>
                        {["No of Times School Opened", "No of Times Present", "No of Times Absent"].map((h) => (
                            <View key={h} style={{ flex: 1, padding: "2pt 1pt", alignItems: "center" }}>
                                <Text style={{ fontSize: 5.5, fontWeight: 900, textAlign: "center" }}>{h}</Text>
                            </View>
                        ))}
                    </View>
                    <View style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#eee", marginBottom: 4 }}>
                        {[data.attendance.daysOpened || "—", data.attendance.daysPresent ?? "—", data.attendance.daysAbsent ?? "—"].map((v, i) => (
                            <View key={i} style={{ flex: 1, padding: "4pt 1pt", alignItems: "center" }}>
                                <Text style={{ fontSize: 12, fontWeight: 900, color: primary }}>{String(v)}</Text>
                            </View>
                        ))}
                    </View>
                    <View style={{ backgroundColor: withAlpha(secondary, 0.2), paddingVertical: 1, marginBottom: 3 }}>
                        <Text style={{ fontSize: 6, fontWeight: 900, textAlign: "center" }}>TERMINAL DURATION</Text>
                    </View>
                    <View style={{ flexDirection: "row" }}>
                        {[["Term Beginning", fmt(data.term.startDate)], ["Term Ending", fmt(data.term.endDate)]].map(([h, v]) => (
                            <View key={h} style={{ flex: 1, padding: "2pt 3pt", alignItems: "center" }}>
                                <Text style={{ fontSize: 6, fontWeight: 900, marginBottom: 2 }}>{h}</Text>
                                <Text style={{ fontSize: 7.5, fontWeight: 700 }}>{v}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Performance Summary */}
                <View style={{ flex: 1.6 }}>
                    <View style={{ backgroundColor: primary, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 6.5, fontWeight: 900, color: "#fff", textAlign: "center" }}>PERFORMANCE SUMMARY</Text>
                    </View>
                    {[
                        ["Total Score Obtainable:", `${data.summary.totalObtainable}.00`],
                        ["Total Score Obtained:", data.summary.totalObtained.toFixed(2)],
                        ["%TAGE", `${data.summary.percentage.toFixed(1)}%`],
                        ["Class Rank", data.summary.classPosition ? ordinal(data.summary.classPosition) : "—"],
                        ["CLASS SIZE", String(data.summary.classSize)],
                    ].map(([label, val]) => (
                        <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", padding: "2pt 4pt", borderBottomWidth: 0.5, borderBottomColor: "#eee" }}>
                            <Text style={{ fontSize: 7, fontWeight: 900 }}>{label}</Text>
                            <Text style={{ fontSize: 7, fontWeight: 900, color: primary }}>{val}</Text>
                        </View>
                    ))}
                </View>
            </View>

            {/* ── Main Body: Cognitive + Right Column ───────────────────────── */}
            <View style={{ flexDirection: "row", marginBottom: 4 }}>

                {/* LEFT — Cognitive Domain */}
                <View style={{ flex: 3.2, marginRight: 3 }}>
                    <SectionHeader title="Cognitive Domain" primary={primary} />
                    {/* Table header */}
                    <View style={{ flexDirection: "row", backgroundColor: primary }}>
                        <ColHeader primary={primary} width={14}>S/N</ColHeader>
                        <View style={{ flex: 1, backgroundColor: primary, borderRightWidth: 0.5, borderRightColor: withAlpha(primary, 0.5), padding: "2pt 3pt" }}>
                            <Text style={{ fontSize: 6, fontFamily: "Inter", fontWeight: 900, color: "#fff" }}>SUBJECTS</Text>
                        </View>
                        {["C.A.\n40", "EXAM\n60", "TOTAL\n100", "GRADE", "REMARK", "CL.AVG"].map((h) => (
                            <ColHeader key={h} primary={primary} width={h === "REMARK" ? 32 : 22}>{h}</ColHeader>
                        ))}
                    </View>
                    {/* Rows */}
                    {data.subjectScores.map((s, i) => (
                        <View key={s.subjectId} style={{ flexDirection: "row", backgroundColor: i % 2 === 0 ? "#fff" : primaryLight, borderBottomWidth: 0.5, borderBottomColor: "#ddd" }}>
                            <View style={{ ...cell, width: 14, alignItems: "center" }}><Text style={{ fontSize: 7, fontFamily: "Inter" }}>{i + 1}</Text></View>
                            <View style={{ ...cell, flex: 1 }}><Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 700, textTransform: "uppercase" }}>{s.subjectName}</Text></View>
                            {[s.ca, s.exam].map((v, vi) => (
                                <View key={vi} style={{ ...cell, width: 22, alignItems: "center" }}><Text style={{ fontSize: 7, fontFamily: "Inter" }}>{v ?? ""}</Text></View>
                            ))}
                            <View style={{ ...cell, width: 22, alignItems: "center" }}><Text style={{ fontSize: 7.5, fontFamily: "Inter", fontWeight: 900, color: primary }}>{s.total ?? ""}</Text></View>
                            <View style={{ ...cell, width: 22, alignItems: "center" }}><Text style={{ fontSize: 7.5, fontFamily: "Inter", fontWeight: 900, color: secondary }}>{s.grade}</Text></View>
                            <View style={{ ...cell, width: 32, alignItems: "center" }}><Text style={{ fontSize: 6.5, fontFamily: "Inter" }}>{s.remark}</Text></View>
                            <View style={{ ...cell, width: 22, alignItems: "center" }}><Text style={{ fontSize: 7, fontFamily: "Inter" }}>{s.classAvg ?? ""}</Text></View>
                        </View>
                    ))}

                    {/* Bar Chart */}
                    <BarChart scores={data.subjectScores} primary={primary} />
                </View>

                {/* RIGHT — Affective + Psychomotor + Grade Scale + Rating */}
                <View style={{ flex: 2 }}>
                    {/* Affective Domain */}
                    <SectionHeader title="Affective Domain" primary={primary} />
                    <View style={{ borderWidth: 0.75, borderColor: primary, marginBottom: 3 }}>
                        {traitHeaderRow}
                        {AFFECTIVE_LABELS.map((t) => (
                            <TraitRow key={t.key} label={t.label} value={data.affective[t.key] ?? null} primary={primary} />
                        ))}
                    </View>

                    {/* Psychomotor Skills */}
                    <SectionHeader title="Psychomotor Skills" primary={primary} />
                    <View style={{ borderWidth: 0.75, borderColor: primary, marginBottom: 3 }}>
                        {traitHeaderRow}
                        {PSYCHOMOTOR_LABELS.map((t) => (
                            <TraitRow key={t.key} label={t.label} value={data.psychomotor[t.key] ?? null} primary={primary} />
                        ))}
                    </View>

                    {/* Academic Logic Setting */}
                    <SectionHeader title="Academic Logic Setting" primary={primary} />
                    <View style={{ borderWidth: 0.75, borderColor: primary, marginBottom: 3 }}>
                        <View style={{ flexDirection: "row", backgroundColor: primaryLight, borderBottomWidth: 0.5, borderBottomColor: "#ccc" }}>
                            {["GRD", "RANGE", "REMARK"].map((h) => (
                                <View key={h} style={{ flex: h === "GRD" ? 0.6 : 1, padding: "1.5pt 2pt", borderRightWidth: h !== "REMARK" ? 0.5 : 0, borderRightColor: "#ccc" }}>
                                    <Text style={{ fontSize: 6.5, fontFamily: "Inter", fontWeight: 900, color: primary, textAlign: "center" }}>{h}</Text>
                                </View>
                            ))}
                        </View>
                        {sortedRules.map((r, i) => (
                            <View key={i} style={{ flexDirection: "row", backgroundColor: i % 2 === 0 ? "#fff" : primaryLight, borderBottomWidth: 0.5, borderBottomColor: "#eee" }}>
                                <View style={{ flex: 0.6, padding: "1pt 2pt", borderRightWidth: 0.5, borderRightColor: "#ccc", alignItems: "center" }}>
                                    <Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 900, color: primary }}>{r.grade}</Text>
                                </View>
                                <View style={{ flex: 1, padding: "1pt 2pt", borderRightWidth: 0.5, borderRightColor: "#ccc" }}>
                                    <Text style={{ fontSize: 6.5, fontFamily: "Inter", fontWeight: 700 }}>{r.minScore}–{r.maxScore}%</Text>
                                </View>
                                <View style={{ flex: 1, padding: "1pt 2pt" }}>
                                    <Text style={{ fontSize: 6.5, fontFamily: "Inter", fontWeight: 800 }}>{r.remark}</Text>
                                </View>
                            </View>
                        ))}
                        {sortedRules.length === 0 && (
                            <View style={{ padding: 4 }}><Text style={{ fontSize: 6.5, color: "#aaa", textAlign: "center" }}>No grade rules defined</Text></View>
                        )}
                    </View>

                    {/* Rating Indices */}
                    <View style={{ backgroundColor: primaryLight, borderWidth: 0.75, borderColor: withAlpha(primary, 0.2), padding: "5pt 4pt", flex: 1 }}>
                        <Text style={{ fontSize: 6.5, fontFamily: "Inter", fontWeight: 900, color: primary, marginBottom: 3 }}>Rating Indices</Text>
                        {RATING_INDICES.map((r) => (
                            <View key={r.n} style={{ flexDirection: "row", marginBottom: 2 }}>
                                <Text style={{ fontSize: 6, fontFamily: "Inter", fontWeight: 900, color: primary, marginRight: 2 }}>{r.n}</Text>
                                <Text style={{ fontSize: 6, fontFamily: "Inter", color: "#444", flex: 1 }}>— {r.text}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            </View>

            {/* ── Comments ──────────────────────────────────────────────────── */}
            <View style={{ borderWidth: 1, borderColor: primary, marginBottom: 4 }}>
                {/* Teacher row — full width */}
                <View style={{ padding: "4pt 6pt", borderBottomWidth: mgtComments.length > 0 ? 0.5 : 0, borderBottomColor: "#bbb" }}>
                    <Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 900, color: primary, marginBottom: 2 }}>Class Teacher's Remark</Text>
                    <Text style={{ fontSize: 7.5, fontFamily: "Inter", fontStyle: "italic", color: "#333" }}>{data.teacherComment || "—"}</Text>
                </View>
                {/* Management comments in pairs */}
                {Array.from({ length: Math.ceil(mgtComments.length / 2) }, (_, rowIdx) => {
                    const c1 = mgtComments[rowIdx * 2];
                    const c2 = mgtComments[rowIdx * 2 + 1];
                    return (
                        <View key={rowIdx} style={{ flexDirection: "row", borderTopWidth: 0.5, borderTopColor: "#bbb" }}>
                            {[c1, c2].map((c, ci) => c ? (
                                <View key={ci} style={{ flex: 1, padding: "4pt 6pt", borderRightWidth: ci === 0 && c2 ? 0.5 : 0, borderRightColor: "#bbb" }}>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 7, fontFamily: "Inter", fontWeight: 900, color: primary, marginBottom: 2 }}>{c.name || "Remark"}</Text>
                                            <Text style={{ fontSize: 7.5, fontFamily: "Inter", fontStyle: "italic", color: "#333" }}>{c.content || "—"}</Text>
                                        </View>
                                        {(c.commenterName || c.signatureUrl) && (
                                            <View style={{ alignItems: "flex-end", marginLeft: 6, minWidth: 45 }}>
                                                {c.signatureUrl && <Image src={c.signatureUrl} style={{ height: 20, width: 45, objectFit: "contain" }} />}
                                                {c.commenterName && (
                                                    <Text style={{ fontSize: 6, fontFamily: "Inter", fontWeight: 700, color: "#555", marginTop: 2, textAlign: "right" }}>{c.commenterName}</Text>
                                                )}
                                            </View>
                                        )}
                                    </View>
                                </View>
                            ) : <View key={ci} style={{ flex: 1 }} />)}
                        </View>
                    );
                })}
            </View>

            {/* ── Footer ────────────────────────────────────────────────────── */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: primary, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: primaryLight }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ fontSize: 7.5, fontFamily: "Inter", fontWeight: 900, color: primary }}>Promotion Status: </Text>
                    <Text style={{
                        fontSize: 7.5, fontFamily: "Inter", fontWeight: 700,
                        color: data.summary.isThirdTerm
                            ? (data.summary.isPromoted ? "#15803d" : "#b91c1c")
                            : "#92400e"
                    }}>
                        {data.summary.isThirdTerm
                            ? (data.summary.isPromoted ? "Promoted to Next Class" : "Repeat the class")
                            : "Pending"}
                    </Text>
                    {data.school.nextTermDate && (
                        <>
                            <Text style={{ fontSize: 7.5, fontFamily: "Inter", fontWeight: 900, color: primary, marginLeft: 12 }}>Next Term Begins: </Text>
                            <Text style={{ fontSize: 7.5, fontFamily: "Inter", fontWeight: 700 }}>{data.school.nextTermDate}</Text>
                        </>
                    )}
                </View>
                <Text style={{ fontSize: 6.5, fontFamily: "Inter", color: "#888" }}>Print Date: {new Date().toLocaleDateString("en-GB")}</Text>
            </View>
        </Page>
    );
}

// Need to reference traitHeaderRow inside the component — move it inline
// Fix: use a local variable approach in the page component above
// (The traitHeaderRow variable is defined inside ReportSheetPage scope - this is fine)

// ── Main exported Document ────────────────────────────────────────────────────
export function ReportSheetPDF({ reports }: { reports: ReportSheetProps[] }) {
    return (
        <Document title="Student Report Sheets" author="SchMgtPortal" creator="GenAlpha EdTech Solution">
            {reports.map((data, i) => (
                <ReportSheetPage key={data.student.admissionNumber + i} data={data} isFirst={i === 0} />
            ))}
        </Document>
    );
}
