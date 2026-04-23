"use client";

import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { Printer, Download, ChevronDown, Users, Search, Eye, Loader2, BookMarked, ChevronLeft, ChevronRight, Globe, GlobeLock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ReportSheetTemplate } from "./report-sheet-template";

interface Props {
    classes: any[];
    sessions: any[];
    activeSessionId: string | null;
    activeTermId: string | null;
    promotionThreshold: number;
}

export function ReportSheetsDashboard({ classes, sessions, activeSessionId, activeTermId, promotionThreshold }: Props) {
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("");
    const [selectedSessionId, setSelectedSessionId] = useState(activeSessionId ?? "");
    const [selectedTermId, setSelectedTermId] = useState(activeTermId ?? "");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any>(null);
    const [previewStudent, setPreviewStudent] = useState<any>(null);
    const [exportingId, setExportingId] = useState<string | null>(null);
    const [publishMap, setPublishMap] = useState<Record<string, boolean>>({});
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const selectedSession = sessions.find((s) => s.id === selectedSessionId);
    const terms = selectedSession?.terms ?? [];

    const filteredStudents = (reportData?.students ?? []).filter((s: any) => {
        const name = `${s.student.lastName} ${s.student.firstName}`.toLowerCase();
        return name.includes(search.toLowerCase()) || s.student.admissionNumber.toLowerCase().includes(search.toLowerCase());
    });

    const loadReportData = useCallback(async () => {
        if (!selectedClassId || !selectedTermId || !selectedSessionId) {
            toast.error("Please select class, term, and session");
            return;
        }
        setLoading(true);
        setReportData(null);
        try {
            const params = new URLSearchParams({
                classId: selectedClassId,
                classArmId: selectedArmId,
                termId: selectedTermId,
                sessionId: selectedSessionId,
            });
            const res = await fetch(`/api/admin/report-sheets/students?${params}`);
            if (!res.ok) throw new Error("Failed to load report data");
            const data = await res.json();
            setReportData(data);
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setLoading(false);
        }
    }, [selectedClassId, selectedArmId, selectedTermId, selectedSessionId]);

    // Sync publishMap whenever reportData changes
    useEffect(() => {
        if (reportData?.students) {
            const map: Record<string, boolean> = {};
            reportData.students.forEach((sr: any) => { map[sr.student.id] = sr.isPublished ?? false; });
            setPublishMap(map);
        }
    }, [reportData]);

    const handleTogglePublish = async (sr: any) => {
        const studentId = sr.student.id;
        const newVal = !publishMap[studentId];
        setTogglingId(studentId);
        setPublishMap(prev => ({ ...prev, [studentId]: newVal }));
        try {
            const res = await fetch("/api/admin/reports/publishing/student-toggle", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    studentId,
                    termId: selectedTermId,
                    sessionId: selectedSessionId,
                    isPublished: newVal,
                }),
            });
            if (!res.ok) throw new Error("Toggle failed");
            toast.success(newVal ? "Result published for student" : "Result unpublished");
        } catch {
            setPublishMap(prev => ({ ...prev, [studentId]: !newVal }));
            toast.error("Failed to update publish status");
        } finally {
            setTogglingId(null);
        }
    };

    const handlePublishAll = async () => {
        if (!reportData?.students?.length) return;
        
        // Determine current overall state: if ALL are published, clicking this should UNPUBLISH ALL.
        // Otherwise, it PUBLISHES ALL.
        const allPublished = reportData.students.every((sr: any) => publishMap[sr.student.id]);
        const targetState = !allPublished;

        setTogglingId("ALL");
        // Optimistic update
        const next = { ...publishMap };
        reportData.students.forEach((sr: any) => { next[sr.student.id] = targetState; });
        setPublishMap(next);
        
        try {
            await Promise.all(reportData.students.map((sr: any) =>
                fetch("/api/admin/reports/publishing/student-toggle", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        studentId: sr.student.id,
                        termId: selectedTermId,
                        sessionId: selectedSessionId,
                        isPublished: targetState,
                    }),
                })
            ));
            toast.success(`${targetState ? "Published" : "Unpublished"} results for ${reportData.students.length} student${reportData.students.length > 1 ? "s" : ""}`);
        } catch {
            // Revert on error
            setPublishMap(publishMap);
            toast.error(`Bulk ${targetState ? "publish" : "unpublish"} failed`);
        } finally {
            setTogglingId(null);
        }
    };

    // ── Export to PDF via server-side Puppeteer ───────────────────────────────
    async function exportPdf(html: string, filename: string, exportIdSource: string) {
        setExportingId(exportIdSource);
        try {
            // Call the standalone Render backend for heavy PDF generation
            const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3001";
            
            const response = await fetch(`${backendUrl}/api/export/pdf`, {
                method:  "POST",
                headers: { "Content-Type": "application/json" },
                body:    JSON.stringify({
                    html,
                    filename,
                    origin: window.location.origin,
                    secret: "genalpha-internal-shared-secret-auth", // In production, move to env
                }),
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err?.detail ?? `Server returned ${response.status}`);
            }

            // Trigger browser download from the returned PDF blob
            const blob   = await response.blob();
            const url    = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href     = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            URL.revokeObjectURL(url);
        } catch (error: any) {
            console.error("PDF export failed:", error);
            toast.error(`Failed to generate PDF: ${error?.message ?? "Unknown error"}`);
        } finally {
            setExportingId(null);
        }
    }

    // ── Build themed HTML string for printing ─────────────────────────────────
    function getReportHtmlForStudent(studentReport: any): string {
        const d = studentReport;
        const sd = d.student;
        const att = d.attendance;
        const sum = d.summary;
        const school = reportData.school;
        const term = reportData.term;
        const session = reportData.session;
        const grades = [...(reportData.gradingRules as any[])].sort((a: any, b: any) => b.minScore - a.minScore);

        const primary = school.themePrimary || "#1e3a5f";
        const secondary = school.themeSecondary || "#c8a84b";
        const primaryLight = primary + "18";
        const secondaryLight = secondary + "28";

        const fullName = `${sd.lastName.toUpperCase()}, ${sd.firstName.toUpperCase()}${sd.middleName ? " " + sd.middleName.toUpperCase() : ""}`;
        const fmtDate = (date: any) => { try { return date ? new Date(date).toLocaleDateString("en-GB") : "—"; } catch { return "—"; } };
        const ord = (n: number) => { const v = n % 100; return n + ((v >= 11 && v <= 13) ? "th" : ([, "st", "nd", "rd"][n % 10] ?? "th")); };

        const psyRows = [
            { key: "psyNeatness", label: "Neatness" }, { key: "psyHandwriting", label: "Handwriting" },
            { key: "psySports", label: "Sports & Games" }, { key: "psyCreativity", label: "Creativity" },
            { key: "psyPoliteness", label: "Politeness" }, { key: "psyPunctuality", label: "Punctuality" },
            { key: "psyVerbalFluency", label: "Speech Fluency" },
        ];
        const affRows = [
            { key: "affAttentiveness", label: "Attentiveness" }, { key: "affHonesty", label: "Honesty" },
            { key: "affCooperation", label: "Cooperation" }, { key: "affPerseverance", label: "Perseverance" },
        ];
        const tickCell = (val: number | null, n: number) =>
            `<td style="border:1px solid #bbb;text-align:center;width:16px;font-size:8px;background:${val === n ? primary + "22" : "transparent"};color:${val === n ? primary : "#333"};font-weight:${val === n ? 900 : 400}">${val === n ? "&#10003;" : ""}</td>`;
        const traitRow = (label: string, val: number | null) =>
            `<tr><td style="border:1px solid #bbb;padding:1px 3px;font-size:7.5px;white-space:nowrap">${label}</td>${[5, 4, 3, 2, 1].map(n => tickCell(val, n)).join("")}</tr>`;
        const traitHeader = `<thead><tr style="background:${primary}22"><th style="border:1px solid #bbb;padding:1px 3px;text-align:left;font-size:7px"></th>${[5, 4, 3, 2, 1].map(n => `<th style="border:1px solid #bbb;text-align:center;width:16px;color:${primary};font-size:8px">${n}</th>`).join("")}</tr></thead>`;

        const ratingIndices = [
            [5, "Maintains an Excellent degree of Observable traits"],
            [4, "Maintains a High level of Observable traits"],
            [3, "Acceptable level of Observable traits"],
            [2, "Shows Minimal regard for Observable traits"],
            [1, "Has No regard for Observable traits"],
        ];

        return `
<div class="report-page-break" style="position:relative;width:100%;box-sizing:border-box;font-family:Arial,sans-serif;font-size:9px;background:#fff;color:#111;page-break-after:always;line-height:1.2;">
  ${school.logoUrl ? `<div style="position:absolute;top:0;left:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;overflow:hidden"><img src="${school.logoUrl}" style="width:50%;height:auto;max-height:50%;object-fit:contain;opacity:0.15" alt=""/></div>` : ""}
  <div style="position:relative;z-index:1">

  <table style="width:100%;border-collapse:collapse;margin-bottom:4px"><tbody><tr>
    <td style="width:90px;vertical-align:middle">${school.logoUrl ? `<img src="${school.logoUrl}" width="78" height="78" style="object-fit:contain"/>` : `<div style="width:78px;height:78px;background:${primaryLight};border:1px solid ${primary}33;font-size:7px;color:${primary};display:flex;align-items:center;justify-content:center">LOGO</div>`}</td>
    <td style="text-align:center;vertical-align:middle">
      <div style="font-size:20px;font-weight:900;text-transform:uppercase;color:${primary};letter-spacing:1px">${school.name}</div>
      ${school.slogan ? `<div style="font-size:11px;font-weight:700;color:${secondary}">Motto: <em>${school.slogan}</em></div>` : ""}
      ${school.address ? `<div style="font-size:10px;font-weight:700;color:#444">${school.address}</div>` : ""}
      ${school.telephone || school.email ? `<div style="font-size:10px;font-weight:700;color:#555">${school.telephone ? `Tel: ${school.telephone}` : ""}${school.telephone && school.email ? " | " : ""}${school.email ? `Email: ${school.email}` : ""}</div>` : ""}
    </td>
    <td style="width:100px;text-align:right;vertical-align:middle">${sd.passportPhoto ? `<img src="${sd.passportPhoto}" width="84" height="105" style="object-fit:cover;border:2px solid ${secondary}"/>` : `<div style="width:84px;height:105px;background:#f5f5f5;border:2px solid ${secondary};display:inline-flex;align-items:center;justify-content:center;font-size:7px;color:#aaa">PHOTO</div>`}</td>
  </tr></tbody></table>

  <div style="background:${primary};color:#fff;text-align:center;font-weight:900;font-size:10.5px;padding:3px 0;margin-bottom:4px;letter-spacing:0.5px">${session.name} &mdash; ${term.name.toUpperCase().trim()}${" "}STUDENT'S PERFORMANCE REPORT</div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:4px"><tbody><tr style="vertical-align:top">
    <td style="width:40%;border:1.5px solid ${primary}">
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8.5px;padding:2px 0">PERSONAL DATA</div>
      <table style="width:100%;border-collapse:collapse;font-size:8.5px"><tbody>
        <tr><td style="padding:1px 4px;font-weight:900;width:80px">NAME:</td><td style="padding:1px 4px;font-weight:900;text-transform:uppercase;color:${primary}">${fullName}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">ADMN NO:</td><td style="padding:1px 4px;font-weight:900">${sd.admissionNumber}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">GENDER:</td><td style="padding:1px 4px;font-weight:900">${sd.gender || "—"}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">D.O.B.:</td><td style="padding:1px 4px;font-weight:900">${fmtDate(sd.dateOfBirth)}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">CLUB:</td><td style="padding:1px 4px;font-weight:900">${(d.clubs || []).join(", ") || "—"}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">PREFECTSHIP:</td><td style="padding:1px 4px;font-weight:900">${(d.prefectRoles || []).join(", ") || "—"}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">CLASS POST:</td><td style="padding:1px 4px;font-weight:900">${sd.classPosition || "—"}</td></tr>
      </tbody></table>
    </td>
    <td style="width:30%;border:1.5px solid ${primary};border-left:none">
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8.5px;padding:2px 0">ATTENDANCE</div>
      <table style="width:100%;border-collapse:collapse;text-align:center;font-size:8px"><thead><tr>
        ${["No of Times School Opened", "No of Times Present", "No of Times Absent"].map(h => `<th style="padding:2px;font-weight:900;font-size:7.5px;border-bottom:1px solid ${primary}33">${h}</th>`).join("")}
      </tr></thead><tbody><tr>
        ${[att.daysOpened || "—", att.daysPresent ?? "—", att.daysAbsent ?? "—"].map(v => `<td style="padding:4px 2px;font-weight:900;font-size:14px;color:${primary}">${v}</td>`).join("")}
      </tr></tbody></table>
      <div style="background:${secondary}33;font-weight:900;text-align:center;font-size:8px;padding:1px 0;border-top:1px solid ${secondary}55;border-bottom:1px solid ${secondary}55">TERMINAL DURATION</div>
      <table style="width:100%;border-collapse:collapse;text-align:center;font-size:8px;margin-top:2px"><thead><tr>
        <th style="padding:1px;font-weight:900;font-size:7.5px">Term Beginning</th>
        <th style="padding:1px;font-weight:900;font-size:7.5px">Term Ending</th>
      </tr></thead><tbody><tr>
        <td style="padding:2px;font-weight:900">${fmtDate(term.startDate)}</td>
        <td style="padding:2px;font-weight:900">${fmtDate(term.endDate)}</td>
      </tr></tbody></table>
    </td>
    <td style="width:30%;border:1.5px solid ${primary};border-left:none">
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8.5px;padding:2px 0">PERFORMANCE SUMMARY</div>
      <table style="width:100%;border-collapse:collapse;font-size:8.5px"><tbody>
        <tr><td style="padding:1px 4px;font-weight:900">Total Score Obtainable:</td><td style="padding:1px 4px;font-weight:900;text-align:right;color:${primary}">${sum.totalObtainable}.00</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">Total Score Obtained:</td><td style="padding:1px 4px;font-weight:900;text-align:right;color:${primary}">${sum.totalObtained.toFixed(2)}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">%TAGE</td><td style="padding:1px 4px;font-weight:900;text-align:right;color:${primary}">${sum.percentage.toFixed(1)}%</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">Class Rank</td><td style="padding:1px 4px;font-weight:900;text-align:right;color:${primary}">${sum.classPosition ? ord(sum.classPosition) : "—"}</td></tr>
        <tr><td style="padding:1px 4px;font-weight:900">CLASS SIZE</td><td style="padding:1px 4px;font-weight:900;text-align:right">${sum.classSize}</td></tr>
      </tbody></table>
    </td>
  </tr></tbody></table>

  <table style="width:100%;border-collapse:collapse;margin-bottom:4px"><tbody><tr style="vertical-align:top">
    <td style="width:64%;padding-right:4px;height:100%">
      <div style="display:flex;flex-direction:column;height:100%">
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8.5px;border:1.5px solid ${primary};border-bottom:none;padding:2px 0">COGNITIVE DOMAIN</div>
      <table style="width:100%;border-collapse:collapse;border:1.5px solid ${primary};font-size:8.5px">
        <thead><tr style="background:${primary}">
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:18px;color:#fff;font-size:8px">S/N</th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:left;color:#fff;font-size:8px">SUBJECTS</th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:25px;color:#fff;font-size:7px">C.A.<br/><span style="font-weight:400;font-size:6px">40</span></th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:25px;color:#fff;font-size:7px">EXAM<br/><span style="font-weight:400;font-size:6px">60</span></th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:28px;color:#fff;font-size:7px">TOTAL<br/><span style="font-weight:400;font-size:6px">100</span></th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:26px;color:#fff;font-size:7px">GRADE</th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:40px;color:#fff;font-size:7px">REMARK</th>
          <th style="border:1px solid ${primary}88;padding:1px;text-align:center;width:30px;color:#fff;font-size:7px">CL.AVG</th>
        </tr></thead>
        <tbody>
          ${d.subjectScores.map((s: any, i: number) => `
          <tr style="background:${i % 2 === 0 ? "#fff" : primaryLight}">
            <td style="border:1px solid #bbb;text-align:center;font-size:8px">${i + 1}</td>
            <td style="border:1px solid #bbb;padding:1px 3px;text-transform:uppercase;font-weight:600;font-size:8px">${s.subjectName}</td>
            <td style="border:1px solid #bbb;text-align:center;font-size:8px">${s.ca ?? ""}</td>
            <td style="border:1px solid #bbb;text-align:center;font-size:8px">${s.exam ?? ""}</td>
            <td style="border:1px solid #bbb;text-align:center;font-weight:900;color:${primary};font-size:8px">${s.total ?? ""}</td>
            <td style="border:1px solid #bbb;text-align:center;font-weight:900;color:${secondary};font-size:8px">${s.grade}</td>
            <td style="border:1px solid #bbb;text-align:center;font-size:7px">${s.remark}</td>
            <td style="border:1px solid #bbb;text-align:center;font-size:8px">${s.classAvg ?? ""}</td>
          </tr>`).join("")}
        </tbody>
      </table>
      
      <!-- SVG Bar Chart Overview -->
      <div style="margin-top:6px; border:1.5px solid ${primary}; padding:4px 6px 2px; flex:1; display:flex; flex-direction:column;">
        <div style="background:${primaryLight}; color:${primary}; font-weight:900; text-align:center; font-size:7px; padding:2px 0; margin-bottom:3px; text-transform:uppercase;">Subject Performance Analysis</div>
        ${(() => {
          const scores = d.subjectScores;
          const chartH = 34;
          const topPad = 7;
          const barW = 7;
          const gap = 3;
          const labelH = 20;
          const totalW = scores.length * (barW + gap) + gap;
          const svgH = topPad + chartH + labelH;
          const bars = scores.map((s: any, i: number) => {
            const val = Math.min(s.total ?? 0, 100);
            const barH = Math.round((val / 100) * chartH);
            const x = gap + i * (barW + gap);
            const y = topPad + chartH - barH;
            const labelX = x + barW / 2;
            const abbr = s.subjectName.substring(0, 5).toUpperCase();
            return [
              `<rect x="${x}" y="${y}" width="${barW}" height="${barH}" fill="${primary}" opacity="0.85" rx="1"/>`,
              val > 0 ? `<text x="${labelX}" y="${y - 1}" text-anchor="middle" font-size="4" font-family="Arial" font-weight="bold" fill="${primary}">${val}</text>` : '',
              `<text transform="translate(${labelX + 2}, ${topPad + chartH + 3}) rotate(-45)" text-anchor="end" font-size="4" font-family="Arial" fill="#666">${abbr}</text>`
            ].join('');
          }).join('');
          return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${totalW} ${svgH}" preserveAspectRatio="none" style="display:block;flex:1;">
            <line x1="0" y1="${topPad + chartH}" x2="${totalW}" y2="${topPad + chartH}" stroke="#ccc" stroke-width="0.5"/>
            ${[75, 50, 25].map(pct => {
              const ly = topPad + chartH - Math.round((pct / 100) * chartH);
              return `<line x1="0" y1="${ly}" x2="${totalW}" y2="${ly}" stroke="#eee" stroke-width="0.5" stroke-dasharray="2,2"/><text x="${totalW - 1}" y="${ly - 1}" text-anchor="end" font-size="3.5" font-family="Arial" fill="#ccc">${pct}</text>`;
            }).join('')}
            ${bars}
          </svg>`;
        })()}
      </div>
      </div>
    </td>
    <td style="width:36%;padding-left:4px;vertical-align:top;height:100%">
      <div style="display:flex;flex-direction:column;height:100%">
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8px;border:1.5px solid ${primary};border-bottom:none;padding:2px 0">AFFECTIVE DOMAIN</div>
      <table style="width:100%;border-collapse:collapse;border:1.5px solid ${primary};margin-bottom:4px;font-size:8px">${traitHeader}<tbody>${affRows.map(t => traitRow(t.label, d.affective[t.key] ?? null)).join("")}</tbody></table>
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8px;border:1.5px solid ${primary};border-bottom:none;padding:2px 0">PSYCHOMOTOR SKILLS</div>
      <table style="width:100%;border-collapse:collapse;border:1.5px solid ${primary};margin-bottom:4px;font-size:8px">${traitHeader}<tbody>${psyRows.map(t => traitRow(t.label, d.psychomotor[t.key] ?? null)).join("")}</tbody></table>
      <div style="background:${primary};color:#fff;font-weight:900;text-align:center;font-size:8px;border:1.5px solid ${primary};border-bottom:none;padding:2px 0">ACADEMIC LOGIC SETTING</div>
      <table style="width:100%;border-collapse:collapse;border:1.5px solid ${primary};margin-bottom:4px;font-size:7.5px">
        <thead><tr style="background:${primaryLight}">
          <th style="border:1px solid #ccc;padding:1px 3px;width:24px;color:${primary};font-weight:900">GRD</th>
          <th style="border:1px solid #ccc;padding:1px 3px;color:${primary};font-weight:900">RANGE</th>
          <th style="border:1px solid #ccc;padding:1px 3px;color:${primary};font-weight:900">REMARK</th>
        </tr></thead>
        <tbody>${grades.map((r: any, i: number) => `<tr style="background:${i % 2 === 0 ? "#fff" : primaryLight}"><td style="border:1px solid #ccc;padding:1px 3px;font-weight:900;text-align:center;color:${primary}">${r.grade}</td><td style="border:1px solid #ccc;padding:1px 3px;font-weight:700">${r.minScore}–${r.maxScore}%</td><td style="border:1px solid #ccc;padding:1px 3px;font-weight:800">${r.remark}</td></tr>`).join("")}${grades.length === 0 ? `<tr><td colspan="3" style="text-align:center;color:#aaa;padding:4px">No rules defined</td></tr>` : ""}</tbody>
      </table>
      <div style="background:${primaryLight};border:1px solid ${primary}33;padding:8px 5px;font-size:7px;flex:1">
        <div style="font-weight:900;color:${primary};margin-bottom:2px;font-size:7.5px">Rating Indices</div>
        ${ratingIndices.map(([n, t]) => `<div style="line-height:2.1;color:#444"><span style="font-weight:900;color:${primary}">${n}</span> — ${t}</div>`).join("")}
      </div>
      </div>
    </td>
  </tr></tbody></table>

  ${(() => {
     const teacher = { name: "Class Teacher's Remark", content: d.teacherComment || "—", isTeacher: true };
     const mComments = d.managementComments || [];
     
     const renderComment = (c: any, width: string = "50%", colSpan: string = "1") => `
       <td style="border:1px solid #bbb;padding:4px 6px;width:${width};vertical-align:top" ${colSpan !== "1" ? `colspan="${colSpan}"` : ""}>
         <div style="display:flex;gap:8px;align-items:flex-start">
           <div style="flex:1">
             <div style="font-weight:900;color:${primary};font-size:8px;margin-bottom:0">${c.name || "Remark"}</div>
             ${c.content || c.isTeacher ? `<div style="font-style:italic;color:#333;font-size:8.5px;margin-top:0">${c.content || "—"}</div>` : ''}
           </div>
           ${c.commenterName || c.signatureUrl ? `
             <div style="min-width:45px;display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0">
               ${c.signatureUrl ? `<img src="${c.signatureUrl}" style="height:22.5px;max-width:45px;object-fit:contain;display:block" alt="Signature"/>` : ""}
               ${c.commenterName ? `<div style="font-weight:700;font-size:7.5px;margin-top:3px;color:#555;${c.signatureUrl ? 'border-top:1px solid #ccc;padding-top:2px;' : ''}text-align:right">${c.commenterName}</div>` : ""}
             </div>` : ""}
         </div>
       </td>`;

     let trs = `<tr>${renderComment(teacher, "100%", "2")}</tr>`;

     for (let i = 0; i < mComments.length; i += 2) {
       const c1 = mComments[i];
       const c2 = mComments[i+1];
       trs += `<tr>
         ${renderComment(c1)}
         ${c2 ? renderComment(c2) : `<td style="border:1px solid #bbb;padding:4px 6px;width:50%"></td>`}
       </tr>`;
     }
     
     return `<table style="width:100%;border-collapse:collapse;border:1.5px solid ${primary};margin-bottom:4px;font-size:8.5px"><tbody>${trs}</tbody></table>`;
  })()}

  <div style="display:flex;align-items:center;justify-content:space-between;border:1.5px solid ${primary};padding:4px 8px;background:${primaryLight};font-size:8.5px">
    <div>
      <span style="font-weight:900;color:${primary}">Promotion Status: </span>
      <span style="font-weight:700;color:${sum.isThirdTerm ? (sum.isPromoted ? "#15803d" : "#b91c1c") : "#92400e"}">${sum.isThirdTerm ? (sum.isPromoted ? "Promoted to Next Class" : "Repeat the class") : "Pending"}</span>
      ${school.nextTermDate ? `&nbsp;&nbsp;<span style="font-weight:900;color:${primary}">Next Term Begins:</span> <span style="font-weight:700">${school.nextTermDate}</span>` : ""}
    </div>
    <div style="font-size:7.5px;color:#888">Print Date: ${new Date().toLocaleDateString("en-GB")}</div>
  </div>

  </div>
