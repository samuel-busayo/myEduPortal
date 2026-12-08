import React from "react";
import path from "path";
import {
    Circle,
    Document,
    Font,
    Image,
    Line,
    Page,
    Rect,
    Svg,
    Text,
    Text as SvgText,
    View,
} from "@react-pdf/renderer";
import {
    AFFECTIVE_LABELS,
    PSYCHOMOTOR_LABELS,
    RATING_INDICES,
    abbreviateSubject,
    fmtReportDate,
    getGradeBadgePalette,
    getReadableAccentTextColor,
    ordinal,
    withAlpha,
    type ReportSheetProps,
    type SubjectScore,
} from "@/lib/report-sheet-types";

export type { ReportSheetProps, SubjectScore };

const FONT_DIR = path.join(process.cwd(), "public", "fonts", "inter");
Font.register({
    family: "Inter",
    fonts: [
        { src: path.join(FONT_DIR, "Inter-Regular.ttf"), fontWeight: 400 },
        { src: path.join(FONT_DIR, "Inter-Bold.ttf"), fontWeight: 700 },
        { src: path.join(FONT_DIR, "Inter-Black.ttf"), fontWeight: 900 },
    ],
});

function TraitPillRow({
    label,
    value,
    primary,
    compact,
}: {
    label: string;
    value: number | null;
    primary: string;
    compact?: boolean;
}) {
    const boxSize = compact ? 10 : 12;
    return (
        <View
            style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: compact ? 1.5 : 2.2,
                paddingHorizontal: 5,
                borderBottomWidth: 0.5,
                borderBottomColor: "#f1f5f9",
            }}
        >
            <Text style={{ fontSize: compact ? 6 : 6.5, fontFamily: "Inter", fontWeight: 700, color: "#334155" }}>
                {label}
            </Text>
            <View style={{ flexDirection: "row", gap: 2 }}>
                {[5, 4, 3, 2, 1].map((n) => {
                    const active = value === n;
                    return (
                        <View
                            key={n}
                            style={{
                                width: boxSize,
                                height: boxSize,
                                borderRadius: 2.5,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: active ? primary : "#f8fafc",
                                borderWidth: 0.5,
                                borderColor: active ? primary : "#e2e8f0",
                            }}
                        >
                            <Text
                                style={{
                                    fontSize: compact ? 5.5 : 6,
                                    fontFamily: "Inter",
                                    fontWeight: active ? 900 : 400,
                                    color: active ? "#fff" : "#cbd5e1",
                                }}
                            >
                                {active ? String(n) : "·"}
                            </Text>
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

function PdfSubjectComparisonChart({
    scores,
    primary,
    secondary,
    isThird,
    isDense,
}: {
    scores: SubjectScore[];
    primary: string;
    secondary: string;
    isThird: boolean;
    isDense: boolean;
}) {
    const count = Math.max(scores.length, 1);
    const svgW = isThird ? 310 : 330;
    const chartTop = 10;
    const chartH = isThird ? 34 : isDense ? 42 : 54;
    const labelPad = isDense || isThird ? 22 : 16;
    const svgH = chartTop + chartH + labelPad;
    const slotW = (svgW - 22) / count;
    const barW = Math.max(5.5, Math.min(13, slotW * 0.56));
    const useAngled = isDense || isThird || count >= 11;

    return (
        <Svg
            width={`${svgW}pt`}
            height={`${svgH}pt`}
            viewBox={`0 0 ${svgW} ${svgH}`}
            style={{ width: "100%" }}
        >
            {[25, 50, 75, 100].map((pct) => {
                const y = chartTop + chartH - (pct / 100) * chartH;
                return (
                    <React.Fragment key={pct}>
                        <Line
                            x1={18}
                            y1={y}
                            x2={svgW}
                            y2={y}
                            stroke={pct === 50 ? "#cbd5e1" : "#e2e8f0"}
                            strokeWidth={0.5}
                            strokeDasharray={pct < 100 ? "2,2" : undefined}
                        />
                        <SvgText
                            x={15}
                            y={y + 1.5}
                            textAnchor="end"
                            fill="#94a3b8"
                            style={{ fontSize: 5, fontFamily: "Inter", fontWeight: 700 }}
                        >
                            {pct}
                        </SvgText>
                    </React.Fragment>
                );
            })}
            <Line
                x1={18}
                y1={chartTop + chartH}
                x2={svgW}
                y2={chartTop + chartH}
                stroke="#94a3b8"
                strokeWidth={0.75}
            />
            {scores.map((s, i) => {
                const val = Math.min(
                    Math.max(
                        (isThird ? s.cumulativeAverage : s.total) ?? s.total ?? 0,
                        0
                    ),
                    100
                );
                const avgVal = Math.min(
                    Math.max(
                        (isThird ? s.cumulativeClassAvg : s.classAvg) ?? s.classAvg ?? 0,
                        0
                    ),
                    100
                );
                const cx = 20 + i * slotW + slotW / 2;
                const bH = (val / 100) * chartH;
                const by = chartTop + chartH - bH;
                const avgY = chartTop + chartH - (avgVal / 100) * chartH;
                const abbr = abbreviateSubject(s.subjectName);

                return (
                    <React.Fragment key={s.subjectId + i}>
                        <Rect
                            x={cx - barW / 2}
                            y={by}
                            width={barW}
                            height={bH}
                            fill={primary}
                            opacity={0.9}
                            rx={1.5}
                        />
                        {val > 0 && (
                            <SvgText
                                x={cx}
                                y={by - 2}
                                textAnchor="middle"
                                fill={primary}
                                style={{
                                    fontSize: isDense || isThird ? 4.8 : 5.8,
                                    fontFamily: "Inter",
                                    fontWeight: 700,
                                }}
                            >
                                {Math.round(val)}
                            </SvgText>
                        )}
                        {avgVal > 0 && (
                            <Circle
                                cx={cx}
                                cy={avgY}
                                r={isDense || isThird ? 1.8 : 2.3}
                                fill={secondary}
                                stroke="#ffffff"
                                strokeWidth={0.6}
                            />
                        )}
                        {useAngled ? (
                            <SvgText
                                textAnchor="end"
                                fill="#475569"
                                transform={`translate(${cx + 1.5},${chartTop + chartH + 5}) rotate(-38)`}
                                style={{ fontSize: 4.8, fontFamily: "Inter", fontWeight: 700 }}
                            >
                                {abbr}
                            </SvgText>
                        ) : (
                            <SvgText
                                x={cx}
                                y={chartTop + chartH + 8}
                                textAnchor="middle"
                                fill="#475569"
                                style={{ fontSize: 5.5, fontFamily: "Inter", fontWeight: 700 }}
                            >
                                {abbr}
                            </SvgText>
                        )}
                    </React.Fragment>
                );
            })}
        </Svg>
    );
}

function ReportSheetPage({ data }: { data: ReportSheetProps }) {
    const primary = data.school.themePrimary || "#1e3a5f";
    const secondary = data.school.themeSecondary || "#c8a84b";
    const primarySoft = withAlpha(primary, 0.05);
    const primaryMid = withAlpha(primary, 0.13);
    const secondarySoft = withAlpha(secondary, 0.16);
    const accentText = getReadableAccentTextColor(secondary);

    const isThird = Boolean(data.summary.isThirdTerm || data.term.isThirdTerm);
    const isDense = data.subjectScores.length >= 14;

    const fullName = `${data.student.lastName.toUpperCase()}, ${data.student.firstName.toUpperCase()}${
        data.student.middleName ? " " + data.student.middleName.toUpperCase() : ""
    }`;
    const classLabel = [data.student.className, data.student.classArmName]
        .filter(Boolean)
        .join(" · ");
    const sortedRules = [...data.gradingRules].sort((a, b) => b.minScore - a.minScore);

    const effectiveAvg = isThird
        ? data.summary.annualAverage ?? data.summary.percentage
        : data.summary.percentage;
    const effectiveGrade = isThird
        ? data.summary.annualGrade ?? data.summary.grade
        : data.summary.grade;
    const overallBadge = getGradeBadgePalette(effectiveGrade);

    const attPct =
        data.attendance.daysOpened > 0 && data.attendance.daysPresent !== null
            ? Math.round((data.attendance.daysPresent / data.attendance.daysOpened) * 1000) / 10
            : null;

    const numericSubs = data.subjectScores
        .map((sub) => ({
            score: isThird ? (sub.cumulativeAverage ?? sub.total) : sub.total,
            sub,
        }))
        .filter(
            (x): x is { score: number; sub: SubjectScore } =>
                x.score !== null && x.score !== undefined
        );
    const sortedByPerf = [...numericSubs].sort((a, b) => b.score - a.score);
    const bestSubject = sortedByPerf[0];
    const lowestSubject = sortedByPerf[sortedByPerf.length - 1];
    const passedCount = numericSubs.filter((x) => x.score >= 50).length;

    const mgtComments = (data.managementComments ?? []).slice(0, 2);
    const rowPadY = isDense || isThird ? 1.8 : 2.8;
    const rowFont = isDense || isThird ? 6.1 : 6.7;

    return (
        <Page
            size="A4"
            style={{
                fontFamily: "Inter",
                fontSize: 7.5,
                color: "#0f172a",
                backgroundColor: "#fff",
                padding: 0,
            }}
        >
            {/* Top Brand Accent Bar */}
            <View style={{ flexDirection: "row", height: 3.5, width: "100%" }}>
                <View style={{ width: "72%", backgroundColor: primary }} />
                <View style={{ width: "28%", backgroundColor: secondary }} />
            </View>

            {/* Watermark */}
            {data.school.logoUrl && (
                <Image
                    src={data.school.logoUrl}
                    style={{
                        position: "absolute",
                        top: "26%",
                        left: "25%",
                        width: "50%",
                        height: "48%",
                        opacity: 0.08,
                        objectFit: "contain",
                    }}
                />
            )}

            <View
                style={{
                    paddingVertical: isDense ? 14 : 20,
                    paddingHorizontal: isDense ? 18 : 24,
                    gap: isDense ? 5 : 7,
                }}
            >
                {/* Executive School Masthead */}
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        paddingBottom: isDense ? 5 : 7,
                        borderBottomWidth: 1,
                        borderBottomColor: primaryMid,
                    }}
                >
                    <View
                        style={{
                            width: isDense ? 44 : 52,
                            height: isDense ? 44 : 52,
                            borderRadius: 9,
                            backgroundColor: primarySoft,
                            borderWidth: 0.75,
                            borderColor: primaryMid,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        {data.school.logoUrl ? (
                            <Image
                                src={data.school.logoUrl}
                                style={{ width: isDense ? 36 : 44, height: isDense ? 36 : 44, objectFit: "contain" }}
                            />
                        ) : (
                            <Text style={{ fontSize: 6, fontWeight: 700, color: primary }}>LOGO</Text>
                        )}
                    </View>

                    <View style={{ flex: 1, alignItems: "center" }}>
                        <Text
                            style={{
                                fontSize: isDense ? 13 : 14.5,
                                fontWeight: 900,
                                color: primary,
                                textTransform: "uppercase",
                                letterSpacing: 0.5,
                                textAlign: "center",
                            }}
                        >
                            {data.school.name}
                        </Text>
                        {data.school.slogan && (
                            <View
                                style={{
                                    marginTop: 2,
                                    paddingVertical: 1.5,
                                    paddingHorizontal: 8,
                                    borderRadius: 99,
                                    backgroundColor: secondarySoft,
                                }}
                            >
                                <Text style={{ fontSize: 6.5, fontWeight: 700, color: accentText }}>
                                    MOTTO: {data.school.slogan}
                                </Text>
                            </View>
                        )}
                        {data.school.address && (
                            <Text style={{ fontSize: 6.5, fontWeight: 700, color: "#475569", marginTop: 2, textAlign: "center" }}>
                                {data.school.address}
                            </Text>
                        )}
                        {(data.school.telephone || data.school.email) && (
                            <Text style={{ fontSize: 6.2, fontWeight: 400, color: "#64748b", marginTop: 1, textAlign: "center" }}>
                                {data.school.telephone ? `Tel: ${data.school.telephone}` : ""}
                                {data.school.telephone && data.school.email ? "  •  " : ""}
                                {data.school.email || ""}
                            </Text>
                        )}
                    </View>

                    <View
                        style={{
                            width: isDense ? 48 : 58,
                            height: isDense ? 58 : 70,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: primaryMid,
                            backgroundColor: "#f8fafc",
                            overflow: "hidden",
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        {data.student.passportPhoto ? (
                            <Image
                                src={data.student.passportPhoto}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                        ) : (
                            <Text style={{ fontSize: 6, fontWeight: 700, color: "#94a3b8" }}>PHOTO</Text>
                        )}
                    </View>
                </View>

                {/* Term & Class Banner */}
                <View
                    style={{
                        backgroundColor: primary,
                        borderRadius: 6,
                        paddingVertical: isDense ? 3.5 : 4.5,
                        paddingHorizontal: 9,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                    }}
                >
                    <Text style={{ fontSize: isDense ? 7 : 7.8, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>
                        {data.session.name} Academic Session — {data.term.name} Performance Report
                    </Text>
                    <View
                        style={{
                            backgroundColor: secondary,
                            borderRadius: 4,
                            paddingVertical: 1.5,
                            paddingHorizontal: 6,
                        }}
                    >
                        <Text style={{ fontSize: 6.5, fontWeight: 900, color: "#0f172a", textTransform: "uppercase" }}>
                            {classLabel || `${data.subjectScores.length} Subjects`}
                            {classLabel && isDense ? ` · ${data.subjectScores.length} SUBJ` : ""}
                        </Text>
                    </View>
                </View>

                {/* KPI Strip */}
                {isThird ? (
                    <View style={{ flexDirection: "row", gap: 5 }}>
                        <View
                            style={{
                                flex: 1.3,
                                borderRadius: 6,
                                borderWidth: 0.75,
                                borderColor: primaryMid,
                                backgroundColor: primarySoft,
                                paddingVertical: 4,
                                paddingHorizontal: 6,
                            }}
                        >
                            <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                Annual Cumulative Avg
                            </Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 }}>
                                <Text style={{ fontSize: 11.5, fontWeight: 900, color: primary }}>
                                    {effectiveAvg.toFixed(1)}%
                                </Text>
                                <View
                                    style={{
                                        backgroundColor: overallBadge.bg,
                                        borderWidth: 0.5,
                                        borderColor: overallBadge.border,
                                        borderRadius: 99,
                                        paddingVertical: 0.5,
                                        paddingHorizontal: 4,
                                    }}
                                >
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: overallBadge.fg }}>
                                        {effectiveGrade}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        {[
                            {
                                label: "1st Term Avg",
                                value:
                                    data.summary.firstTermAverage !== null &&
                                    data.summary.firstTermAverage !== undefined
                                        ? `${data.summary.firstTermAverage.toFixed(1)}%`
                                        : "—",
                                color: "#334155",
                            },
                            {
                                label: "2nd Term Avg",
                                value:
                                    data.summary.secondTermAverage !== null &&
                                    data.summary.secondTermAverage !== undefined
                                        ? `${data.summary.secondTermAverage.toFixed(1)}%`
                                        : "—",
                                color: "#334155",
                            },
                            {
                                label: "3rd Term Avg",
                                value: `${data.summary.percentage.toFixed(1)}%`,
                                color: primary,
                            },
                            {
                                label: "Annual Position",
                                value: data.summary.classPosition
                                    ? `${ordinal(data.summary.classPosition)} of ${data.summary.classSize}`
                                    : `— / ${data.summary.classSize}`,
                                color: primary,
                            },
                        ].map((item) => (
                            <View
                                key={item.label}
                                style={{
                                    flex: 0.9,
                                    borderRadius: 6,
                                    borderWidth: 0.75,
                                    borderColor: "#e2e8f0",
                                    backgroundColor: "#fff",
                                    paddingVertical: 4,
                                    paddingHorizontal: 6,
                                }}
                            >
                                <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                    {item.label}
                                </Text>
                                <Text style={{ fontSize: 9.5, fontWeight: 900, color: item.color, marginTop: 2 }}>
                                    {item.value}
                                </Text>
                            </View>
                        ))}
                    </View>
                ) : (
                    <View style={{ flexDirection: "row", gap: 5 }}>
                        <View
                            style={{
                                flex: 1.15,
                                borderRadius: 6,
                                borderWidth: 0.75,
                                borderColor: primaryMid,
                                backgroundColor: primarySoft,
                                paddingVertical: isDense ? 4 : 5,
                                paddingHorizontal: 7,
                            }}
                        >
                            <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                Overall Average
                            </Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 }}>
                                <Text style={{ fontSize: isDense ? 12 : 13.5, fontWeight: 900, color: primary }}>
                                    {data.summary.percentage.toFixed(1)}%
                                </Text>
                                <View
                                    style={{
                                        backgroundColor: overallBadge.bg,
                                        borderWidth: 0.5,
                                        borderColor: overallBadge.border,
                                        borderRadius: 99,
                                        paddingVertical: 0.5,
                                        paddingHorizontal: 4.5,
                                    }}
                                >
                                    <Text style={{ fontSize: 6.2, fontWeight: 900, color: overallBadge.fg }}>
                                        {effectiveGrade}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        <View
                            style={{
                                flex: 1,
                                borderRadius: 6,
                                borderWidth: 0.75,
                                borderColor: "#e2e8f0",
                                backgroundColor: "#fff",
                                paddingVertical: isDense ? 4 : 5,
                                paddingHorizontal: 7,
                            }}
                        >
                            <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                Cumulative Score
                            </Text>
                            <Text style={{ fontSize: isDense ? 10 : 11, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
                                {data.summary.totalObtained.toFixed(1)} / {data.summary.totalObtainable}
                            </Text>
                        </View>
                        <View
                            style={{
                                flex: 1,
                                borderRadius: 6,
                                borderWidth: 0.75,
                                borderColor: "#e2e8f0",
                                backgroundColor: "#fff",
                                paddingVertical: isDense ? 4 : 5,
                                paddingHorizontal: 7,
                            }}
                        >
                            <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                Class Standing
                            </Text>
                            <Text style={{ fontSize: isDense ? 10 : 11, fontWeight: 900, color: primary, marginTop: 2 }}>
                                {data.summary.classPosition ? ordinal(data.summary.classPosition) : "—"} of{" "}
                                {data.summary.classSize}
                            </Text>
                        </View>
                        <View
                            style={{
                                flex: 0.95,
                                borderRadius: 6,
                                borderWidth: 0.75,
                                borderColor: "#e2e8f0",
                                backgroundColor: "#fff",
                                paddingVertical: isDense ? 4 : 5,
                                paddingHorizontal: 7,
                            }}
                        >
                            <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                Subjects Passed
                            </Text>
                            <Text style={{ fontSize: isDense ? 10 : 11, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
                                {passedCount} of {data.subjectScores.length}
                            </Text>
                        </View>
                    </View>
                )}

                {/* Student Profile + Attendance Analysis Bar (Strictly Times Opened / Present / Absent — no dates) */}
                <View
                    style={{
                        borderRadius: 6,
                        borderWidth: 0.75,
                        borderColor: "#e2e8f0",
                        backgroundColor: "#f8fafc",
                        paddingVertical: isDense || isThird ? 4 : 5.5,
                        paddingHorizontal: 8,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                    }}
                >
                    <View style={{ flex: 1.4 }}>
                        <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                            Student Name
                        </Text>
                        <Text style={{ fontSize: 8, fontWeight: 900, color: primary }}>{fullName}</Text>
                        <Text style={{ fontSize: 6.3, color: "#475569", marginTop: 1 }}>
                            Admission No: {data.student.admissionNumber}  •  Gender: {data.student.gender || "—"}
                        </Text>
                    </View>

                    <View style={{ flex: 0.95, gap: 1.5 }}>
                        <Text style={{ fontSize: 6.3, color: "#334155" }}>
                            <Text style={{ fontWeight: 700 }}>D.O.B.: </Text>
                            {fmtReportDate(data.student.dateOfBirth)}
                        </Text>
                        <Text style={{ fontSize: 6.3, color: "#334155" }}>
                            <Text style={{ fontWeight: 700 }}>Club: </Text>
                            {data.clubs.join(", ") || "—"}
                        </Text>
                        <Text style={{ fontSize: 6.3, color: "#334155" }}>
                            <Text style={{ fontWeight: 700 }}>Leadership: </Text>
                            {data.prefectRoles.join(", ") || "—"}
                            {data.classPosition ? ` (${data.classPosition})` : ""}
                        </Text>
                    </View>

                    <View
                        style={{
                            flex: 1.15,
                            borderLeftWidth: 0.75,
                            borderLeftColor: "#cbd5e1",
                            paddingLeft: 8,
                        }}
                    >
                        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                            <Text style={{ fontSize: 5.5, fontWeight: 900, color: primary, textTransform: "uppercase" }}>
                                Attendance Analysis
                            </Text>
                            {attPct !== null && (
                                <Text style={{ fontSize: 5.5, fontWeight: 900, color: "#059669" }}>{attPct}%</Text>
                            )}
                        </View>
                        <View style={{ flexDirection: "row", gap: 3 }}>
                            {[
                                { label: "Opened", val: String(data.attendance.daysOpened || "—"), bg: "#fff", border: "#e2e8f0", lColor: "#64748b", vColor: "#0f172a" },
                                { label: "Present", val: String(data.attendance.daysPresent ?? "—"), bg: "#ecfdf5", border: "#a7f3d0", lColor: "#065f46", vColor: "#059669" },
                                { label: "Absent", val: String(data.attendance.daysAbsent ?? "—"), bg: "#fef2f2", border: "#fecaca", lColor: "#991b1b", vColor: "#dc2626" },
                            ].map((box) => (
                                <View
                                    key={box.label}
                                    style={{
                                        flex: 1,
                                        backgroundColor: box.bg,
                                        borderWidth: 0.5,
                                        borderColor: box.border,
                                        borderRadius: 4,
                                        paddingVertical: 2,
                                        alignItems: "center",
                                    }}
                                >
                                    <Text style={{ fontSize: 5, fontWeight: 700, color: box.lColor, textTransform: "uppercase" }}>
                                        {box.label}
                                    </Text>
                                    <Text style={{ fontSize: 8.5, fontWeight: 900, color: box.vColor }}>{box.val}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>

                {/* Main Cognitive + Traits Block */}
                {isThird ? (
                    <>
                        {/* Full-Width 3rd Term Cumulative Table */}
                        <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden" }}>
                            <View
                                style={{
                                    backgroundColor: primary,
                                    paddingVertical: 3,
                                    paddingHorizontal: 7,
                                    flexDirection: "row",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                }}
                            >
                                <Text style={{ fontSize: 6.8, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>
                                    Third Term &amp; Annual Cumulative Academic Analysis
                                </Text>
                                <Text style={{ fontSize: 5.8, color: "#e2e8f0" }}>
                                    1st + 2nd + 3rd Terms Cumulative Breakdown
                                </Text>
                            </View>

                            {/* Grouped Subheaders */}
                            <View style={{ flexDirection: "row", backgroundColor: "#e2e8f0", borderBottomWidth: 0.5, borderBottomColor: "#cbd5e1" }}>
                                <View style={{ flex: 2.4, padding: "2pt 4pt", borderRightWidth: 0.5, borderRightColor: "#cbd5e1" }}>
                                    <Text style={{ fontSize: 5.5, fontWeight: 900, color: "#0f172a" }}>SUBJECT</Text>
                                </View>
                                <View style={{ flex: 1.9, padding: "2pt 3pt", backgroundColor: primaryMid, borderRightWidth: 0.5, borderRightColor: "#cbd5e1", alignItems: "center" }}>
                                    <Text style={{ fontSize: 5.5, fontWeight: 900, color: primary }}>CURRENT TERM (3RD)</Text>
                                </View>
                                <View style={{ flex: 4.5, padding: "2pt 3pt", backgroundColor: secondarySoft, alignItems: "center" }}>
                                    <Text style={{ fontSize: 5.5, fontWeight: 900, color: accentText }}>SESSION CUMULATIVE (1ST + 2ND + 3RD)</Text>
                                </View>
                            </View>

                            {/* Column Headers */}
                            <View style={{ flexDirection: "row", backgroundColor: "#f1f5f9", borderBottomWidth: 0.5, borderBottomColor: "#cbd5e1" }}>
                                <View style={{ width: 16, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                    <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#334155" }}>#</Text>
                                </View>
                                <View style={{ flex: 2.1, padding: `${rowPadY}pt 3pt`, borderRightWidth: 0.5, borderRightColor: "#cbd5e1" }}>
                                    <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#334155" }}>SUBJECT TITLE</Text>
                                </View>
                                {[
                                    { label: "CA", flex: 0.55 },
                                    { label: "EXAM", flex: 0.6 },
                                    { label: "3RD", flex: 0.65, borderRight: true },
                                    { label: "1ST", flex: 0.55 },
                                    { label: "2ND", flex: 0.55 },
                                    { label: "CUM.TOT", flex: 0.72 },
                                    { label: "CUM.AVG", flex: 0.72 },
                                    { label: "GRD", flex: 0.55 },
                                    { label: "CL.AVG", flex: 0.65 },
                                    { label: "REMARK", flex: 0.9, left: true },
                                ].map((col) => (
                                    <View
                                        key={col.label}
                                        style={{
                                            flex: col.flex,
                                            padding: `${rowPadY}pt 2pt`,
                                            alignItems: col.left ? "flex-start" : "center",
                                            borderRightWidth: col.borderRight ? 0.5 : 0,
                                            borderRightColor: "#cbd5e1",
                                        }}
                                    >
                                        <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#334155" }}>{col.label}</Text>
                                    </View>
                                ))}
                            </View>

                            {/* Rows */}
                            {data.subjectScores.map((sub, i) => {
                                const evalScore = sub.cumulativeAverage ?? sub.total;
                                const refAvg = sub.cumulativeClassAvg ?? sub.classAvg;
                                const aboveAvg =
                                    evalScore !== null &&
                                    evalScore !== undefined &&
                                    refAvg !== null &&
                                    refAvg !== undefined
                                        ? evalScore >= refAvg
                                        : null;
                                const g = sub.cumulativeGrade ?? sub.grade;
                                const r = sub.cumulativeRemark ?? sub.remark;
                                const badge = getGradeBadgePalette(g);

                                return (
                                    <View
                                        key={sub.subjectId}
                                        style={{
                                            flexDirection: "row",
                                            alignItems: "center",
                                            backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                            borderBottomWidth: 0.5,
                                            borderBottomColor: "#e2e8f0",
                                        }}
                                    >
                                        <View style={{ width: 16, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont, color: "#64748b" }}>{i + 1}</Text>
                                        </View>
                                        <View style={{ flex: 2.1, padding: `${rowPadY}pt 3pt`, borderRightWidth: 0.5, borderRightColor: "#e2e8f0" }}>
                                            <Text style={{ fontSize: rowFont, fontWeight: 700, color: "#0f172a", textTransform: "uppercase" }}>
                                                {sub.subjectName}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 0.55, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont }}>{sub.ca ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.6, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont }}>{sub.exam ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.65, padding: `${rowPadY}pt 1pt`, alignItems: "center", borderRightWidth: 0.5, borderRightColor: "#e2e8f0" }}>
                                            <Text style={{ fontSize: rowFont, fontWeight: 700, color: "#334155" }}>{sub.total ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.55, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont, color: "#64748b" }}>{sub.firstTermTotal ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.55, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont, color: "#64748b" }}>{sub.secondTermTotal ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.72, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont, fontWeight: 700 }}>{sub.cumulativeTotal ?? "—"}</Text>
                                        </View>
                                        <View style={{ flex: 0.72, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text style={{ fontSize: rowFont, fontWeight: 900, color: primary }}>
                                                {evalScore !== null && evalScore !== undefined ? evalScore.toFixed(1) : "—"}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 0.55, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <View
                                                style={{
                                                    backgroundColor: badge.bg,
                                                    borderWidth: 0.5,
                                                    borderColor: badge.border,
                                                    borderRadius: 3,
                                                    paddingVertical: 0.5,
                                                    paddingHorizontal: 3,
                                                }}
                                            >
                                                <Text style={{ fontSize: 5.5, fontWeight: 900, color: badge.fg }}>{g}</Text>
                                            </View>
                                        </View>
                                        <View style={{ flex: 0.65, padding: `${rowPadY}pt 1pt`, alignItems: "center" }}>
                                            <Text
                                                style={{
                                                    fontSize: rowFont,
                                                    fontWeight: 700,
                                                    color: aboveAvg === null ? "#64748b" : aboveAvg ? "#059669" : "#d97706",
                                                }}
                                            >
                                                {refAvg ?? "—"}{aboveAvg !== null ? (aboveAvg ? "↑" : "↓") : ""}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 0.9, padding: `${rowPadY}pt 2pt` }}>
                                            <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#475569" }}>{r}</Text>
                                        </View>
                                    </View>
                                );
                            })}

                            {/* Summary Footer Row */}
                            <View style={{ flexDirection: "row", backgroundColor: primarySoft, paddingVertical: 3, paddingHorizontal: 4 }}>
                                <View style={{ flex: 3.4, alignItems: "flex-end", paddingRight: 6 }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary }}>
                                        {data.subjectScores.length} SUBJECTS SUMMARY:
                                    </Text>
                                </View>
                                <View style={{ flex: 0.65, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary }}>
                                        {data.summary.percentage.toFixed(1)}%
                                    </Text>
                                </View>
                                <View style={{ flex: 0.55, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 700, color: "#64748b" }}>
                                        {data.summary.firstTermAverage !== null && data.summary.firstTermAverage !== undefined
                                            ? data.summary.firstTermAverage.toFixed(1)
                                            : "—"}
                                    </Text>
                                </View>
                                <View style={{ flex: 0.55, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 700, color: "#64748b" }}>
                                        {data.summary.secondTermAverage !== null && data.summary.secondTermAverage !== undefined
                                            ? data.summary.secondTermAverage.toFixed(1)
                                            : "—"}
                                    </Text>
                                </View>
                                <View style={{ flex: 0.72, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6 }}>—</Text>
                                </View>
                                <View style={{ flex: 0.72, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary }}>
                                        {effectiveAvg.toFixed(1)}%
                                    </Text>
                                </View>
                                <View style={{ flex: 0.55, alignItems: "center" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary }}>{effectiveGrade}</Text>
                                </View>
                                <View style={{ flex: 1.55, paddingLeft: 4 }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary }}>
                                        Pass: {passedCount}/{data.subjectScores.length}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {/* 3-Column Bottom Analytics & Traits Band */}
                        <View style={{ flexDirection: "row", gap: 5 }} wrap={false}>
                            {/* Col 1: Chart + Highlights */}
                            <View
                                style={{
                                    flex: 1.35,
                                    borderRadius: 6,
                                    borderWidth: 0.75,
                                    borderColor: "#cbd5e1",
                                    backgroundColor: "#fff",
                                    padding: 5,
                                    justifyContent: "space-between",
                                }}
                            >
                                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                                    <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, textTransform: "uppercase" }}>
                                        Annual Cumulative vs. Class Avg
                                    </Text>
                                    <Text style={{ fontSize: 5.5, fontWeight: 700, color: "#64748b" }}>Bar=Cum | Dot=Avg</Text>
                                </View>
                                <PdfSubjectComparisonChart
                                    scores={data.subjectScores}
                                    primary={primary}
                                    secondary={secondary}
                                    isThird={true}
                                    isDense={isDense}
                                />
                                {bestSubject && lowestSubject && (
                                    <View
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            backgroundColor: primarySoft,
                                            borderRadius: 4,
                                            paddingVertical: 2,
                                            paddingHorizontal: 5,
                                            marginTop: 2,
                                        }}
                                    >
                                        <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#059669" }}>
                                            Best: {abbreviateSubject(bestSubject.sub.subjectName)} ({bestSubject.score.toFixed(1)}%)
                                        </Text>
                                        <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#d97706" }}>
                                            Low: {abbreviateSubject(lowestSubject.sub.subjectName)} ({lowestSubject.score.toFixed(1)}%)
                                        </Text>
                                    </View>
                                )}
                            </View>

                            {/* Col 2: Psychomotor + Key */}
                            <View style={{ flex: 0.95, gap: 4 }}>
                                <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff", flex: 1 }}>
                                    <View style={{ backgroundColor: primary, paddingVertical: 2.5, paddingHorizontal: 5, flexDirection: "row", justifyContent: "space-between" }}>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Psychomotor</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#fff" }}>5 → 1</Text>
                                    </View>
                                    {PSYCHOMOTOR_LABELS.map((t) => (
                                        <TraitPillRow
                                            key={t.key}
                                            label={t.label}
                                            value={data.psychomotor[t.key] ?? null}
                                            primary={primary}
                                            compact
                                        />
                                    ))}
                                </View>
                                <View style={{ borderRadius: 5, backgroundColor: primarySoft, borderWidth: 0.5, borderColor: primaryMid, padding: 3 }}>
                                    <Text style={{ fontSize: 5.3, color: "#334155" }}>
                                        {RATING_INDICES.map((r) => `${r.n}=${r.text}`).join(" · ")}
                                    </Text>
                                </View>
                            </View>

                            {/* Col 3: Affective + Grading Scale */}
                            <View style={{ flex: 0.95, gap: 4 }}>
                                <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                    <View style={{ backgroundColor: primary, paddingVertical: 2.5, paddingHorizontal: 5, flexDirection: "row", justifyContent: "space-between" }}>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Affective</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#fff" }}>5 → 1</Text>
                                    </View>
                                    {AFFECTIVE_LABELS.map((t) => (
                                        <TraitPillRow
                                            key={t.key}
                                            label={t.label}
                                            value={data.affective[t.key] ?? null}
                                            primary={primary}
                                            compact
                                        />
                                    ))}
                                </View>
                                <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff", flex: 1 }}>
                                    <View style={{ backgroundColor: primary, paddingVertical: 2, paddingHorizontal: 5 }}>
                                        <Text style={{ fontSize: 5.6, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Grading Scale</Text>
                                    </View>
                                    {sortedRules.map((r, i) => (
                                        <View
                                            key={i}
                                            style={{
                                                flexDirection: "row",
                                                backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                borderBottomWidth: 0.5,
                                                borderBottomColor: "#f1f5f9",
                                                paddingVertical: 1,
                                                paddingHorizontal: 4,
                                            }}
                                        >
                                            <Text style={{ fontSize: 5.4, fontWeight: 900, color: primary, width: 22 }}>{r.grade}</Text>
                                            <Text style={{ fontSize: 5.4, fontWeight: 700, flex: 1 }}>{r.minScore}–{r.maxScore}%</Text>
                                            <Text style={{ fontSize: 5.2, fontWeight: 700, color: "#64748b" }}>{r.remark}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        </View>
                    </>
                ) : (
                    /* 1st / 2nd Term Two-Column Layout */
                    <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
                        {/* Left Column (~64%) */}
                        <View style={{ flex: 1.78 }}>
                            <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", marginBottom: isDense ? 5 : 7 }}>
                                <View
                                    style={{
                                        backgroundColor: primary,
                                        paddingVertical: 3.5,
                                        paddingHorizontal: 7,
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <Text style={{ fontSize: 6.8, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>
                                        Academic Cognitive Performance
                                    </Text>
                                    <Text style={{ fontSize: 5.8, color: "#e2e8f0" }}>CA (40) + Exam (60) = 100</Text>
                                </View>
                                <View style={{ flexDirection: "row", backgroundColor: "#f1f5f9", borderBottomWidth: 0.5, borderBottomColor: "#cbd5e1" }}>
                                    <View style={{ width: 16, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                        <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#334155" }}>#</Text>
                                    </View>
                                    <View style={{ flex: 2.2, padding: `${rowPadY}pt 3pt` }}>
                                        <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#334155" }}>SUBJECT</Text>
                                    </View>
                                    {[
                                        { label: "CA", flex: 0.65 },
                                        { label: "EXAM", flex: 0.65 },
                                        { label: "TOTAL", flex: 0.75 },
                                        { label: "GRD", flex: 0.65 },
                                        { label: "CL.AVG", flex: 0.75 },
                                        { label: "REMARK", flex: 1.05, left: true },
                                    ].map((c) => (
                                        <View key={c.label} style={{ flex: c.flex, padding: `${rowPadY}pt 2pt`, alignItems: c.left ? "flex-start" : "center" }}>
                                            <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#334155" }}>{c.label}</Text>
                                        </View>
                                    ))}
                                </View>
                                {data.subjectScores.map((sub, i) => {
                                    const aboveAvg =
                                        sub.total !== null &&
                                        sub.total !== undefined &&
                                        sub.classAvg !== null &&
                                        sub.classAvg !== undefined
                                            ? sub.total >= sub.classAvg
                                            : null;
                                    const badge = getGradeBadgePalette(sub.grade);
                                    return (
                                        <View
                                            key={sub.subjectId}
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                borderBottomWidth: 0.5,
                                                borderBottomColor: "#e2e8f0",
                                            }}
                                        >
                                            <View style={{ width: 16, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <Text style={{ fontSize: rowFont, color: "#64748b" }}>{i + 1}</Text>
                                            </View>
                                            <View style={{ flex: 2.2, padding: `${rowPadY}pt 3pt` }}>
                                                <Text style={{ fontSize: rowFont, fontWeight: 700, color: "#0f172a", textTransform: "uppercase" }}>
                                                    {sub.subjectName}
                                                </Text>
                                            </View>
                                            <View style={{ flex: 0.65, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <Text style={{ fontSize: rowFont }}>{sub.ca ?? "—"}</Text>
                                            </View>
                                            <View style={{ flex: 0.65, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <Text style={{ fontSize: rowFont }}>{sub.exam ?? "—"}</Text>
                                            </View>
                                            <View style={{ flex: 0.75, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <Text style={{ fontSize: rowFont, fontWeight: 900, color: primary }}>{sub.total ?? "—"}</Text>
                                            </View>
                                            <View style={{ flex: 0.65, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <View
                                                    style={{
                                                        backgroundColor: badge.bg,
                                                        borderWidth: 0.5,
                                                        borderColor: badge.border,
                                                        borderRadius: 3.5,
                                                        paddingVertical: 0.5,
                                                        paddingHorizontal: 3.5,
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 5.8, fontWeight: 900, color: badge.fg }}>{sub.grade}</Text>
                                                </View>
                                            </View>
                                            <View style={{ flex: 0.75, padding: `${rowPadY}pt 2pt`, alignItems: "center" }}>
                                                <Text
                                                    style={{
                                                        fontSize: rowFont,
                                                        fontWeight: 700,
                                                        color: aboveAvg === null ? "#64748b" : aboveAvg ? "#059669" : "#d97706",
                                                    }}
                                                >
                                                    {sub.classAvg ?? "—"}{aboveAvg !== null ? (aboveAvg ? "↑" : "↓") : ""}
                                                </Text>
                                            </View>
                                            <View style={{ flex: 1.05, padding: `${rowPadY}pt 2pt` }}>
                                                <Text style={{ fontSize: 5.8, fontWeight: 700, color: "#475569" }}>{sub.remark}</Text>
                                            </View>
                                        </View>
                                    );
                                })}
                                <View style={{ flexDirection: "row", backgroundColor: primarySoft, paddingVertical: 3, paddingHorizontal: 5 }}>
                                    <View style={{ flex: 3.5, alignItems: "flex-end", paddingRight: 6 }}>
                                        <Text style={{ fontSize: 6.2, fontWeight: 900, color: primary }}>
                                            {data.subjectScores.length} SUBJECTS TOTAL / AVG:
                                        </Text>
                                    </View>
                                    <View style={{ flex: 0.75, alignItems: "center" }}>
                                        <Text style={{ fontSize: 6.2, fontWeight: 900, color: primary }}>
                                            {data.summary.totalObtained.toFixed(0)}
                                        </Text>
                                    </View>
                                    <View style={{ flex: 0.65, alignItems: "center" }}>
                                        <Text style={{ fontSize: 6.2, fontWeight: 900, color: primary }}>{effectiveGrade}</Text>
                                    </View>
                                    <View style={{ flex: 1.8, paddingLeft: 4 }}>
                                        <Text style={{ fontSize: 6.2, fontWeight: 900, color: primary }}>
                                            {data.summary.percentage.toFixed(1)}% Overall
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", backgroundColor: "#fff", padding: 5 }}>
                                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: primary, textTransform: "uppercase" }}>
                                        Subject Score vs. Class Average
                                    </Text>
                                    <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#64748b" }}>Bar=Student | Dot=Class Avg</Text>
                                </View>
                                <PdfSubjectComparisonChart
                                    scores={data.subjectScores}
                                    primary={primary}
                                    secondary={secondary}
                                    isThird={false}
                                    isDense={isDense}
                                />
                            </View>
                        </View>

                        {/* Right Column (~36%) */}
                        <View style={{ flex: 1, gap: isDense ? 5 : 6 }}>
                            <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <View style={{ backgroundColor: primary, paddingVertical: 2.8, paddingHorizontal: 5, flexDirection: "row", justifyContent: "space-between" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Affective Traits</Text>
                                    <Text style={{ fontSize: 6, fontWeight: 700, color: "#fff" }}>5 → 1</Text>
                                </View>
                                {AFFECTIVE_LABELS.map((t) => (
                                    <TraitPillRow
                                        key={t.key}
                                        label={t.label}
                                        value={data.affective[t.key] ?? null}
                                        primary={primary}
                                        compact={isDense}
                                    />
                                ))}
                            </View>

                            <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <View style={{ backgroundColor: primary, paddingVertical: 2.8, paddingHorizontal: 5, flexDirection: "row", justifyContent: "space-between" }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Psychomotor Skills</Text>
                                    <Text style={{ fontSize: 6, fontWeight: 700, color: "#fff" }}>5 → 1</Text>
                                </View>
                                {PSYCHOMOTOR_LABELS.map((t) => (
                                    <TraitPillRow
                                        key={t.key}
                                        label={t.label}
                                        value={data.psychomotor[t.key] ?? null}
                                        primary={primary}
                                        compact={isDense}
                                    />
                                ))}
                            </View>

                            <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <View style={{ backgroundColor: primary, paddingVertical: 2.8, paddingHorizontal: 5 }}>
                                    <Text style={{ fontSize: 6, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>
                                        Grading Scale &amp; Key
                                    </Text>
                                </View>
                                {sortedRules.map((r, i) => (
                                    <View
                                        key={i}
                                        style={{
                                            flexDirection: "row",
                                            backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                            borderBottomWidth: 0.5,
                                            borderBottomColor: "#f1f5f9",
                                            paddingVertical: isDense ? 1.5 : 2,
                                            paddingHorizontal: 5,
                                        }}
                                    >
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, width: 24 }}>{r.grade}</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 700, flex: 1 }}>{r.minScore}–{r.maxScore}%</Text>
                                        <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#64748b" }}>{r.remark}</Text>
                                    </View>
                                ))}
                            </View>

                            <View style={{ borderRadius: 5, backgroundColor: primarySoft, borderWidth: 0.5, borderColor: primaryMid, padding: 4 }}>
                                <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, marginBottom: 1.5, textTransform: "uppercase" }}>
                                    Observable Trait Key
                                </Text>
                                <Text style={{ fontSize: 5.5, color: "#334155" }}>
                                    {RATING_INDICES.map((r) => `${r.n}=${r.text}`).join(" · ")}
                                </Text>
                            </View>

                            {isDense && bestSubject && lowestSubject && (
                                <View style={{ borderRadius: 6, borderWidth: 0.75, borderColor: "#cbd5e1", backgroundColor: "#f8fafc", padding: 5, gap: 2 }}>
                                    <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, textTransform: "uppercase" }}>
                                        Term Highlights ({data.subjectScores.length})
                                    </Text>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                        <Text style={{ fontSize: 5.8, color: "#64748b" }}>Highest</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: "#059669" }}>
                                            {abbreviateSubject(bestSubject.sub.subjectName)} ({bestSubject.score.toFixed(1)}%)
                                        </Text>
                                    </View>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                        <Text style={{ fontSize: 5.8, color: "#64748b" }}>Lowest</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: "#d97706" }}>
                                            {abbreviateSubject(lowestSubject.sub.subjectName)} ({lowestSubject.score.toFixed(1)}%)
                                        </Text>
                                    </View>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                        <Text style={{ fontSize: 5.8, color: "#64748b" }}>Passed</Text>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary }}>
                                            {passedCount} / {data.subjectScores.length}
                                        </Text>
                                    </View>
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* Teacher + Management Remarks & Endorsement Signatures */}
                <View style={{ gap: isDense || isThird ? 4 : 5 }} wrap={false}>
                    <View
                        style={{
                            borderRadius: 6,
                            borderWidth: 0.75,
                            borderColor: "#cbd5e1",
                            borderLeftWidth: 3,
                            borderLeftColor: primary,
                            backgroundColor: "#f8fafc",
                            paddingVertical: isDense || isThird ? 3.5 : 4.5,
                            paddingHorizontal: 7,
                        }}
                    >
                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, textTransform: "uppercase", marginBottom: 1 }}>
                            Class Teacher's Remark
                        </Text>
                        <Text style={{ fontSize: 6.8, color: "#1e293b" }}>
                            {data.teacherComment ? `“${data.teacherComment}”` : "—"}
                        </Text>
                    </View>

                    {mgtComments.length > 0 && (
                        <View style={{ flexDirection: "row", gap: 6 }}>
                            {mgtComments.map((c, ci) => (
                                <View
                                    key={ci}
                                    style={{
                                        flex: 1,
                                        borderRadius: 6,
                                        borderWidth: 0.75,
                                        borderColor: "#cbd5e1",
                                        backgroundColor: "#fff",
                                        paddingVertical: isDense || isThird ? 4 : 5,
                                        paddingHorizontal: 7,
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "flex-end",
                                        gap: 6,
                                    }}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 5.8, fontWeight: 900, color: primary, textTransform: "uppercase", marginBottom: 1.5 }}>
                                            {c.name || "Management Remark"}
                                        </Text>
                                        <Text style={{ fontSize: 6.5, color: "#334155" }}>
                                            {c.content ? `“${c.content}”` : "—"}
                                        </Text>
                                    </View>
                                    {(c.commenterName || c.signatureUrl) && (
                                        <View style={{ alignItems: "flex-end", minWidth: 55 }}>
                                            {c.signatureUrl && (
                                                <Image src={c.signatureUrl} style={{ height: 20, width: 58, objectFit: "contain" }} />
                                            )}
                                            {c.commenterName && (
                                                <View
                                                    style={{
                                                        borderTopWidth: c.signatureUrl ? 0.5 : 0,
                                                        borderTopColor: "#cbd5e1",
                                                        paddingTop: c.signatureUrl ? 1.5 : 0,
                                                        marginTop: 1.5,
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 5.6, fontWeight: 700, color: "#475569", textAlign: "right" }}>
                                                        {c.commenterName}
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </View>
                            ))}
                        </View>
                    )}
                </View>

                {/* Official Decision & Verification Footer */}
                <View
                    wrap={false}
                    style={{
                        borderRadius: 6,
                        backgroundColor: primarySoft,
                        borderWidth: 0.75,
                        borderColor: primaryMid,
                        paddingVertical: isDense || isThird ? 3.5 : 4.5,
                        paddingHorizontal: 8,
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}
                >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View
                            style={{
                                borderRadius: 99,
                                paddingVertical: 1.5,
                                paddingHorizontal: 6,
                                backgroundColor: isThird
                                    ? data.summary.isPromoted
                                        ? "#dcfce7"
                                        : "#fee2e2"
                                    : "#fef3c7",
                            }}
                        >
                            <Text
                                style={{
                                    fontSize: 6.2,
                                    fontWeight: 900,
                                    color: isThird
                                        ? data.summary.isPromoted
                                            ? "#166534"
                                            : "#991b1b"
                                        : "#92400e",
                                }}
                            >
                                {isThird
                                    ? data.summary.isPromoted
                                        ? "Promoted to Next Class"
                                        : "Repeat the Class"
                                    : "Promotion Pending"}
                            </Text>
                        </View>
                        {data.school.nextTermDate && (
                            <Text style={{ fontSize: 6.5, color: "#0f172a" }}>
                                <Text style={{ fontWeight: 900, color: primary }}>Next Term Begins: </Text>
                                {data.school.nextTermDate}
                            </Text>
                        )}
                    </View>
                    <Text style={{ fontSize: 5.8, color: "#64748b" }}>
                        Issued {new Date().toLocaleDateString("en-GB")} • Official Institutional Transcript
                    </Text>
                </View>
            </View>
        </Page>
    );
}

export function ReportSheetPDF({ reports }: { reports: ReportSheetProps[] }) {
    return (
        <Document title="Student Report Sheets" author="SchMgtPortal" creator="GenAlpha EdTech Solution">
            {reports.map((data, i) => (
                <ReportSheetPage key={(data.student.admissionNumber || "rep") + i} data={data} />
            ))}
        </Document>
    );
}
