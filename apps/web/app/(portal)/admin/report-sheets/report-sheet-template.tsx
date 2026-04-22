import Image from "next/image";

interface SubjectScore {
    subjectId: string;
    subjectName: string;
    ca: number | null;
    exam: number | null;
    total: number | null;
    grade: string;
    remark: string;
    classAvg: number | null;
}

interface ReportSheetProps {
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

function TraitRow({ label, value, primary }: { label: string; value: number | null; primary: string }) {
    return (
        <tr>
            <td style={{ border: "1px solid #bbb", padding: "1px 3px", fontSize: 8, whiteSpace: "nowrap" }}>{label}</td>
            {[5, 4, 3, 2, 1].map((n) => (
                <td key={n} style={{
                    border: "1px solid #bbb", textAlign: "center", width: 16,
                    fontSize: 9, backgroundColor: value === n ? primary + "22" : "transparent",
                    color: value === n ? primary : "#333", fontWeight: value === n ? 900 : 400,
                }}>
                    {value === n ? "✓" : ""}
                </td>
            ))}
        </tr>
    );
}

function fmt(date: any) {
    if (!date) return "—";
    try { return new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); }
    catch { return "—"; }
}

function ordinal(n: number): string {
    const v = n % 100;
    const suffix = (v >= 11 && v <= 13) ? "th" : ([, "st", "nd", "rd"][n % 10] ?? "th");
    return n + suffix;
}