</div>`;
    }

    const handleExportOne = (studentReport: any) => {
        const studentName = `${studentReport.student.lastName}_${studentReport.student.firstName}`;
        const filename = `${studentName}_Report_Sheet.pdf`;
        exportPdf(getReportHtmlForStudent(studentReport), filename, studentReport.student.id);
    };

    const handleExportAll = () => {
        if (!reportData?.students?.length) return;
        toast.info("Generating multi-page PDF... Please wait.");
        const allHtml = reportData.students.map((sr: any) => getReportHtmlForStudent(sr)).join("\n");
        const termName = reportData.term?.name?.replace(/\s+/g, '_') || 'Term';
        const filename = `${reportData.school.name.replace(/\s+/g, '_')}_${termName}_Reports.pdf`;
        exportPdf(allHtml, filename, "ALL");
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex items-start justify-between">
                <div>
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest mb-1">
                        <BookMarked className="h-3.5 w-3.5" /> Admin Portal
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Report Sheet Management</h1>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-0.5">
                        Generate &amp; export individual or bulk student report sheets
                    </p>
                </div>
            </div>

            {/* Selectors */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Filter &amp; Load</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        {
                            label: "Session", value: selectedSessionId, disabled: false,
                            onChange: (v: string) => { setSelectedSessionId(v); setSelectedTermId(""); setReportData(null); },
                            options: sessions.map((s: any) => ({ value: s.id, label: s.name + (s.isActive ? " ✓" : "") })),
                            placeholder: "— Select Session —",
                        },
                        {
                            label: "Term", value: selectedTermId, disabled: !selectedSessionId,
                            onChange: (v: string) => { setSelectedTermId(v); setReportData(null); },
                            options: terms.map((t: any) => ({ value: t.id, label: t.name + (t.isActive ? " ✓" : "") })),
                            placeholder: "— Select Term —",
                        },
                        {
                            label: "Class", value: selectedClassId, disabled: false,
                            onChange: (v: string) => { setSelectedClassId(v); setSelectedArmId(""); setReportData(null); },
                            options: classes.map((c: any) => ({ value: c.id, label: c.name })),
                            placeholder: "— Select Class —",
                        },
                        {
                            label: "Class Arm", value: selectedArmId, disabled: !selectedClassId,
                            onChange: (v: string) => { setSelectedArmId(v); setReportData(null); },
                            options: (selectedClass?.arms ?? []).map((a: any) => ({ value: a.id, label: a.name })),
                            placeholder: "— All Arms —",
                        },
                    ].map((sel) => (
                        <div key={sel.label} className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">{sel.label}</label>
                            <div className="relative">
                                <select value={sel.value} onChange={(e) => sel.onChange(e.target.value)} disabled={sel.disabled}
                                    className="w-full h-10 rounded-xl border border-slate-200 px-3 pr-8 text-sm font-bold text-slate-700 appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50">
                                    <option value="">{sel.placeholder}</option>
                                    {sel.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                            </div>
                        </div>
                    ))}
                </div>
                <div className="flex items-center gap-3 pt-2">
                    <Button onClick={loadReportData} disabled={loading || !selectedClassId || !selectedTermId}
                        className="rounded-xl h-10 font-black text-xs uppercase tracking-widest px-6">
                        {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Loading…</> : <><Users className="h-4 w-4 mr-2" /> Load Students</>}
                    </Button>
                    {reportData && (
                        <Button variant="outline" disabled={exportingId === "ALL"} onClick={handleExportAll}
                            className="rounded-xl h-10 font-black text-xs uppercase tracking-widest px-6 border-slate-200 hover:bg-slate-100">
                            {exportingId === "ALL" ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Compiling...</>
                            ) : (
                                <><Download className="h-4 w-4 mr-2" /> Export All PDF ({reportData.students.length})</>
                            )}
                        </Button>
                    )}
                </div>
            </div>

            {/* Student List */}
            {reportData && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                {reportData.session.name} · {reportData.term.name} · {reportData.students.length} Students
                            </p>
                            {reportData.term.isThirdTerm && (
                                <span className="text-[9px] font-black bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full mt-1 inline-block">
                                    3rd Term — Promotion threshold: {promotionThreshold}%
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <Button
                                size="sm"
                                onClick={handlePublishAll}
                                disabled={togglingId === "ALL"}
                                className={cn(
                                    "h-9 rounded-xl text-[10px] font-black uppercase tracking-widest px-4 transition-all",
                                    reportData.students.every((sr: any) => publishMap[sr.student.id])
                                        ? "bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 shadow-sm"
                                        : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                )}
                            >
                                {togglingId === "ALL" ? (
                                    <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Processing...</>
                                ) : reportData.students.every((sr: any) => publishMap[sr.student.id]) ? (
                                    <><GlobeLock className="h-3.5 w-3.5 mr-1.5" /> Unpublish All</>
                                ) : (
                                    <><Globe className="h-3.5 w-3.5 mr-1.5" /> Publish All</>
                                )}
                            </Button>
                            <div className="relative w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search students…"
                                    className="w-full h-9 rounded-xl border border-slate-200 pl-9 pr-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 bg-slate-50" />
                            </div>
                        </div>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {filteredStudents.map((sr: any) => {
                            const isExporting = exportingId === sr.student.id;
                            const pos = sr.summary.classPosition;
                            const posLabel = pos ? `${pos}${["th","st","nd","rd"][(pos-20)%10] ?? ["th","st","nd","rd"][pos] ?? "th"} Position` : "—";
                            return (
                                <div key={sr.student.id} className="px-5 py-4 flex items-center gap-5 hover:bg-slate-50/50 transition-colors">
                                    <div className="h-11 w-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 relative">
                                        {sr.student.passportPhoto
                                            ? <img src={sr.student.passportPhoto} alt="Passport" className="w-full h-full object-cover" />
                                            : <div className="w-full h-full flex items-center justify-center text-slate-400 font-black text-sm">{sr.student.firstName[0]}{sr.student.lastName[0]}</div>}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-black text-slate-900 uppercase">
                                            {sr.student.lastName}, {sr.student.firstName}
                                            {sr.summary.isThirdTerm && (
                                                <span className={cn("ml-2 text-[9px] font-black px-2 py-0.5 rounded-full border",
                                                    sr.summary.isPromoted ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200")}>
                                                    {sr.summary.isPromoted ? "✓ Promoted" : "Repeated"}
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                            {sr.student.admissionNumber} &bull; {sr.summary.percentage.toFixed(1)}% &bull; {sr.summary.grade} &bull; {posLabel}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button variant="ghost" size="sm" onClick={() => setPreviewStudent(sr)}
                                            className="h-9 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900">
                                            <Eye className="h-3.5 w-3.5 mr-1.5" /> Preview
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={togglingId === sr.student.id}
                                            onClick={() => handleTogglePublish(sr)}
                                            className={cn(
                                                "h-9 rounded-xl text-[10px] font-black uppercase tracking-widest px-4 border transition-all",
                                                publishMap[sr.student.id]
                                                    ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                                                    : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                                            )}
                                        >
                                            {togglingId === sr.student.id ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                            ) : publishMap[sr.student.id] ? (
                                                <Globe className="h-3.5 w-3.5 mr-1.5" />
                                            ) : (
                                                <GlobeLock className="h-3.5 w-3.5 mr-1.5" />
                                            )}
                                            {publishMap[sr.student.id] ? "Published" : "Publish Result"}
                                        </Button>
                                        <Button size="sm" disabled={exportingId === sr.student.id} onClick={() => handleExportOne(sr)}
                                            className="h-9 rounded-xl text-[10px] font-black uppercase tracking-widest px-4">
                                            {exportingId === sr.student.id ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> PDF...</> : <><Download className="h-3.5 w-3.5 mr-1.5" /> Export PDF</>}
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                        {filteredStudents.length === 0 && (
                            <div className="py-16 text-center text-slate-400 font-medium italic">No students found.</div>
                        )}
                    </div>
                </div>
            )}

            {/* Preview Modal */}
            {previewStudent && reportData && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto py-8">
                    <div className="relative bg-white rounded-2xl shadow-2xl max-w-5xl w-full mx-4">
                        {(() => {
                            const currentIndex = filteredStudents.findIndex((s: any) => s.student.id === previewStudent.student.id);
                            const hasPrev = currentIndex > 0;
                            const hasNext = currentIndex < filteredStudents.length - 1;
                            const goToPrev = () => hasPrev && setPreviewStudent(filteredStudents[currentIndex - 1]);
                            const goToNext = () => hasNext && setPreviewStudent(filteredStudents[currentIndex + 1]);

                            return (
                                <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center gap-1 mr-2 border-r border-slate-100 pr-4">
                                            <Button variant="ghost" size="icon" disabled={!hasPrev} onClick={goToPrev} className="h-8 w-8 rounded-lg hover:bg-slate-100 disabled:opacity-30">
                                                <ChevronLeft className="h-5 w-5 text-slate-600" />
                                            </Button>
                                            <span className="text-[10px] font-black text-slate-400 tabular-nums w-12 text-center uppercase tracking-tighter">
                                                {currentIndex + 1} / {filteredStudents.length}
                                            </span>
                                            <Button variant="ghost" size="icon" disabled={!hasNext} onClick={goToNext} className="h-8 w-8 rounded-lg hover:bg-slate-100 disabled:opacity-30">
                                                <ChevronRight className="h-5 w-5 text-slate-600" />
                                            </Button>
                                        </div>
                                        <div>
                                            <p className="font-black text-slate-900 uppercase leading-none">
                                                {previewStudent.student.lastName}, {previewStudent.student.firstName}
                                            </p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{previewStudent.student.admissionNumber} · Previewing</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="sm" disabled={exportingId === previewStudent.student.id} onClick={() => handleExportOne(previewStudent)}
                                            className="rounded-xl h-9 text-[10px] font-black uppercase tracking-widest px-4">
                                            {exportingId === previewStudent.student.id ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Compiling PDF...</> : <><Download className="h-3.5 w-3.5 mr-1.5" /> Export PDF</>}
                                        </Button>
                                        <Button variant="outline" size="sm" onClick={() => setPreviewStudent(null)}
                                            className="rounded-xl h-9 text-[10px] font-black uppercase tracking-widest px-4 border-slate-200 hover:bg-slate-50">
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            );
                        })()}
                        {/* Scaled A4 preview */}
                        <div className="p-4 overflow-auto bg-slate-200" style={{ minHeight: 400 }}>
                            <div style={{ display: "flex", justifyContent: "center" }}>
                                <div style={{
                                    transform: "scale(0.72)",
                                    transformOrigin: "top center",
                                    width: "210mm",
                                    marginBottom: "-28%",
                                }}>
                                    <ReportSheetTemplate
                                        student={previewStudent.student}
                                        subjectScores={previewStudent.subjectScores}
                                        attendance={previewStudent.attendance}
                                        psychomotor={previewStudent.psychomotor}
                                        affective={previewStudent.affective}
                                        clubs={previewStudent.clubs}
                                        prefectRoles={previewStudent.prefectRoles}
                                        classPosition={previewStudent.classPosition}
                                        teacherComment={previewStudent.teacherComment}
                                        managementComments={previewStudent.managementComments || []}
                                        summary={previewStudent.summary}
                                        school={reportData.school}
                                        term={reportData.term}
                                        session={reportData.session}
                                        gradingRules={reportData.gradingRules}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
