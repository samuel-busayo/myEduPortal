import Image from "next/image";
import { SchoolLogo } from "@/components/school-logo";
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
    const size = compact ? 13 : 15;
    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: compact ? "2px 7px" : "3px 8px",
                borderBottom: "1px solid #f1f5f9",
            }}
        >
            <span
                style={{
                    fontSize: compact ? 7.8 : 8.5,
                    fontWeight: 600,
                    color: "#334155",
                    whiteSpace: "nowrap",
                }}
            >
                {label}
            </span>
            <div style={{ display: "flex", gap: 2.5 }}>
                {[5, 4, 3, 2, 1].map((n) => {
                    const active = value === n;
                    return (
                        <span
                            key={n}
                            style={{
                                width: size,
                                height: size,
                                borderRadius: 4,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 7.5,
                                fontWeight: 800,
                                backgroundColor: active ? primary : "#f8fafc",
                                color: active ? "#fff" : "#cbd5e1",
                                border: active ? `1px solid ${primary}` : "1px solid #e2e8f0",
                            }}
                        >
                            {active ? n : "·"}
                        </span>
                    );
                })}
            </div>
        </div>
    );
}

function SubjectComparisonChart({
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
    const svgW = isThird ? 440 : 460;
    const chartTop = 12;
    const chartH = isThird ? 44 : isDense ? 54 : 74;
    const labelPad = isDense || isThird ? 26 : 20;
    const svgH = chartTop + chartH + labelPad;
    const slotW = (svgW - 28) / count;
    const barW = Math.max(7, Math.min(16, slotW * 0.56));
    const useAngledLabels = isDense || isThird || count >= 11;

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="100%"
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="xMidYMid meet"
        >
            {[25, 50, 75, 100].map((pct) => {
                const y = chartTop + chartH - (pct / 100) * chartH;
                return (
                    <g key={pct}>
                        <line
                            x1={22}
                            y1={y}
                            x2={svgW}
                            y2={y}
                            stroke={pct === 50 ? "#cbd5e1" : "#e2e8f0"}
                            strokeWidth={0.8}
                            strokeDasharray={pct < 100 ? "3,3" : undefined}
                        />
                        <text
                            x={18}
                            y={y + 2.5}
                            textAnchor="end"
                            fontSize={6.5}
                            fontWeight={600}
                            fill="#94a3b8"
                        >
                            {pct}
                        </text>
                    </g>
                );
            })}
            <line
                x1={22}
                y1={chartTop + chartH}
                x2={svgW}
                y2={chartTop + chartH}
                stroke="#94a3b8"
                strokeWidth={1}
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
                const cx = 25 + i * slotW + slotW / 2;
                const bH = (val / 100) * chartH;
                const by = chartTop + chartH - bH;
                const avgY = chartTop + chartH - (avgVal / 100) * chartH;
                const abbr = abbreviateSubject(s.subjectName);

                return (
                    <g key={s.subjectId + i}>
                        <rect
                            x={cx - barW / 2}
                            y={by}
                            width={barW}
                            height={bH}
                            fill={primary}
                            opacity={0.9}
                            rx={2}
                        />
                        {val > 0 && (
                            <text
                                x={cx}
                                y={by - 2.5}
                                textAnchor="middle"
                                fontSize={isDense || isThird ? 6 : 7.5}
                                fontWeight={800}
                                fill={primary}
                            >
                                {Math.round(val)}
                            </text>
                        )}
                        {avgVal > 0 && (
                            <circle
                                cx={cx}
                                cy={avgY}
                                r={isDense || isThird ? 2.5 : 3.2}
                                fill={secondary}
                                stroke="#ffffff"
                                strokeWidth={0.9}
                            />
                        )}
                        {useAngledLabels ? (
                            <text
                                transform={`translate(${cx + 2}, ${chartTop + chartH + 7}) rotate(-38)`}
                                textAnchor="end"
                                fontSize={6.2}
                                fontWeight={700}
                                fill="#475569"
                            >
                                {abbr}
                            </text>
                        ) : (
                            <text
                                x={cx}
                                y={chartTop + chartH + 12}
                                textAnchor="middle"
                                fontSize={7.2}
                                fontWeight={700}
                                fill="#475569"
                            >
                                {abbr}
                            </text>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}

export function ReportSheetTemplate({
    student,
    subjectScores,
    attendance,
    psychomotor,
    affective,
    clubs,
    prefectRoles,
    classPosition,
    teacherComment,
    managementComments = [],
    summary,
    school,
    term,
    session,
    gradingRules,
}: ReportSheetProps) {
    const primary = school.themePrimary || "#1e3a5f";
    const secondary = school.themeSecondary || "#c8a84b";
    const primarySoft = withAlpha(primary, 0.05);
    const primaryMid = withAlpha(primary, 0.13);
    const secondarySoft = withAlpha(secondary, 0.16);
    const accentText = getReadableAccentTextColor(secondary);

    const isThird = Boolean(summary.isThirdTerm || term.isThirdTerm);
    const isDense = subjectScores.length >= 14;

    const fullName = `${student.lastName.toUpperCase()}, ${student.firstName.toUpperCase()}${
        student.middleName ? " " + student.middleName.toUpperCase() : ""
    }`;
    const classLabel = [student.className, student.classArmName]
        .filter(Boolean)
        .join(" · ");
    const sortedRules = [...gradingRules].sort((a, b) => b.minScore - a.minScore);

    const effectiveAvg = isThird
        ? summary.annualAverage ?? summary.percentage
        : summary.percentage;
    const effectiveGrade = isThird
        ? summary.annualGrade ?? summary.grade
        : summary.grade;
    const overallBadge = getGradeBadgePalette(effectiveGrade);

    const attPct =
        attendance.daysOpened > 0 && attendance.daysPresent !== null
            ? Math.round((attendance.daysPresent / attendance.daysOpened) * 1000) / 10
            : null;

    // Performance stats (for highlights card & footer)
    const numericSubs = subjectScores
        .map((sub) => ({
            score: isThird ? (sub.cumulativeAverage ?? sub.total) : sub.total,
            sub,
        }))
        .filter((x): x is { score: number; sub: SubjectScore } => x.score !== null && x.score !== undefined);
    const sortedByPerf = [...numericSubs].sort((a, b) => b.score - a.score);
    const bestSubject = sortedByPerf[0];
    const lowestSubject = sortedByPerf[sortedByPerf.length - 1];
    const passedCount = numericSubs.filter((x) => x.score >= 50).length;

    const pageMargin = isDense ? "11mm 12mm" : "14mm 15mm";
    const rowPad = isDense || isThird ? "2.5px 4px" : "4.2px 6px";
    const cellFont = isDense || isThird ? 7.4 : 8.3;

    return (
        <div
            id={`report-${student.admissionNumber}`}
            style={{
                width: "210mm",
                minHeight: "297mm",
                padding: 0,
                boxSizing: "border-box",
                fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
                fontSize: 9,
                background: "#fff",
                color: "#0f172a",
                position: "relative",
                pageBreakAfter: "always",
            }}
        >
            {/* Top Brand Accent Bar */}
            <div style={{ height: 4, display: "flex", width: "100%" }}>
                <div style={{ width: "72%", backgroundColor: primary }} />
                <div style={{ width: "28%", backgroundColor: secondary }} />
            </div>

            {/* Watermark */}
            {school.logoUrl && (
                <SchoolLogo
                    src={school.logoUrl}
                    schoolName={school.name}
                    variant="report-watermark"
                />
            )}

            <div
                style={{
                    position: "relative",
                    zIndex: 1,
                    padding: pageMargin,
                    display: "flex",
                    flexDirection: "column",
                    gap: isDense ? 6 : 9,
                }}
            >
                {/* Executive School Masthead */}
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        paddingBottom: isDense ? 6 : 8,
                        borderBottom: `1.5px solid ${primaryMid}`,
                    }}
                >
                    <div
                        style={{
                            width: isDense ? 54 : 64,
                            height: isDense ? 54 : 64,
                            borderRadius: 12,
                            backgroundColor: primarySoft,
                            border: `1px solid ${primaryMid}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            overflow: "hidden",
                        }}
                    >
                        <SchoolLogo
                            src={school.logoUrl}
                            schoolName={school.name}
                            variant="report-header"
                            primaryColor={primary}
                        />
                    </div>

                    <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
                        <div
                            style={{
                                fontSize: isDense ? 15.5 : 17.5,
                                fontWeight: 900,
                                textTransform: "uppercase",
                                color: primary,
                                letterSpacing: 0.6,
                                lineHeight: 1.15,
                            }}
                        >
                            {school.name}
                        </div>
                        {school.slogan && (
                            <div
                                style={{
                                    display: "inline-block",
                                    marginTop: 2,
                                    padding: "1.5px 9px",
                                    borderRadius: 999,
                                    backgroundColor: secondarySoft,
                                    color: accentText,
                                    fontSize: 8.5,
                                    fontWeight: 800,
                                    letterSpacing: 0.3,
                                }}
                            >
                                MOTTO: <em>{school.slogan}</em>
                            </div>
                        )}
                        {school.address && (
                            <div style={{ fontSize: 8.2, fontWeight: 600, color: "#475569", marginTop: 3 }}>
                                {school.address}
                            </div>
                        )}
                        {(school.telephone || school.email) && (
                            <div style={{ fontSize: 8, fontWeight: 600, color: "#64748b" }}>
                                {school.telephone && `Tel: ${school.telephone}`}
                                {school.telephone && school.email && "  •  "}
                                {school.email && school.email}
                            </div>
                        )}
                    </div>

                    <div
                        style={{
                            width: isDense ? 62 : 74,
                            height: isDense ? 74 : 90,
                            borderRadius: 10,
                            border: `2px solid ${primaryMid}`,
                            overflow: "hidden",
                            background: "#f8fafc",
                            position: "relative",
                            flexShrink: 0,
                        }}
                    >
                        {student.passportPhoto ? (
                            <Image
                                src={student.passportPhoto}
                                alt="Passport"
                                fill
                                style={{ objectFit: "cover" }}
                            />
                        ) : (
                            <div
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 7,
                                    fontWeight: 700,
                                    color: "#94a3b8",
                                }}
                            >
                                PHOTO
                            </div>
                        )}
                    </div>
                </div>

                {/* Term & Class Banner */}
                <div
                    style={{
                        backgroundColor: primary,
                        color: "#fff",
                        borderRadius: 8,
                        padding: isDense ? "4.5px 10px" : "6px 12px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                    }}
                >
                    <span
                        style={{
                            fontSize: isDense ? 8.5 : 9.5,
                            fontWeight: 800,
                            letterSpacing: 0.5,
                            textTransform: "uppercase",
                        }}
                    >
                        {session.name} Academic Session &mdash; {term.name} Performance Report
                    </span>
                    <span
                        style={{
                            backgroundColor: secondary,
                            color: "#0f172a",
                            fontSize: 8,
                            fontWeight: 900,
                            padding: "1.5px 8px",
                            borderRadius: 6,
                            textTransform: "uppercase",
                        }}
                    >
                        {classLabel || `${subjectScores.length} Subjects`}
                        {classLabel && isDense ? ` · ${subjectScores.length} SUBJ` : ""}
                    </span>
                </div>

                {/* KPI Strip */}
                {isThird ? (
                    <div
                        style={{
                            display: "flex",
                            gap: 6,
                        }}
                    >
                        <div
                            style={{
                                flex: 1.3,
                                borderRadius: 8,
                                border: `1px solid ${primaryMid}`,
                                backgroundColor: primarySoft,
                                padding: "5px 8px",
                            }}
                        >
                            <div style={{ fontSize: 6.8, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                Annual Cumulative Avg
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 1 }}>
                                <span style={{ fontSize: 14.5, fontWeight: 900, color: primary }}>
                                    {effectiveAvg.toFixed(1)}%
                                </span>
                                <span
                                    style={{
                                        backgroundColor: overallBadge.bg,
                                        color: overallBadge.fg,
                                        border: `1px solid ${overallBadge.border}`,
                                        padding: "0.5px 5px",
                                        borderRadius: 999,
                                        fontSize: 7.2,
                                        fontWeight: 900,
                                    }}
                                >
                                    {effectiveGrade}
                                </span>
                            </div>
                        </div>
                        {[
                            {
                                label: "1st Term Avg",
                                value:
                                    summary.firstTermAverage !== null && summary.firstTermAverage !== undefined
                                        ? `${summary.firstTermAverage.toFixed(1)}%`
                                        : "—",
                                color: "#334155",
                            },
                            {
                                label: "2nd Term Avg",
                                value:
                                    summary.secondTermAverage !== null && summary.secondTermAverage !== undefined
                                        ? `${summary.secondTermAverage.toFixed(1)}%`
                                        : "—",
                                color: "#334155",
                            },
                            {
                                label: "3rd Term Avg",
                                value: `${summary.percentage.toFixed(1)}%`,
                                color: primary,
                            },
                            {
                                label: "Annual Position",
                                value: summary.classPosition
                                    ? `${ordinal(summary.classPosition)} of ${summary.classSize}`
                                    : `— / ${summary.classSize}`,
                                color: primary,
                            },
                        ].map((item) => (
                            <div
                                key={item.label}
                                style={{
                                    flex: 0.9,
                                    borderRadius: 8,
                                    border: "1px solid #e2e8f0",
                                    backgroundColor: "#fff",
                                    padding: "5px 8px",
                                }}
                            >
                                <div style={{ fontSize: 6.8, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                    {item.label}
                                </div>
                                <div style={{ fontSize: 12, fontWeight: 900, color: item.color, marginTop: 2 }}>
                                    {item.value}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div style={{ display: "flex", gap: 7 }}>
                        <div
                            style={{
                                flex: 1.15,
                                borderRadius: 9,
                                border: `1px solid ${primaryMid}`,
                                backgroundColor: primarySoft,
                                padding: isDense ? "5px 8px" : "6.5px 10px",
                            }}
                        >
                            <div style={{ fontSize: 7, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                Overall Average
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 1 }}>
                                <span style={{ fontSize: isDense ? 15 : 17, fontWeight: 900, color: primary }}>
                                    {summary.percentage.toFixed(1)}%
                                </span>
                                <span
                                    style={{
                                        backgroundColor: overallBadge.bg,
                                        color: overallBadge.fg,
                                        border: `1px solid ${overallBadge.border}`,
                                        padding: "0.5px 6px",
                                        borderRadius: 999,
                                        fontSize: 7.5,
                                        fontWeight: 900,
                                    }}
                                >
                                    {effectiveGrade}
                                </span>
                            </div>
                        </div>
                        <div
                            style={{
                                flex: 1,
                                borderRadius: 9,
                                border: "1px solid #e2e8f0",
                                backgroundColor: "#fff",
                                padding: isDense ? "5px 8px" : "6.5px 10px",
                            }}
                        >
                            <div style={{ fontSize: 7, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                Cumulative Score
                            </div>
                            <div style={{ fontSize: isDense ? 12.5 : 14, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
                                {summary.totalObtained.toFixed(1)}{" "}
                                <span style={{ fontSize: 9, fontWeight: 600, color: "#64748b" }}>
                                    / {summary.totalObtainable}
                                </span>
                            </div>
                        </div>
                        <div
                            style={{
                                flex: 1,
                                borderRadius: 9,
                                border: "1px solid #e2e8f0",
                                backgroundColor: "#fff",
                                padding: isDense ? "5px 8px" : "6.5px 10px",
                            }}
                        >
                            <div style={{ fontSize: 7, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                Class Standing
                            </div>
                            <div style={{ fontSize: isDense ? 12.5 : 14, fontWeight: 900, color: primary, marginTop: 2 }}>
                                {summary.classPosition ? ordinal(summary.classPosition) : "—"}{" "}
                                <span style={{ fontSize: 8.5, fontWeight: 600, color: "#64748b" }}>
                                    of {summary.classSize} students
                                </span>
                            </div>
                        </div>
                        <div
                            style={{
                                flex: 0.95,
                                borderRadius: 9,
                                border: "1px solid #e2e8f0",
                                backgroundColor: "#fff",
                                padding: isDense ? "5px 8px" : "6.5px 10px",
                            }}
                        >
                            <div style={{ fontSize: 7, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                                Subjects Passed
                            </div>
                            <div style={{ fontSize: isDense ? 12.5 : 14, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
                                {passedCount}{" "}
                                <span style={{ fontSize: 8.5, fontWeight: 600, color: "#64748b" }}>
                                    of {subjectScores.length} (≥50%)
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Student Profile + Attendance Analysis Bar (Strictly Times Opened / Present / Absent — no term start/end dates) */}
                <div
                    style={{
                        borderRadius: 9,
                        border: "1px solid #e2e8f0",
                        backgroundColor: "#f8fafc",
                        padding: isDense || isThird ? "5px 9px" : "7px 11px",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        fontSize: 8,
                    }}
                >
                    <div style={{ flex: 1.4, minWidth: 0 }}>
                        <div style={{ fontSize: 6.8, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>
                            Student Name
                        </div>
                        <div style={{ fontSize: 9.5, fontWeight: 900, color: primary }}>{fullName}</div>
                        <div style={{ color: "#475569", marginTop: 1 }}>
                            <b>Admission No:</b> {student.admissionNumber} &nbsp;•&nbsp; <b>Gender:</b>{" "}
                            {student.gender || "—"}
                        </div>
                    </div>

                    <div style={{ flex: 0.95, minWidth: 0 }}>
                        <div>
                            <b>Date of Birth:</b> {fmtReportDate(student.dateOfBirth)}
                        </div>
                        <div style={{ marginTop: 1 }}>
                            <b>Club / Society:</b> {clubs.join(", ") || "—"}
                        </div>
                        <div style={{ marginTop: 1 }}>
                            <b>Leadership:</b> {prefectRoles.join(", ") || "—"}
                            {classPosition ? ` (${classPosition})` : ""}
                        </div>
                    </div>

                    <div
                        style={{
                            flex: 1.15,
                            borderLeft: "1px solid #cbd5e1",
                            paddingLeft: 10,
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 3,
                            }}
                        >
                            <span style={{ fontSize: 6.8, fontWeight: 800, textTransform: "uppercase", color: primary }}>
                                Attendance Analysis
                            </span>
                            {attPct !== null && (
                                <span style={{ fontSize: 6.8, fontWeight: 800, color: "#059669" }}>
                                    {attPct}%
                                </span>
                            )}
                        </div>
                        <div style={{ display: "flex", gap: 4, textAlign: "center" }}>
                            <div
                                style={{
                                    flex: 1,
                                    backgroundColor: "#fff",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: 5,
                                    padding: "2px 3px",
                                }}
                            >
                                <div style={{ fontSize: 6, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
                                    Opened
                                </div>
                                <div style={{ fontSize: 10, fontWeight: 900, color: "#0f172a" }}>
                                    {attendance.daysOpened || "—"}
                                </div>
                            </div>
                            <div
                                style={{
                                    flex: 1,
                                    backgroundColor: "#ecfdf5",
                                    border: "1px solid #a7f3d0",
                                    borderRadius: 5,
                                    padding: "2px 3px",
                                }}
                            >
                                <div style={{ fontSize: 6, fontWeight: 700, color: "#065f46", textTransform: "uppercase" }}>
                                    Present
                                </div>
                                <div style={{ fontSize: 10, fontWeight: 900, color: "#059669" }}>
                                    {attendance.daysPresent ?? "—"}
                                </div>
                            </div>
                            <div
                                style={{
                                    flex: 1,
                                    backgroundColor: "#fef2f2",
                                    border: "1px solid #fecaca",
                                    borderRadius: 5,
                                    padding: "2px 3px",
                                }}
                            >
                                <div style={{ fontSize: 6, fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                                    Absent
                                </div>
                                <div style={{ fontSize: 10, fontWeight: 900, color: "#dc2626" }}>
                                    {attendance.daysAbsent ?? "—"}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Academic Cognitive + Behavioral Domains */}
                {isThird ? (
                    <>
                        {/* Full-Width Third Term Cumulative Table */}
                        <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden" }}>
                            <div
                                style={{
                                    backgroundColor: primary,
                                    color: "#fff",
                                    padding: "4px 10px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                }}
                            >
                                <span style={{ fontSize: 8, fontWeight: 900, letterSpacing: 0.4, textTransform: "uppercase" }}>
                                    Third Term &amp; Annual Cumulative Academic Analysis
                                </span>
                                <span style={{ fontSize: 7, opacity: 0.9 }}>
                                    1st + 2nd + 3rd Terms Cumulative Breakdown
                                </span>
                            </div>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: cellFont }}>
                                <thead>
                                    <tr style={{ backgroundColor: "#e2e8f0", color: "#0f172a", fontSize: 6.5, fontWeight: 900, textTransform: "uppercase" }}>
                                        <th colSpan={2} style={{ padding: "2.5px 5px", textAlign: "left", borderRight: "1px solid #cbd5e1" }}>
                                            Subject
                                        </th>
                                        <th
                                            colSpan={3}
                                            style={{
                                                padding: "2.5px 5px",
                                                textAlign: "center",
                                                borderRight: "1px solid #cbd5e1",
                                                backgroundColor: primaryMid,
                                                color: primary,
                                            }}
                                        >
                                            Current Term (3rd Term)
                                        </th>
                                        <th
                                            colSpan={7}
                                            style={{
                                                padding: "2.5px 5px",
                                                textAlign: "center",
                                                backgroundColor: secondarySoft,
                                                color: accentText,
                                            }}
                                        >
                                            Session Cumulative (1st + 2nd + 3rd)
                                        </th>
                                    </tr>
                                    <tr style={{ backgroundColor: "#f1f5f9", color: "#334155", fontSize: 6.8, fontWeight: 800, textTransform: "uppercase", borderBottom: "1px solid #cbd5e1" }}>
                                        <th style={{ padding: rowPad, textAlign: "center", width: 20 }}>#</th>
                                        <th style={{ padding: rowPad, textAlign: "left", borderRight: "1px solid #cbd5e1" }}>Subject Title</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>CA</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>Exam</th>
                                        <th style={{ padding: rowPad, textAlign: "center", borderRight: "1px solid #cbd5e1" }}>3rd Tot</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>1st</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>2nd</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>Cum.Tot</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>Cum.Avg</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>Grade</th>
                                        <th style={{ padding: rowPad, textAlign: "center" }}>Cl.Avg</th>
                                        <th style={{ padding: rowPad, textAlign: "left" }}>Remark</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {subjectScores.map((sub, i) => {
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
                                            <tr
                                                key={sub.subjectId}
                                                style={{
                                                    backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                    borderBottom: "1px solid #e2e8f0",
                                                }}
                                            >
                                                <td style={{ padding: rowPad, textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                                                    {i + 1}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: rowPad,
                                                        fontWeight: 700,
                                                        color: "#0f172a",
                                                        borderRight: "1px solid #e2e8f0",
                                                        textTransform: "uppercase",
                                                        maxWidth: 165,
                                                        whiteSpace: "nowrap",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                    }}
                                                >
                                                    {sub.subjectName}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                                                    {sub.ca ?? "—"}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                                                    {sub.exam ?? "—"}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: rowPad,
                                                        textAlign: "center",
                                                        fontWeight: 800,
                                                        color: "#334155",
                                                        borderRight: "1px solid #e2e8f0",
                                                        fontVariantNumeric: "tabular-nums",
                                                    }}
                                                >
                                                    {sub.total ?? "—"}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center", color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                                                    {sub.firstTermTotal ?? "—"}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center", color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                                                    {sub.secondTermTotal ?? "—"}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                                                    {sub.cumulativeTotal ?? "—"}
                                                </td>
                                                <td
                                                    style={{
                                                        padding: rowPad,
                                                        textAlign: "center",
                                                        fontWeight: 900,
                                                        color: primary,
                                                        fontVariantNumeric: "tabular-nums",
                                                    }}
                                                >
                                                    {evalScore !== null && evalScore !== undefined ? evalScore.toFixed(1) : "—"}
                                                </td>
                                                <td style={{ padding: rowPad, textAlign: "center" }}>
                                                    <span
                                                        style={{
                                                            backgroundColor: badge.bg,
                                                            color: badge.fg,
                                                            border: `1px solid ${badge.border}`,
                                                            padding: "0px 4px",
                                                            borderRadius: 4,
                                                            fontSize: 6.8,
                                                            fontWeight: 900,
                                                        }}
                                                    >
                                                        {g}
                                                    </span>
                                                </td>
                                                <td
                                                    style={{
                                                        padding: rowPad,
                                                        textAlign: "center",
                                                        fontVariantNumeric: "tabular-nums",
                                                        fontWeight: 700,
                                                        color:
                                                            aboveAvg === null
                                                                ? "#64748b"
                                                                : aboveAvg
                                                                  ? "#059669"
                                                                  : "#d97706",
                                                    }}
                                                >
                                                    {refAvg ?? "—"}
                                                    {aboveAvg !== null ? (aboveAvg ? "↑" : "↓") : ""}
                                                </td>
                                                <td style={{ padding: rowPad, fontSize: 6.8, fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>
                                                    {r}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr style={{ backgroundColor: primarySoft, fontSize: 7.3, fontWeight: 900, color: primary }}>
                                        <td colSpan={4} style={{ padding: "3.5px 6px", textAlign: "right", textTransform: "uppercase" }}>
                                            {subjectScores.length} Subjects Summary:
                                        </td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center" }}>
                                            {summary.percentage.toFixed(1)}%
                                        </td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center", color: "#64748b" }}>
                                            {summary.firstTermAverage !== null && summary.firstTermAverage !== undefined
                                                ? `${summary.firstTermAverage.toFixed(1)}`
                                                : "—"}
                                        </td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center", color: "#64748b" }}>
                                            {summary.secondTermAverage !== null && summary.secondTermAverage !== undefined
                                                ? `${summary.secondTermAverage.toFixed(1)}`
                                                : "—"}
                                        </td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center" }}>—</td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center" }}>
                                            {effectiveAvg.toFixed(1)}%
                                        </td>
                                        <td style={{ padding: "3.5px 4px", textAlign: "center" }}>
                                            {effectiveGrade}
                                        </td>
                                        <td colSpan={2} style={{ padding: "3.5px 6px" }}>
                                            Pass: {passedCount}/{subjectScores.length}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Horizontal 3-Column Strip: Chart | Psychomotor | Affective + Grading */}
                        <div style={{ display: "flex", gap: 6, alignItems: "stretch" }}>
                            {/* Col 1: Chart + Highlights */}
                            <div
                                style={{
                                    flex: 1.35,
                                    borderRadius: 9,
                                    border: "1px solid #cbd5e1",
                                    padding: "6px 8px",
                                    backgroundColor: "#fff",
                                    display: "flex",
                                    flexDirection: "column",
                                    justifyContent: "space-between",
                                    minWidth: 0,
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 2 }}>
                                    <span style={{ fontSize: 7, fontWeight: 900, textTransform: "uppercase", color: primary }}>
                                        Annual Cumulative vs. Class Avg
                                    </span>
                                    <div style={{ display: "flex", gap: 6, fontSize: 6.5, fontWeight: 700, color: "#475569" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 2.5 }}>
                                            <span style={{ width: 6, height: 6, backgroundColor: primary, display: "inline-block", borderRadius: 1 }} />
                                            Cum.Avg
                                        </span>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 2.5 }}>
                                            <span style={{ width: 6, height: 6, backgroundColor: secondary, borderRadius: 999, display: "inline-block" }} />
                                            Cl.Avg
                                        </span>
                                    </div>
                                </div>
                                <SubjectComparisonChart
                                    scores={subjectScores}
                                    primary={primary}
                                    secondary={secondary}
                                    isThird={true}
                                    isDense={isDense}
                                />
                                {bestSubject && lowestSubject && (
                                    <div
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            backgroundColor: primarySoft,
                                            borderRadius: 6,
                                            padding: "3px 6px",
                                            fontSize: 6.8,
                                            marginTop: 3,
                                        }}
                                    >
                                        <span>
                                            <b style={{ color: "#059669" }}>Best:</b>{" "}
                                            {abbreviateSubject(bestSubject.sub.subjectName)} ({bestSubject.score.toFixed(1)}%)
                                        </span>
                                        <span>
                                            <b style={{ color: "#d97706" }}>Lowest:</b>{" "}
                                            {abbreviateSubject(lowestSubject.sub.subjectName)} ({lowestSubject.score.toFixed(1)}%)
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Col 2: Psychomotor Skills + Trait Key */}
                            <div style={{ flex: 0.95, display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
                                <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff", flex: 1 }}>
                                    <div
                                        style={{
                                            backgroundColor: primary,
                                            color: "#fff",
                                            padding: "3px 7px",
                                            fontSize: 7,
                                            fontWeight: 900,
                                            textTransform: "uppercase",
                                            display: "flex",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        <span>Psychomotor Skills</span>
                                        <span>5 → 1</span>
                                    </div>
                                    {PSYCHOMOTOR_LABELS.map((t) => (
                                        <TraitPillRow
                                            key={t.key}
                                            label={t.label}
                                            value={psychomotor[t.key] ?? null}
                                            primary={primary}
                                            compact
                                        />
                                    ))}
                                </div>
                                <div
                                    style={{
                                        borderRadius: 7,
                                        backgroundColor: primarySoft,
                                        border: `1px solid ${primaryMid}`,
                                        padding: "3.5px 6px",
                                        fontSize: 6.4,
                                        color: "#334155",
                                    }}
                                >
                                    {RATING_INDICES.map((r, idx) => (
                                        <span key={r.n}>
                                            <b>{r.n}</b> {r.text}
                                            {idx < RATING_INDICES.length - 1 ? " · " : ""}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Col 3: Affective Traits + Grading Key */}
                            <div style={{ flex: 0.95, display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
                                <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                    <div
                                        style={{
                                            backgroundColor: primary,
                                            color: "#fff",
                                            padding: "3px 7px",
                                            fontSize: 7,
                                            fontWeight: 900,
                                            textTransform: "uppercase",
                                            display: "flex",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        <span>Affective Traits</span>
                                        <span>5 → 1</span>
                                    </div>
                                    {AFFECTIVE_LABELS.map((t) => (
                                        <TraitPillRow
                                            key={t.key}
                                            label={t.label}
                                            value={affective[t.key] ?? null}
                                            primary={primary}
                                            compact
                                        />
                                    ))}
                                </div>
                                <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff", flex: 1 }}>
                                    <div
                                        style={{
                                            backgroundColor: primary,
                                            color: "#fff",
                                            padding: "2.5px 7px",
                                            fontSize: 6.8,
                                            fontWeight: 900,
                                            textTransform: "uppercase",
                                        }}
                                    >
                                        Grading Scale &amp; Key
                                    </div>
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 6.4 }}>
                                        <tbody>
                                            {sortedRules.map((r, i) => (
                                                <tr
                                                    key={i}
                                                    style={{
                                                        backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                        borderBottom: "1px solid #f1f5f9",
                                                    }}
                                                >
                                                    <td style={{ padding: "1.2px 5px", fontWeight: 900, color: primary }}>
                                                        {r.grade}
                                                    </td>
                                                    <td style={{ padding: "1.2px 3px", fontWeight: 700 }}>
                                                        {r.minScore}–{r.maxScore}%
                                                    </td>
                                                    <td style={{ padding: "1.2px 5px", color: "#64748b", textAlign: "right", fontWeight: 700 }}>
                                                        {r.remark}
                                                    </td>
                                                </tr>
                                            ))}
                                            {sortedRules.length === 0 && (
                                                <tr>
                                                    <td colSpan={3} style={{ padding: 4, textAlign: "center", color: "#94a3b8" }}>
                                                        No rules defined
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    /* 1st / 2nd Term Two-Column Layout */
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                        {/* Left Column (~64%) */}
                        <div style={{ flex: 1.78, minWidth: 0 }}>
                            <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", marginBottom: isDense ? 6 : 8 }}>
                                <div
                                    style={{
                                        backgroundColor: primary,
                                        color: "#fff",
                                        padding: "4px 10px",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                    }}
                                >
                                    <span style={{ fontSize: 8, fontWeight: 900, letterSpacing: 0.4, textTransform: "uppercase" }}>
                                        Academic Cognitive Performance
                                    </span>
                                    <span style={{ fontSize: 7, opacity: 0.9 }}>
                                        CA (40) + Exam (60) = Total (100)
                                    </span>
                                </div>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: cellFont }}>
                                    <thead>
                                        <tr style={{ backgroundColor: "#f1f5f9", color: "#334155", fontSize: 7, fontWeight: 800, textTransform: "uppercase", borderBottom: "1px solid #cbd5e1" }}>
                                            <th style={{ padding: rowPad, textAlign: "center", width: 20 }}>#</th>
                                            <th style={{ padding: rowPad, textAlign: "left" }}>Subject</th>
                                            <th style={{ padding: rowPad, textAlign: "center" }}>CA</th>
                                            <th style={{ padding: rowPad, textAlign: "center" }}>Exam</th>
                                            <th style={{ padding: rowPad, textAlign: "center" }}>Total</th>
                                            <th style={{ padding: rowPad, textAlign: "center" }}>Grade</th>
                                            <th style={{ padding: rowPad, textAlign: "center" }}>Cl. Avg</th>
                                            <th style={{ padding: rowPad, textAlign: "left" }}>Remark</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {subjectScores.map((sub, i) => {
                                            const aboveAvg =
                                                sub.total !== null &&
                                                sub.total !== undefined &&
                                                sub.classAvg !== null &&
                                                sub.classAvg !== undefined
                                                    ? sub.total >= sub.classAvg
                                                    : null;
                                            const badge = getGradeBadgePalette(sub.grade);

                                            return (
                                                <tr
                                                    key={sub.subjectId}
                                                    style={{
                                                        backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                        borderBottom: "1px solid #e2e8f0",
                                                    }}
                                                >
                                                    <td style={{ padding: rowPad, textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                                                        {i + 1}
                                                    </td>
                                                    <td
                                                        style={{
                                                            padding: rowPad,
                                                            fontWeight: 700,
                                                            color: "#0f172a",
                                                            textTransform: "uppercase",
                                                            maxWidth: 155,
                                                            whiteSpace: "nowrap",
                                                            overflow: "hidden",
                                                            textOverflow: "ellipsis",
                                                        }}
                                                    >
                                                        {sub.subjectName}
                                                    </td>
                                                    <td style={{ padding: rowPad, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                                                        {sub.ca ?? "—"}
                                                    </td>
                                                    <td style={{ padding: rowPad, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                                                        {sub.exam ?? "—"}
                                                    </td>
                                                    <td style={{ padding: rowPad, textAlign: "center", fontWeight: 900, color: primary, fontVariantNumeric: "tabular-nums" }}>
                                                        {sub.total ?? "—"}
                                                    </td>
                                                    <td style={{ padding: rowPad, textAlign: "center" }}>
                                                        <span
                                                            style={{
                                                                backgroundColor: badge.bg,
                                                                color: badge.fg,
                                                                border: `1px solid ${badge.border}`,
                                                                padding: isDense ? "0px 4px" : "1px 6px",
                                                                borderRadius: 5,
                                                                fontSize: 7,
                                                                fontWeight: 900,
                                                            }}
                                                        >
                                                            {sub.grade}
                                                        </span>
                                                    </td>
                                                    <td
                                                        style={{
                                                            padding: rowPad,
                                                            textAlign: "center",
                                                            fontVariantNumeric: "tabular-nums",
                                                            fontWeight: 700,
                                                            color:
                                                                aboveAvg === null
                                                                    ? "#64748b"
                                                                    : aboveAvg
                                                                      ? "#059669"
                                                                      : "#d97706",
                                                        }}
                                                    >
                                                        {sub.classAvg ?? "—"}
                                                        {aboveAvg !== null ? (aboveAvg ? "↑" : "↓") : ""}
                                                    </td>
                                                    <td style={{ padding: rowPad, fontSize: 7, fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>
                                                        {sub.remark}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr style={{ backgroundColor: primarySoft, fontSize: 7.5, fontWeight: 900, color: primary }}>
                                            <td colSpan={4} style={{ padding: "4px 6px", textAlign: "right", textTransform: "uppercase" }}>
                                                {subjectScores.length} Subjects Total / Avg:
                                            </td>
                                            <td style={{ padding: "4px 4px", textAlign: "center" }}>
                                                {summary.totalObtained.toFixed(0)}
                                            </td>
                                            <td style={{ padding: "4px 4px", textAlign: "center" }}>
                                                {effectiveGrade}
                                            </td>
                                            <td colSpan={2} style={{ padding: "4px 6px" }}>
                                                {summary.percentage.toFixed(1)}% Overall
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Paired Student vs Class Avg Chart */}
                            <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", padding: "6px 9px", backgroundColor: "#fff" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
                                    <span style={{ fontSize: 7.5, fontWeight: 900, textTransform: "uppercase", color: primary }}>
                                        Subject Score vs. Class Average
                                    </span>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 7, fontWeight: 700, color: "#475569" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                            <span style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: primary, display: "inline-block" }} />
                                            Student
                                        </span>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                                            <span style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: secondary, display: "inline-block" }} />
                                            Class Avg
                                        </span>
                                    </div>
                                </div>
                                <SubjectComparisonChart
                                    scores={subjectScores}
                                    primary={primary}
                                    secondary={secondary}
                                    isThird={false}
                                    isDense={isDense}
                                />
                            </div>
                        </div>

                        {/* Right Column (~36%) */}
                        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: isDense ? 6 : 8 }}>
                            <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <div
                                    style={{
                                        backgroundColor: primary,
                                        color: "#fff",
                                        padding: "4px 8px",
                                        fontSize: 7.5,
                                        fontWeight: 900,
                                        textTransform: "uppercase",
                                        display: "flex",
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <span>Affective Traits</span>
                                    <span>5 → 1</span>
                                </div>
                                {AFFECTIVE_LABELS.map((t) => (
                                    <TraitPillRow
                                        key={t.key}
                                        label={t.label}
                                        value={affective[t.key] ?? null}
                                        primary={primary}
                                        compact={isDense}
                                    />
                                ))}
                            </div>

                            <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <div
                                    style={{
                                        backgroundColor: primary,
                                        color: "#fff",
                                        padding: "4px 8px",
                                        fontSize: 7.5,
                                        fontWeight: 900,
                                        textTransform: "uppercase",
                                        display: "flex",
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <span>Psychomotor Skills</span>
                                    <span>5 → 1</span>
                                </div>
                                {PSYCHOMOTOR_LABELS.map((t) => (
                                    <TraitPillRow
                                        key={t.key}
                                        label={t.label}
                                        value={psychomotor[t.key] ?? null}
                                        primary={primary}
                                        compact={isDense}
                                    />
                                ))}
                            </div>

                            <div style={{ borderRadius: 9, border: "1px solid #cbd5e1", overflow: "hidden", backgroundColor: "#fff" }}>
                                <div
                                    style={{
                                        backgroundColor: primary,
                                        color: "#fff",
                                        padding: "4px 8px",
                                        fontSize: 7.5,
                                        fontWeight: 900,
                                        textTransform: "uppercase",
                                    }}
                                >
                                    Grading Scale &amp; Key
                                </div>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 7.2 }}>
                                    <tbody>
                                        {sortedRules.map((r, i) => (
                                            <tr
                                                key={i}
                                                style={{
                                                    backgroundColor: i % 2 === 0 ? "#fff" : "#f8fafc",
                                                    borderBottom: "1px solid #f1f5f9",
                                                }}
                                            >
                                                <td style={{ padding: isDense ? "1.8px 6px" : "2.4px 6px", fontWeight: 900, color: primary, width: 42 }}>
                                                    {r.grade}
                                                </td>
                                                <td style={{ padding: isDense ? "1.8px 4px" : "2.4px 4px", fontWeight: 700, color: "#334155" }}>
                                                    {r.minScore}–{r.maxScore}%
                                                </td>
                                                <td style={{ padding: isDense ? "1.8px 6px" : "2.4px 6px", fontWeight: 700, color: "#64748b", textAlign: "right" }}>
                                                    {r.remark}
                                                </td>
                                            </tr>
                                        ))}
                                        {sortedRules.length === 0 && (
                                            <tr>
                                                <td colSpan={3} style={{ padding: 4, textAlign: "center", color: "#94a3b8" }}>
                                                    No grade rules defined
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div
                                style={{
                                    borderRadius: 8,
                                    backgroundColor: primarySoft,
                                    border: `1px solid ${primaryMid}`,
                                    padding: "5px 8px",
                                    fontSize: 7,
                                    color: "#334155",
                                }}
                            >
                                <div style={{ fontWeight: 900, color: primary, marginBottom: 1.5, textTransform: "uppercase", fontSize: 6.8 }}>
                                    Observable Trait Key
                                </div>
                                {RATING_INDICES.map((r, idx) => (
                                    <span key={r.n}>
                                        <b>{r.n}</b> {r.text}
                                        {idx < RATING_INDICES.length - 1 ? " · " : ""}
                                    </span>
                                ))}
                            </div>

                            {isDense && bestSubject && lowestSubject && (
                                <div
                                    style={{
                                        borderRadius: 9,
                                        border: "1px solid #cbd5e1",
                                        backgroundColor: "#f8fafc",
                                        padding: "7px 8px",
                                        fontSize: 7.4,
                                    }}
                                >
                                    <div style={{ fontWeight: 900, color: primary, textTransform: "uppercase", fontSize: 7, marginBottom: 4 }}>
                                        Term Highlights ({subjectScores.length} Subjects)
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", borderBottom: "1px solid #e2e8f0" }}>
                                        <span style={{ color: "#64748b", fontWeight: 600 }}>Highest Subject</span>
                                        <span style={{ fontWeight: 800, color: "#059669" }}>
                                            {abbreviateSubject(bestSubject.sub.subjectName)} ({bestSubject.score.toFixed(1)}%)
                                        </span>
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 0", borderBottom: "1px solid #e2e8f0" }}>
                                        <span style={{ color: "#64748b", fontWeight: 600 }}>Needs Attention</span>
                                        <span style={{ fontWeight: 800, color: "#d97706" }}>
                                            {abbreviateSubject(lowestSubject.sub.subjectName)} ({lowestSubject.score.toFixed(1)}%)
                                        </span>
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 0" }}>
                                        <span style={{ color: "#64748b", fontWeight: 600 }}>Subjects Passed</span>
                                        <span style={{ fontWeight: 900, color: primary }}>
                                            {passedCount} / {subjectScores.length}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Remarks & Endorsement Signatures */}
                <div style={{ display: "flex", flexDirection: "column", gap: isDense || isThird ? 5 : 7 }}>
                    <div
                        style={{
                            borderRadius: 8,
                            border: "1px solid #cbd5e1",
                            borderLeft: `3.5px solid ${primary}`,
                            backgroundColor: "#f8fafc",
                            padding: isDense || isThird ? "4.5px 9px" : "6px 10px",
                        }}
                    >
                        <div style={{ fontSize: 7, fontWeight: 900, textTransform: "uppercase", color: primary }}>
                            Class Teacher&apos;s Remark
                        </div>
                        <div style={{ fontSize: isDense || isThird ? 7.8 : 8.5, color: "#1e293b", marginTop: 1.5, fontStyle: "italic" }}>
                            {teacherComment ? `“${teacherComment}”` : "—"}
                        </div>
                    </div>

                    {managementComments.length > 0 && (
                        <div style={{ display: "flex", gap: 7 }}>
                            {managementComments.slice(0, 2).map((c, idx) => (
                                <div
                                    key={idx}
                                    style={{
                                        flex: 1,
                                        borderRadius: 8,
                                        border: "1px solid #cbd5e1",
                                        backgroundColor: "#fff",
                                        padding: isDense || isThird ? "5px 9px" : "7px 10px",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "flex-end",
                                        gap: 8,
                                        minWidth: 0,
                                    }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: 7, fontWeight: 900, textTransform: "uppercase", color: primary }}>
                                            {c.name || "Management Remark"}
                                        </div>
                                        <div style={{ fontSize: isDense || isThird ? 7.5 : 8.2, color: "#334155", fontStyle: "italic", marginTop: 1.5 }}>
                                            {c.content ? `“${c.content}”` : "—"}
                                        </div>
                                    </div>
                                    {(c.commenterName || c.signatureUrl) && (
                                        <div
                                            style={{
                                                minWidth: 74,
                                                display: "flex",
                                                flexDirection: "column",
                                                alignItems: "flex-end",
                                                flexShrink: 0,
                                            }}
                                        >
                                            {c.signatureUrl && (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={c.signatureUrl}
                                                    alt="Signature"
                                                    style={{ height: 24, maxWidth: 78, objectFit: "contain", display: "block" }}
                                                />
                                            )}
                                            {c.commenterName && (
                                                <div
                                                    style={{
                                                        fontWeight: 800,
                                                        fontSize: 6.8,
                                                        marginTop: 2,
                                                        color: "#475569",
                                                        borderTop: c.signatureUrl ? "1px solid #cbd5e1" : "none",
                                                        paddingTop: c.signatureUrl ? 1.5 : 0,
                                                        textAlign: "right",
                                                    }}
                                                >
                                                    {c.commenterName}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Official Promotion & Decision Footer */}
                <div
                    style={{
                        borderRadius: 8,
                        backgroundColor: primarySoft,
                        border: `1px solid ${primaryMid}`,
                        padding: isDense || isThird ? "4.5px 9px" : "6px 10px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 8,
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                            style={{
                                padding: "1.5px 8px",
                                borderRadius: 999,
                                fontWeight: 800,
                                fontSize: 7.5,
                                backgroundColor: isThird
                                    ? summary.isPromoted
                                        ? "#dcfce7"
                                        : "#fee2e2"
                                    : "#fef3c7",
                                color: isThird
                                    ? summary.isPromoted
                                        ? "#166534"
                                        : "#991b1b"
                                    : "#92400e",
                            }}
                        >
                            {isThird
                                ? summary.isPromoted
                                    ? "✓ Promoted to Next Class"
                                    : "Repeat the Class"
                                : "Promotion Pending"}
                        </span>
                        {school.nextTermDate && (
                            <span>
                                <b style={{ color: primary }}>Next Term Begins:</b>{" "}
                                <span style={{ fontWeight: 700 }}>{school.nextTermDate}</span>
                            </span>
                        )}
                    </div>
                    <div style={{ fontSize: 7, color: "#64748b", fontWeight: 600 }}>
                        Issued {new Date().toLocaleDateString("en-GB")} &nbsp;•&nbsp; Official Institutional Transcript
                    </div>
                </div>
            </div>
        </div>
    );
}