export function ReportSheetTemplate({
    student, subjectScores, attendance, psychomotor, affective,
    clubs, prefectRoles, classPosition, teacherComment,
    managementComments = [],
    summary, school, term, session, gradingRules,
}: ReportSheetProps) {
    const primary = school.themePrimary || "#1e3a5f";
    const secondary = school.themeSecondary || "#c8a84b";
    const primaryLight = primary + "14";
    const secondaryLight = secondary + "22";

    const fullName = `${student.lastName.toUpperCase()}, ${student.firstName.toUpperCase()}${student.middleName ? " " + student.middleName.toUpperCase() : ""}`;
    const sortedRules = [...gradingRules].sort((a, b) => b.minScore - a.minScore);

    const ratingIndices = [
        { n: 5, text: "Excellent degree of Observable traits" },
        { n: 4, text: "High level of Observable traits" },
        { n: 3, text: "Acceptable level of Observable traits" },
        { n: 2, text: "Minimal regard for Observable traits" },
        { n: 1, text: "No regard for Observable traits" },
    ];

    const cell: React.CSSProperties = { border: "1px solid #bbb", padding: "2px 3px", fontSize: 8.5 };
    const headerCellStyle: React.CSSProperties = {
        border: `1px solid ${primary}88`, padding: "2px 2px",
        color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 7.5,
        backgroundColor: primary,
    };
    const traitHeader = (
        <thead>
            <tr style={{ backgroundColor: primary + "18" }}>
                <th style={{ border: "1px solid #bbb", padding: "1px 3px", textAlign: "left", fontSize: 7 }}></th>
                {[5, 4, 3, 2, 1].map(n => (
                    <th key={n} style={{ border: "1px solid #bbb", textAlign: "center", width: 16, color: primary, fontSize: 8 }}>{n}</th>
                ))}
            </tr>
        </thead>
    );

    // 0.75 inch = 19.05mm — used as preview padding to match the @page print margin
    const pageMargin = "19.05mm";

    return (
        <div
            id={`report-${student.admissionNumber}`}
            style={{
                width: "210mm",
                minHeight: "297mm",
                padding: pageMargin,
                boxSizing: "border-box",
                fontFamily: "Arial, sans-serif",
                fontSize: 9,
                background: "#fff",
                color: "#111",
                position: "relative",
                pageBreakAfter: "always",
            }}
        >
            {/* ── Logo Watermark ── */}
            {school.logoUrl && (
                <div style={{
                    position: "absolute", inset: 0, display: "flex",
                    alignItems: "center", justifyContent: "center",
                    pointerEvents: "none", zIndex: 0, overflow: "hidden",
                }}>
                    <div style={{ position: "relative", width: "55%", height: "55%", opacity: 0.15 }}>
                        <Image src={school.logoUrl} alt="watermark" fill style={{ objectFit: "contain" }} />
                    </div>
                </div>
            )}

            {/* ── All content above watermark ── */}
            <div style={{ position: "relative", zIndex: 1 }}>

                {/* School Header */}
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 4 }}>
                    <tbody><tr>
                        <td style={{ width: 88, verticalAlign: "middle" }}>
                            {school.logoUrl ? (
                                <div style={{ position: "relative", width: 78, height: 78 }}>
                                    <Image src={school.logoUrl} alt="Logo" fill style={{ objectFit: "contain" }} />
                                </div>
                            ) : (
                                <div style={{ width: 78, height: 78, background: primaryLight, border: `1px solid ${primary}33`, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 7, color: primary }}>LOGO</div>
                            )}
                        </td>
                        <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                            <div style={{ fontSize: 18, fontWeight: 900, textTransform: "uppercase", color: primary, letterSpacing: 1 }}>{school.name}</div>
                            {school.slogan && <div style={{ fontSize: 11, fontWeight: 700, color: secondary }}>Motto: <em>{school.slogan}</em></div>}
                            {school.address && <div style={{ fontSize: 10, fontWeight: 700, color: "#444" }}>{school.address}</div>}
                            {(school.telephone || school.email) && (
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#555" }}>
                                    {school.telephone && `Tel: ${school.telephone}`}
                                    {school.telephone && school.email && "  |  "}
                                    {school.email && `Email: ${school.email}`}
                                </div>
                            )}
                        </td>
                        <td style={{ width: 96, textAlign: "right", verticalAlign: "middle" }}>
                            <div style={{ width: 84, height: 102, marginLeft: "auto", border: `2px solid ${secondary}`, overflow: "hidden", background: "#f5f5f5", position: "relative" }}>
                                {student.passportPhoto
                                    ? <Image src={student.passportPhoto} alt="Passport" fill style={{ objectFit: "cover" }} />
                                    : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 7, color: "#aaa" }}>PHOTO</div>}
                            </div>
                        </td>
                    </tr></tbody>
                </table>

                {/* Banner */}
                <div style={{ backgroundColor: primary, color: "#fff", textAlign: "center", fontWeight: 900, fontSize: 10, padding: "3px 0", marginBottom: 4 }}>
                    {session.name} &mdash; {term.name.toUpperCase()}{" "}STUDENT&apos;S PERFORMANCE REPORT
                </div>

                {/* Personal + Attendance + Summary */}
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 4 }}>
                    <tbody><tr style={{ verticalAlign: "top" }}>
                        <td style={{ width: "40%", border: `1.5px solid ${primary}` }}>
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, padding: "2px 0" }}>PERSONAL DATA</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 8.5 }}>
                                <tbody>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900, width: 78 }}>NAME:</td><td style={{ padding: "1px 4px", fontWeight: 900, textTransform: "uppercase", color: primary }}>{fullName}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>ADMN NO:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{student.admissionNumber}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>GENDER:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{student.gender || "—"}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>D.O.B.:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{fmt(student.dateOfBirth)}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>CLUB:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{clubs.join(", ") || "—"}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>PREFECTSHIP:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{prefectRoles.join(", ") || "—"}</td></tr>
                                    <tr><td style={{ padding: "1px 4px", fontWeight: 900 }}>CLASS POST:</td><td style={{ padding: "1px 4px", fontWeight: 900 }}>{classPosition || "—"}</td></tr>
                                </tbody>
                            </table>
                        </td>
                        <td style={{ width: "30%", border: `1.5px solid ${primary}`, borderLeft: "none" }}>
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, padding: "2px 0" }}>ATTENDANCE</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "center", fontSize: 8 }}>
                                <thead><tr>
                                    {["No of Times School Opened", "No of Times Present", "No of Times Absent"].map(h => (
                                        <th key={h} style={{ padding: "2px", fontWeight: 900, fontSize: 7, borderBottom: `1px solid ${primary}33` }}>{h}</th>
                                    ))}
                                </tr></thead>
                                <tbody><tr>
                                    {[attendance.daysOpened || "—", attendance.daysPresent ?? "—", attendance.daysAbsent ?? "—"].map((v, i) => (
                                        <td key={i} style={{ padding: "4px 2px", fontWeight: 900, fontSize: 14, color: primary }}>{v}</td>
                                    ))}
                                </tr></tbody>
                            </table>
                            <div style={{ backgroundColor: secondary + "33", fontWeight: 900, textAlign: "center", fontSize: 7.5, padding: "1px 0", borderTop: `1px solid ${secondary}55`, borderBottom: `1px solid ${secondary}55` }}>TERMINAL DURATION</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "center", fontSize: 8, marginTop: 2 }}>
                                <thead><tr>
                                    <th style={{ padding: "1px", fontWeight: 900, fontSize: 7 }}>Term Beginning</th>
                                    <th style={{ padding: "1px", fontWeight: 900, fontSize: 7 }}>Term Ending</th>
                                </tr></thead>
                                <tbody><tr>
                                    <td style={{ padding: "2px", fontWeight: 900 }}>{fmt(term.startDate)}</td>
                                    <td style={{ padding: "2px", fontWeight: 900 }}>{fmt(term.endDate)}</td>
                                </tr></tbody>
                            </table>
                        </td>
                        <td style={{ width: "30%", border: `1.5px solid ${primary}`, borderLeft: "none" }}>
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, padding: "2px 0" }}>PERFORMANCE SUMMARY</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 8.5 }}>
                                <tbody>
                                    {[
                                        ["Total Score Obtainable:", `${summary.totalObtainable}.00`],
                                        ["Total Score Obtained:", summary.totalObtained.toFixed(2)],
                                        ["%TAGE", `${summary.percentage.toFixed(1)}%`],
                                        ["Class Rank", summary.classPosition ? ordinal(summary.classPosition) : "—"],
                                        ["CLASS SIZE", String(summary.classSize)],
                                    ].map(([label, val]) => (
                                        <tr key={label}>
                                            <td style={{ padding: "1px 4px", fontWeight: 900 }}>{label}</td>
                                            <td style={{ padding: "1px 4px", fontWeight: 900, textAlign: "right", color: primary }}>{val}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </td>
                    </tr></tbody>
                </table>

                {/* Cognitive + Right Column */}
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 4 }}>
                    <tbody><tr style={{ verticalAlign: "top" }}>

                        {/* Cognitive Domain */}
                        <td style={{ width: "63%", paddingRight: 4, height: "100%" }}>
                            <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, border: `1.5px solid ${primary}`, borderBottom: "none", padding: "2px 0" }}>COGNITIVE DOMAIN</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", border: `1.5px solid ${primary}` }}>
                                <thead>
                                    <tr>
                                        <th style={{ ...headerCellStyle, width: 18 }}>S/N</th>
                                        <th style={{ ...headerCellStyle, textAlign: "left", padding: "2px 3px" }}>SUBJECTS</th>
                                        <th style={headerCellStyle}>C.A.<br /><span style={{ fontWeight: 400, fontSize: 6.5 }}>40</span></th>
                                        <th style={headerCellStyle}>EXAM<br /><span style={{ fontWeight: 400, fontSize: 6.5 }}>60</span></th>
                                        <th style={headerCellStyle}>TOTAL<br /><span style={{ fontWeight: 400, fontSize: 6.5 }}>100</span></th>
                                        <th style={headerCellStyle}>GRADE</th>
                                        <th style={headerCellStyle}>REMARK</th>
                                        <th style={headerCellStyle}>CL.AVG</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {subjectScores.map((s, i) => (
                                        <tr key={s.subjectId} style={{ backgroundColor: i % 2 === 0 ? "#fff" : primaryLight }}>
                                            <td style={{ ...cell, textAlign: "center" }}>{i + 1}</td>
                                            <td style={{ ...cell, textTransform: "uppercase", fontWeight: 600 }}>{s.subjectName}</td>
                                            <td style={{ ...cell, textAlign: "center" }}>{s.ca ?? ""}</td>
                                            <td style={{ ...cell, textAlign: "center" }}>{s.exam ?? ""}</td>
                                            <td style={{ ...cell, textAlign: "center", fontWeight: 900, color: primary }}>{s.total ?? ""}</td>
                                            <td style={{ ...cell, textAlign: "center", fontWeight: 900, color: secondary }}>{s.grade}</td>
                                            <td style={{ ...cell, textAlign: "center", fontSize: 7.5 }}>{s.remark}</td>
                                            <td style={{ ...cell, textAlign: "center" }}>{s.classAvg ?? ""}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* SVG Bar Chart - Subject Performance Analysis */}
                            {(() => {
                                const chartH = 34;
                                const topPad = 7;
                                const barW = 7;
                                const gap = 3;
                                const labelH = 20;
                                const totalW = subjectScores.length * (barW + gap) + gap;
                                const svgH = topPad + chartH + labelH;
                                return (
                                    <div style={{ marginTop: 6, border: `1.5px solid ${primary}`, padding: "4px 6px 3px", flex: 1, display: "flex", flexDirection: "column" }}>
                                        <div style={{ backgroundColor: primaryLight, color: primary, fontWeight: 900, textAlign: "center", fontSize: 7, padding: "2px 0", marginBottom: 3, textTransform: "uppercase" }}>
                                            Subject Performance Analysis
                                        </div>
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="100%"
                                            style={{ flex: 1, display: "block" }}
                                            viewBox={`0 0 ${totalW} ${svgH}`}
                                            preserveAspectRatio="none"
                                        >
                                            {/* Baseline */}
                                            <line x1={0} y1={topPad + chartH} x2={totalW} y2={topPad + chartH} stroke="#ccc" strokeWidth={0.5} />
                                            {/* Reference lines at 75, 50, 25 */}
                                            {[75, 50, 25].map(pct => {
                                                const ly = topPad + chartH - Math.round((pct / 100) * chartH);
                                                return (
                                                    <g key={pct}>
                                                        <line x1={0} y1={ly} x2={totalW} y2={ly} stroke="#eee" strokeWidth={0.5} strokeDasharray="2,2" />
                                                        <text x={totalW - 1} y={ly - 1} textAnchor="end" fontSize={3.5} fontFamily="Arial" fill="#ccc">{pct}</text>
                                                    </g>
                                                );
                                            })}
                                            {/* Bars */}
                                            {subjectScores.map((s, i) => {
                                                const val = Math.min(s.total ?? 0, 100);
                                                const barH = Math.round((val / 100) * chartH);
                                                const x = gap + i * (barW + gap);
                                                const y = topPad + chartH - barH;
                                                const labelX = x + barW / 2;
                                                const abbr = s.subjectName.substring(0, 5).toUpperCase();
                                                return (
                                                    <g key={s.subjectId}>
                                                        <rect x={x} y={y} width={barW} height={barH} fill={primary} opacity={0.85} rx={1} />
                                                        {val > 0 && (
                                                            <text x={labelX} y={y - 1} textAnchor="middle" fontSize={4} fontFamily="Arial" fontWeight="bold" fill={primary}>{val}</text>
                                                        )}
                                                        <text transform={`translate(${labelX + 2}, ${topPad + chartH + 3}) rotate(-45)`} textAnchor="end" fontSize={4} fontFamily="Arial" fill="#666">{abbr}</text>
                                                    </g>
                                                );
                                            })}
                                        </svg>
                                    </div>
                                );
                            })()}
                            </div>{/* /flex column */}
                        </td>

                        {/* Right Column: Affective, Psychomotor, Grade Scale, Rating Indices */}
                        <td style={{ width: "37%", paddingLeft: 4, verticalAlign: "top", height: "100%" }}>
                            <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>

                            {/* Affective Domain */}
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, border: `1.5px solid ${primary}`, borderBottom: "none", padding: "2px 0" }}>AFFECTIVE DOMAIN</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", border: `1.5px solid ${primary}`, marginBottom: 4 }}>
                                {traitHeader}
                                <tbody>
                                    {AFFECTIVE_LABELS.map(t => (
                                        <TraitRow key={t.key} label={t.label} value={affective[t.key] ?? null} primary={primary} />
                                    ))}
                                </tbody>
                            </table>

                            {/* Psychomotor */}
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, border: `1.5px solid ${primary}`, borderBottom: "none", padding: "2px 0" }}>PSYCHOMOTOR SKILLS</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", border: `1.5px solid ${primary}`, marginBottom: 4 }}>
                                {traitHeader}
                                <tbody>
                                    {PSYCHOMOTOR_LABELS.map(t => (
                                        <TraitRow key={t.key} label={t.label} value={psychomotor[t.key] ?? null} primary={primary} />
                                    ))}
                                </tbody>
                            </table>

                            {/* Academic Logic Setting (formerly Grade Scale) */}
                            <div style={{ backgroundColor: primary, color: "#fff", fontWeight: 900, textAlign: "center", fontSize: 8, border: `1.5px solid ${primary}`, borderBottom: "none", padding: "2px 0" }}>ACADEMIC LOGIC SETTING</div>
                            <table style={{ width: "100%", borderCollapse: "collapse", border: `1.5px solid ${primary}`, marginBottom: 4 }}>
                                <thead>
                                    <tr style={{ backgroundColor: primaryLight }}>
                                        <th style={{ border: "1px solid #ccc", padding: "1px 2px", width: 22, color: primary, fontSize: 7.5, fontWeight: 900 }}>GRD</th>
                                        <th style={{ border: "1px solid #ccc", padding: "1px 2px", color: primary, fontSize: 7.5, fontWeight: 900 }}>RANGE</th>
                                        <th style={{ border: "1px solid #ccc", padding: "1px 2px", color: primary, fontSize: 7.5, fontWeight: 900 }}>REMARK</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sortedRules.map((r, i) => (
                                        <tr key={i} style={{ backgroundColor: i % 2 === 0 ? "#fff" : primaryLight }}>
                                            <td style={{ border: "1px solid #ccc", padding: "1px 3px", fontWeight: 900, textAlign: "center", color: primary, fontSize: 8 }}>{r.grade}</td>
                                            <td style={{ border: "1px solid #ccc", padding: "1px 3px", fontSize: 7.5, fontWeight: 700 }}>{r.minScore}–{r.maxScore}%</td>
                                            <td style={{ border: "1px solid #ccc", padding: "1px 3px", fontWeight: 800, fontSize: 7.5 }}>{r.remark}</td>
                                        </tr>
                                    ))}
                                    {sortedRules.length === 0 && (
                                        <tr><td colSpan={3} style={{ textAlign: "center", color: "#aaa", padding: 4, fontSize: 7.5 }}>No grade rules defined</td></tr>
                                    )}
                                </tbody>
                            </table>

                            {/* Rating Indices */}
                            <div style={{ background: primaryLight, border: `1px solid ${primary}33`, padding: "8px 5px", flex: 1 }}>
                                <div style={{ fontWeight: 900, color: primary, fontSize: 7.5, marginBottom: 2 }}>Rating Indices</div>
                                {ratingIndices.map(r => (
                                    <div key={r.n} style={{ fontSize: 7, color: "#444", lineHeight: 2.1 }}>
                                        <span style={{ fontWeight: 900, color: primary }}>{r.n}</span> — {r.text}
                                    </div>
                                ))}
                            </div>
                            </div>{/* /flex column */}
                        </td>
                    </tr></tbody>
                </table>

                {/* Comments & Remarks */}
                {(() => {
                    const comments = [
                        { name: "Class Teacher's Remark", content: teacherComment, signatureUrl: null, commenterName: null, isTeacher: true },
                        ...managementComments
                    ];

                    const teacherRow = [comments[0]];
                    const managementCommentsList = comments.slice(1);
                    const rows = [];
                    for (let i = 0; i < managementCommentsList.length; i += 2) {
                        rows.push(managementCommentsList.slice(i, i + 2));
                    }

                    return (
                        <table style={{ width: "100%", borderCollapse: "collapse", border: `1.5px solid ${primary}`, marginBottom: 4 }}>
                            <tbody>
                                {/* Teacher Row */}
                                <tr>
                                    <td style={{ border: "1px solid #bbb", padding: "4px 6px", width: "100%", verticalAlign: "top" }} colSpan={2}>
                                        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 900, color: primary, fontSize: 8, marginBottom: 0 }}>
                                                    {teacherRow[0]?.name || "Remark"}
                                                </div>
                                                <div style={{ fontStyle: "italic", color: "#333", fontSize: 8.5, marginTop: 0 }}>
                                                    {teacherRow[0]?.content || "—"}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                                {/* Management Rows */}
                                {rows.map((row, rowIdx) => (
                                    <tr key={rowIdx}>
                                        {row.map((c: any, cIdx: number) => (
                                            <td key={cIdx} style={{ border: "1px solid #bbb", padding: "4px 6px", width: "50%", verticalAlign: "top" }}>
                                                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                                                    {/* Left: Title + Comment stack */}
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ fontWeight: 900, color: primary, fontSize: 8, marginBottom: 0 }}>
                                                            {c.name || "Remark"}
                                                        </div>
                                                        {(c.content || c.isTeacher) && (
                                                            <div style={{ fontStyle: "italic", color: "#333", fontSize: 8.5, marginTop: 0 }}>
                                                                {c.content || "—"}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Right: Signature/Name block */}
                                                    {(c.commenterName || c.signatureUrl) && (
                                                        <div style={{ minWidth: 45, display: "flex", flexDirection: "column", alignItems: "flex-end", flexShrink: 0 }}>
                                                            {c.signatureUrl && (
                                                                // eslint-disable-next-line @next/next/no-img-element
                                                                <img src={c.signatureUrl} alt="Signature"
                                                                    style={{ height: 22.5, maxWidth: 45, objectFit: "contain", display: "block" }} />
                                                            )}
                                                            {c.commenterName && (
                                                                <div style={{ fontWeight: 700, fontSize: 7.5, marginTop: 3, color: "#555", borderTop: c.signatureUrl ? "1px solid #ccc" : "none", paddingTop: c.signatureUrl ? 2 : 0, textAlign: "right" }}>
                                                                    {c.commenterName}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        ))}
                                        {row.length === 1 && (
                                            <td style={{ border: "1px solid #bbb", width: "50%", padding: "4px 6px" }}></td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    );
                })()}

                {/* Footer */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", border: `1.5px solid ${primary}`, padding: "4px 8px", backgroundColor: primaryLight, fontSize: 8.5 }}>
                    <div>
                        <span style={{ fontWeight: 900, color: primary }}>Promotion Status: </span>
                        <span style={{ fontWeight: 700, color: summary.isThirdTerm ? (summary.isPromoted ? "#15803d" : "#b91c1c") : "#92400e" }}>
                            {summary.isThirdTerm
                                ? (summary.isPromoted ? "Promoted to Next Class" : "Repeat the class")
                                : "Pending"}
                        </span>
                        {school.nextTermDate && (
                            <span style={{ marginLeft: 12 }}>
                                <span style={{ fontWeight: 900, color: primary }}>Next Term Begins: </span><span style={{ fontWeight: 700 }}>{school.nextTermDate}</span>
                            </span>
                        )}
                    </div>
                    <div style={{ fontSize: 7.5, color: "#888" }}>Print Date: {new Date().toLocaleDateString("en-GB")}</div>
                </div>

            </div>{/* /content */}
        </div>
    );
}
